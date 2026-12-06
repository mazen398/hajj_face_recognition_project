"""Recognition engine: trains the project's three models and matches probes.

Everything model-related comes from ``src/``:

* preprocessing        -> src.preprocessing
* 80/20 split          -> src.experiments.split_indices
* PCA+KNN, PCA+LDA+KNN -> src.experiments.build_*_pipeline
* LBPH                 -> src.lbph.create_lbph_recognizer

The engine only adds what a live service needs on top of the experiments:
keeping the image path of every sample, returning the matched reference
photos, and turning each model's raw score into a calibrated confidence.
"""

# Standard libraries
import base64
import hashlib
import os
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

# OpenCV and machine learning libraries
import cv2
import numpy as np
from sklearn.isotonic import IsotonicRegression

# Project modules
from src.data_loader import IMAGE_EXTENSIONS, MIN_IMAGES_PER_IDENTITY
from src.experiments import (
    KNN_NEIGHBORS,
    KNN_WEIGHTS,
    PCA_VARIANCE_RETAINED,
    RANDOM_STATE,
    TEST_SIZE,
    build_pca_knn_pipeline,
    build_pca_lda_knn_pipeline,
    split_indices,
)
from src.lbph import (
    LBPH_GRID_X,
    LBPH_GRID_Y,
    LBPH_NEIGHBORS,
    LBPH_RADIUS,
    build_label_mapping,
    create_lbph_recognizer,
)
from src.preprocessing import (
    IMAGE_SIZE,
    N_FEATURES,
    preprocess_image,
    preprocess_image_lbph,
)

CACHE_DIR = Path(__file__).resolve().parent / ".cache"

MODEL_IDS = ["pca_knn", "pca_lda_knn", "lbph"]
MODEL_NAMES = {
    "pca_knn": "PCA + KNN",
    "pca_lda_knn": "PCA + LDA + KNN",
    "lbph": "LBPH",
}

# Confidence bands used for the operator verdict
MATCH_THRESHOLD = 0.80
REVIEW_THRESHOLD = 0.50

# How many ranked candidates a recognition returns
TOP_CANDIDATES = 5


def display_name(identity):
    """Turn a dataset folder name into a readable identity name."""
    if identity.startswith("pins_"):
        return identity[len("pins_"):].strip().title()
    if identity.lower().startswith("yaleb"):
        return f"Subject {identity[5:]}"
    return identity.replace("_", " ").strip()


def verdict_for(confidence):
    if confidence >= MATCH_THRESHOLD:
        return "match"
    if confidence >= REVIEW_THRESHOLD:
        return "review"
    return "no_match"


def _png_data_url(gray_image, scale=1):
    """Encode a small grayscale image as a PNG data URL."""
    if scale != 1:
        gray_image = cv2.resize(
            gray_image, None, fx=scale, fy=scale, interpolation=cv2.INTER_NEAREST
        )
    ok, buffer = cv2.imencode(".png", gray_image)
    if not ok:
        return None
    return "data:image/png;base64," + base64.b64encode(buffer.tobytes()).decode("ascii")


class Calibrator:
    """Map a model's raw score to the observed chance that the match is right.

    Fitted with isotonic regression on the held-out test split: for KNN the
    raw score is the distance-weighted vote share (higher is better), for LBPH
    it is the chi-square distance (lower is better).
    """

    def __init__(self, raw_scores, correct, higher_is_better):
        self.higher_is_better = higher_is_better
        self.model = IsotonicRegression(
            y_min=0.0, y_max=1.0, increasing=higher_is_better, out_of_bounds="clip"
        )
        self.model.fit(np.asarray(raw_scores, dtype=np.float64), correct.astype(np.float64))

    def __call__(self, raw_scores):
        raw = np.atleast_1d(np.asarray(raw_scores, dtype=np.float64))
        return self.model.predict(raw)

    def curve(self, raw_scores, correct, bins=10):
        """Reliability table: binned raw score vs observed accuracy."""
        raw = np.asarray(raw_scores, dtype=np.float64)
        edges = np.quantile(raw, np.linspace(0, 1, bins + 1))
        edges = np.unique(edges)
        rows = []
        for low, high in zip(edges[:-1], edges[1:]):
            mask = (raw >= low) & (raw <= high if high == edges[-1] else raw < high)
            if not mask.any():
                continue
            rows.append(
                {
                    "raw_min": float(low),
                    "raw_max": float(high),
                    "count": int(mask.sum()),
                    "accuracy": float(correct[mask].mean()),
                    "mean_confidence": float(self(raw[mask]).mean()),
                }
            )
        return rows


class DatasetEngine:
    """One dataset: its reference gallery, its three trained models."""

    def __init__(self, dataset_id, dataset_dir, label, description):
        self.id = dataset_id
        self.dir = Path(dataset_dir)
        self.label = label
        self.description = description

        self.status = "pending"  # pending | loading | training | ready | error
        self.stage = "Waiting to start"
        self.progress = 0.0
        self.error = None
        self.ready_at = None
        self.train_seconds = {}

        self._lock = threading.Lock()
        self._lbph_lock = threading.Lock()

    # ------------------------------------------------------------------
    # Loading
    # ------------------------------------------------------------------
    def _scan(self):
        """List image files per identity, in the same order as load_dataset."""
        if not self.dir.exists():
            raise FileNotFoundError(f"Dataset folder does not exist: {self.dir}")
        entries = []
        for folder in sorted(p for p in self.dir.iterdir() if p.is_dir()):
            for path in sorted(
                p
                for p in folder.rglob("*")
                if p.is_file() and p.suffix.lower() in IMAGE_EXTENSIONS
            ):
                entries.append((folder.name, path))
        if not entries:
            raise ValueError(f"No usable images were found inside {self.dir}")
        return entries

    def _load_images(self):
        """Preprocess every image with src.preprocessing, with an on-disk cache."""
        entries = self._scan()

        # Cache key changes whenever a file is added, removed or renamed
        digest = hashlib.sha1()
        for identity, path in entries:
            digest.update(f"{identity}/{path.name}:{path.stat().st_size}\n".encode("utf-8"))
        digest.update(f"size={IMAGE_SIZE}".encode())
        self._cache_key = f"{self.id}_{digest.hexdigest()[:16]}"
        cache_file = CACHE_DIR / f"{self._cache_key}.npz"

        if cache_file.exists():
            cached = np.load(cache_file, allow_pickle=False)
            gray = cached["gray"]
            keep = cached["keep"]
        else:
            self.stage = "Preprocessing reference photos"
            done = 0
            total = len(entries)

            def work(entry):
                return preprocess_image_lbph(entry[1])

            images = []
            with ThreadPoolExecutor(max_workers=min(12, os.cpu_count() or 4)) as pool:
                for image in pool.map(work, entries):
                    images.append(image)
                    done += 1
                    if done % 200 == 0:
                        self.progress = 0.6 * done / total

            keep = np.array([image is not None for image in images], dtype=bool)
            gray = np.stack([image for image in images if image is not None])
            CACHE_DIR.mkdir(parents=True, exist_ok=True)
            np.savez_compressed(cache_file, gray=gray, keep=keep)

        kept = [entry for entry, ok in zip(entries, keep) if ok]
        labels = np.array([identity for identity, _ in kept])
        paths = [path for _, path in kept]

        # Same rule as load_dataset: drop identities too small to split
        names, counts = np.unique(labels, return_counts=True)
        valid = set(names[counts >= MIN_IMAGES_PER_IDENTITY])
        mask = np.array([label in valid for label in labels], dtype=bool)

        self.gray = gray[mask]
        self.y = labels[mask]
        self.paths = [path for path, ok in zip(paths, mask) if ok]
        # Same maths as src.preprocessing.preprocess_image: 0-1 floats, flattened
        self.X = self.gray.reshape(len(self.gray), -1).astype(np.float32) / 255.0

    # ------------------------------------------------------------------
    # Training and evaluation
    # ------------------------------------------------------------------
    def build(self):
        """Load the dataset, train all three models and evaluate them."""
        with self._lock:
            if self.status == "ready":
                return
            try:
                self.status = "loading"
                self.stage = "Reading reference photos"
                self.progress = 0.02
                self._load_images()
                self.progress = 0.6

                self.status = "training"
                self.train_idx, self.test_idx = split_indices(self.y)
                self.train_idx = np.asarray(self.train_idx)
                self.test_idx = np.asarray(self.test_idx)
                self.is_test = np.zeros(len(self.y), dtype=bool)
                self.is_test[self.test_idx] = True

                X_train, y_train = self.X[self.train_idx], self.y[self.train_idx]
                X_test, y_test = self.X[self.test_idx], self.y[self.test_idx]

                self.models = {}
                self.evaluation = {}

                for step, (model_id, builder) in enumerate(
                    [
                        ("pca_knn", build_pca_knn_pipeline),
                        ("pca_lda_knn", build_pca_lda_knn_pipeline),
                    ]
                ):
                    self.stage = f"Training {MODEL_NAMES[model_id]}"
                    started = time.perf_counter()
                    pipeline = builder()
                    pipeline.fit(X_train, y_train)
                    self.train_seconds[model_id] = time.perf_counter() - started
                    self.models[model_id] = pipeline

                    probabilities = pipeline.predict_proba(X_test)
                    classes = pipeline.named_steps["knn"].classes_
                    predicted = classes[probabilities.argmax(axis=1)]
                    raw = probabilities.max(axis=1)
                    self._evaluate(model_id, y_test, predicted, raw, higher_is_better=True)
                    if model_id == "pca_knn":
                        self._fit_face_space(pipeline.named_steps["pca"], X_test)
                    self.progress = 0.6 + 0.1 * (step + 1)

                # LBPH branch, kept separate exactly as in src/lbph.py
                self.stage = "Training LBPH"
                started = time.perf_counter()
                recognizer = create_lbph_recognizer()
                self.name_to_id, self.id_to_name = build_label_mapping(y_train)
                train_label_ids = np.array(
                    [self.name_to_id[name] for name in y_train], dtype=np.int32
                )
                self.train_label_ids = train_label_ids
                recognizer.train(list(self.gray[self.train_idx]), train_label_ids)
                self.train_seconds["lbph"] = time.perf_counter() - started
                self.models["lbph"] = recognizer
                self.progress = 0.85

                self.stage = "Evaluating LBPH on held-out photos"
                predicted, distances = self._lbph_held_out_predictions(recognizer)
                self._evaluate(
                    "lbph",
                    y_test,
                    predicted,
                    distances,
                    higher_is_better=False,
                )

                self._index_identities()
                self.progress = 1.0
                self.stage = "Ready"
                self.status = "ready"
                self.ready_at = time.time()
            except Exception as problem:  # surfaced through /api/datasets
                self.status = "error"
                self.error = f"{type(problem).__name__}: {problem}"
                self.stage = "Failed"

    def _fit_face_space(self, pca, X_test):
        """Learn how far a genuine face photo of this set sits from the PCA face space.

        The classifiers always return the nearest enrolled identity, even for a
        picture that is not a face at all. The classic eigenfaces safeguard is
        the "distance from face space": project the probe onto the principal
        components, reconstruct it, and measure what was lost. Photos like the
        reference photos reconstruct well; anything else does not.
        """
        self._face_space_pca = pca
        errors = self._reconstruction_error(X_test)
        # Limit: a little above what 99.5% of held-out photos stay under
        self.face_space_limit = float(np.percentile(errors, 99.5) * 1.10)
        self.face_space_typical = float(np.median(errors))

    def _reconstruction_error(self, X):
        pca = self._face_space_pca
        X = np.atleast_2d(X)
        rebuilt = pca.inverse_transform(pca.transform(X))
        return np.linalg.norm(X - rebuilt, axis=1)

    def face_space_check(self, feature_vector):
        """Is this probe close enough to the face space to trust a match?"""
        error = float(self._reconstruction_error(feature_vector)[0])
        return {
            "error": round(error, 3),
            "limit": round(self.face_space_limit, 3),
            "typical": round(self.face_space_typical, 3),
            "within": error <= self.face_space_limit,
        }

    def _lbph_held_out_predictions(self, recognizer):
        """Predict every held-out photo with LBPH, cached on disk.

        LBPH compares a probe with every reference histogram, so scoring the
        whole held-out split of a large dataset takes minutes. The split and
        the model are deterministic, so the predictions are stored once.
        """
        cache_file = CACHE_DIR / f"{self._cache_key}_lbph_eval.npz"
        if cache_file.exists():
            cached = np.load(cache_file, allow_pickle=False)
            if len(cached["distances"]) == len(self.test_idx):
                return cached["predicted"], cached["distances"]

        predicted = []
        distances = []
        total = len(self.test_idx)
        for done, image in enumerate(self.gray[self.test_idx], start=1):
            label_id, distance = recognizer.predict(image)
            predicted.append(self.id_to_name.get(label_id, "unknown"))
            distances.append(distance)
            if done % 25 == 0:
                self.progress = 0.85 + 0.14 * done / total
        predicted = np.asarray(predicted)
        distances = np.asarray(distances, dtype=np.float64)
        np.savez_compressed(cache_file, predicted=predicted, distances=distances)
        return predicted, distances

    def _evaluate(self, model_id, y_test, predicted, raw, higher_is_better):
        """Store accuracy, per-identity accuracy, confusions and calibration."""
        correct = predicted == y_test
        calibrator = Calibrator(raw, correct, higher_is_better)
        confidences = calibrator(raw)

        per_identity = []
        for identity in np.unique(y_test):
            mask = y_test == identity
            per_identity.append(
                {
                    "identity": identity,
                    "display_name": display_name(identity),
                    "test_images": int(mask.sum()),
                    "correct": int(correct[mask].sum()),
                    "accuracy": float(correct[mask].mean()),
                }
            )

        # Most frequent wrong (true -> predicted) pairs
        pairs = {}
        for truth, guess in zip(y_test[~correct], predicted[~correct]):
            pairs[(truth, guess)] = pairs.get((truth, guess), 0) + 1
        confusions = [
            {
                "true_identity": truth,
                "true_display_name": display_name(truth),
                "predicted_identity": guess,
                "predicted_display_name": display_name(guess),
                "count": count,
            }
            for (truth, guess), count in sorted(pairs.items(), key=lambda item: -item[1])[:12]
        ]

        verdicts = np.array([verdict_for(value) for value in confidences])
        bands = []
        for band in ["match", "review", "no_match"]:
            mask = verdicts == band
            bands.append(
                {
                    "verdict": band,
                    "count": int(mask.sum()),
                    "share": float(mask.mean()),
                    "accuracy": float(correct[mask].mean()) if mask.any() else None,
                }
            )

        histogram_counts, histogram_edges = np.histogram(raw, bins=20)
        correct_counts, _ = np.histogram(raw[correct], bins=histogram_edges)

        if not hasattr(self, "calibrators"):
            self.calibrators = {}
        self.calibrators[model_id] = calibrator
        self.evaluation[model_id] = {
            "model": model_id,
            "name": MODEL_NAMES[model_id],
            "accuracy": float(correct.mean()),
            "test_images": int(len(y_test)),
            "correct": int(correct.sum()),
            "raw_metric": "vote_share" if higher_is_better else "chi_square_distance",
            "higher_is_better": higher_is_better,
            "mean_confidence": float(confidences.mean()),
            "per_identity": per_identity,
            "top_confusions": confusions,
            "verdict_bands": bands,
            "calibration": calibrator.curve(raw, correct),
            "score_histogram": [
                {
                    "raw_min": float(low),
                    "raw_max": float(high),
                    "count": int(count),
                    "correct": int(hit),
                }
                for low, high, count, hit in zip(
                    histogram_edges[:-1], histogram_edges[1:], histogram_counts, correct_counts
                )
            ],
        }

    def _index_identities(self):
        """Per-identity lists of sample ids for the reference gallery."""
        self.identity_samples = {}
        for sample_id, identity in enumerate(self.y):
            self.identity_samples.setdefault(identity, []).append(sample_id)
        self.identities = sorted(self.identity_samples)

        # Cover photo per identity: the most evenly exposed reference photo
        # (mean brightness closest to mid-grey), not simply the first file.
        brightness = self.gray.reshape(len(self.gray), -1).mean(axis=1)
        self._covers = {}
        for identity, samples in self.identity_samples.items():
            pool = [s for s in samples if not self.is_test[s]] or samples
            self._covers[identity] = min(pool, key=lambda s: abs(float(brightness[s]) - 120.0))

    def cover_sample(self, identity):
        return self._covers[identity]

    # ------------------------------------------------------------------
    # Descriptions
    # ------------------------------------------------------------------
    def model_summaries(self):
        summaries = []
        for model_id in MODEL_IDS:
            evaluation = self.evaluation[model_id]
            if model_id == "lbph":
                parameters = {
                    "radius": LBPH_RADIUS,
                    "neighbors": LBPH_NEIGHBORS,
                    "grid_x": LBPH_GRID_X,
                    "grid_y": LBPH_GRID_Y,
                }
            else:
                pipeline = self.models[model_id]
                parameters = {
                    "pca_variance_retained": PCA_VARIANCE_RETAINED,
                    "pca_components": int(pipeline.named_steps["pca"].n_components_),
                    "knn_neighbors": KNN_NEIGHBORS,
                    "knn_weights": KNN_WEIGHTS,
                }
                if "lda" in pipeline.named_steps:
                    parameters["lda_components"] = int(
                        pipeline.named_steps["lda"].scalings_.shape[1]
                    )
            summaries.append(
                {
                    "id": model_id,
                    "name": MODEL_NAMES[model_id],
                    "accuracy": evaluation["accuracy"],
                    "test_images": evaluation["test_images"],
                    "correct": evaluation["correct"],
                    "raw_metric": evaluation["raw_metric"],
                    "train_seconds": round(self.train_seconds.get(model_id, 0.0), 2),
                    "parameters": parameters,
                }
            )
        return summaries

    def summary(self):
        info = {
            "id": self.id,
            "label": self.label,
            "description": self.description,
            "status": self.status,
            "stage": self.stage,
            "progress": round(float(self.progress), 3),
            "error": self.error,
        }
        if self.status == "ready":
            best = max(self.model_summaries(), key=lambda model: model["accuracy"])
            info.update(
                {
                    "identities": len(self.identities),
                    "images": int(len(self.y)),
                    "reference_images": int(len(self.train_idx)),
                    "held_out_images": int(len(self.test_idx)),
                    "image_size": IMAGE_SIZE,
                    "features": N_FEATURES,
                    "test_size": TEST_SIZE,
                    "random_state": RANDOM_STATE,
                    "models": self.model_summaries(),
                    "best_model": best["id"],
                    "thresholds": {"match": MATCH_THRESHOLD, "review": REVIEW_THRESHOLD},
                }
            )
        return info

    def image_ref(self, sample_id):
        sample_id = int(sample_id)
        identity = str(self.y[sample_id])
        return {
            "sample_id": sample_id,
            "identity": identity,
            "display_name": display_name(identity),
            "url": f"/api/datasets/{self.id}/images/{sample_id}",
            "split": "held_out" if self.is_test[sample_id] else "reference",
        }

    # ------------------------------------------------------------------
    # Recognition
    # ------------------------------------------------------------------
    def recognize(self, feature_vector, gray_image, model_id):
        """Match one preprocessed probe with one model."""
        started = time.perf_counter()
        if model_id == "lbph":
            result = self._recognize_lbph(gray_image)
        else:
            result = self._recognize_knn(feature_vector, model_id)

        # A probe that does not look like the reference face photos gets no
        # confidence: the calibration only describes photos of that kind.
        face_space = self.face_space_check(feature_vector)
        result["face_space"] = face_space
        result["calibrated_confidence"] = result["confidence"]
        if not face_space["within"]:
            result["confidence"] = 0.0
            result["raw_label"] = (
                "Confidence withheld: the photo does not resemble the reference face photos "
                f"(reconstruction error {face_space['error']:.1f}, limit {face_space['limit']:.1f}). "
                "The name shown is only the closest enrolled identity."
            )
        result["duration_ms"] = round((time.perf_counter() - started) * 1000, 2)

        result["model"] = model_id
        result["model_name"] = MODEL_NAMES[model_id]
        result["model_accuracy"] = self.evaluation[model_id]["accuracy"]
        result["verdict"] = verdict_for(result["confidence"])
        best = result["candidates"][0]
        result["identity"] = best["identity"]
        result["display_name"] = best["display_name"]
        result["reference"] = best["reference"]
        return result

    def _recognize_knn(self, feature_vector, model_id):
        pipeline = self.models[model_id]
        knn = pipeline.named_steps["knn"]
        projected = pipeline[:-1].transform(feature_vector.reshape(1, -1))

        probabilities = knn.predict_proba(projected)[0]
        distances, neighbor_positions = knn.kneighbors(projected)
        distances, neighbor_positions = distances[0], neighbor_positions[0]

        # Neighbours are positions in the training split; map to sample ids
        neighbors = []
        for distance, position in zip(distances, neighbor_positions):
            reference = self.image_ref(self.train_idx[position])
            reference["distance"] = float(distance)
            neighbors.append(reference)

        calibrator = self.calibrators[model_id]
        candidates = []
        for class_position in np.argsort(-probabilities)[:TOP_CANDIDATES]:
            share = float(probabilities[class_position])
            if share <= 0:
                break
            identity = str(knn.classes_[class_position])
            closest = next(n for n in neighbors if n["identity"] == identity)
            candidates.append(
                {
                    "identity": identity,
                    "display_name": display_name(identity),
                    "score": share,
                    "raw_value": share,
                    "reference": closest,
                    "reference_count": len(self.identity_samples[identity]),
                }
            )

        top_share = candidates[0]["raw_value"]
        return {
            "confidence": float(calibrator(top_share)[0]),
            "raw_metric": "vote_share",
            "raw_value": top_share,
            "raw_label": f"{top_share:.0%} of the distance-weighted vote of {KNN_NEIGHBORS} nearest references",
            "candidates": candidates,
            "neighbors": neighbors,
            "projection_dimensions": int(projected.shape[1]),
        }

    def _recognize_lbph(self, gray_image):
        recognizer = self.models["lbph"]
        # The collector returns one chi-square distance per reference photo,
        # in training order. OpenCV recognizers are not thread safe.
        with self._lbph_lock:
            collector = cv2.face.StandardCollector_create()
            recognizer.predict_collect(gray_image, collector)
            results = collector.getResults(False)

        label_ids = np.array([label for label, _ in results], dtype=np.int32)
        distances = np.array([distance for _, distance in results], dtype=np.float64)
        order = np.argsort(distances)

        neighbors = []
        for position in order[:KNN_NEIGHBORS]:
            reference = self.image_ref(self.train_idx[position])
            reference["distance"] = float(distances[position])
            neighbors.append(reference)

        calibrator = self.calibrators["lbph"]
        candidates = []
        seen = set()
        for position in order:
            label_id = int(label_ids[position])
            if label_id in seen:
                continue
            seen.add(label_id)
            identity = self.id_to_name[label_id]
            distance = float(distances[position])
            reference = self.image_ref(self.train_idx[position])
            reference["distance"] = distance
            candidates.append(
                {
                    "identity": identity,
                    "display_name": display_name(identity),
                    "score": float(calibrator(distance)[0]),
                    "raw_value": distance,
                    "reference": reference,
                    "reference_count": len(self.identity_samples[identity]),
                }
            )
            if len(candidates) == TOP_CANDIDATES:
                break

        top_distance = candidates[0]["raw_value"]
        return {
            "confidence": candidates[0]["score"],
            "raw_metric": "chi_square_distance",
            "raw_value": top_distance,
            "raw_label": f"chi-square distance {top_distance:.1f} to the closest reference (lower is closer)",
            "candidates": candidates,
            "neighbors": neighbors,
            "projection_dimensions": LBPH_GRID_X * LBPH_GRID_Y * 256,
        }


# ----------------------------------------------------------------------
# Probe preparation
# ----------------------------------------------------------------------
_face_detector = None
_face_detector_lock = threading.Lock()

CASCADE_NAME = "haarcascade_frontalface_default.xml"
# OpenCV 5 wheels no longer bundle the Haar cascades, so a copy placed in
# server/models/ is used first, then the one inside the cv2 package if any.
CASCADE_LOCATIONS = [
    Path(__file__).resolve().parent / "models" / CASCADE_NAME,
    Path(getattr(getattr(cv2, "data", None), "haarcascades", "")) / CASCADE_NAME,
]


def _load_face_detector():
    """Return the Haar cascade detector, or False when no cascade file exists."""
    global _face_detector
    if _face_detector is None:
        _face_detector = False
        for location in CASCADE_LOCATIONS:
            if location.is_file():
                detector = cv2.CascadeClassifier(str(location))
                if not detector.empty():
                    _face_detector = detector
                    break
    return _face_detector


def face_detection_available():
    with _face_detector_lock:
        return bool(_load_face_detector())


def detect_largest_face(image_bgr):
    """Find the largest frontal face with OpenCV's Haar cascade, or None."""
    with _face_detector_lock:
        detector = _load_face_detector()
        if not detector:
            return None
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        side = min(gray.shape[:2])
        faces = detector.detectMultiScale(
            gray, scaleFactor=1.1, minNeighbors=6, minSize=(max(40, side // 8),) * 2
        )
    if len(faces) == 0:
        return None
    x, y, w, h = max(faces, key=lambda box: box[2] * box[3])
    return int(x), int(y), int(w), int(h)


def prepare_probe(image_bytes, auto_crop=True):
    """Decode an uploaded photo and run it through src.preprocessing.

    When the photo is not already a tight face crop, the largest detected
    face is cropped first so the probe looks like the reference photos.
    Returns (feature_vector, gray_image, info) or raises ValueError.
    """
    raw = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(raw, cv2.IMREAD_COLOR) if raw.size else None
    if image is None:
        raise ValueError("The file could not be read as an image.")

    height, width = image.shape[:2]
    info = {
        "width": int(width),
        "height": int(height),
        "face_detection_available": face_detection_available(),
        "face_detected": False,
        "face_box": None,
        "cropped": False,
    }

    if auto_crop:
        box = detect_largest_face(image)
        if box is not None:
            x, y, w, h = box
            info["face_detected"] = True
            info["face_box"] = {"x": x, "y": y, "width": w, "height": h}
            # Reference photos are tight crops; only crop looser pictures
            if (w * h) / float(width * height) < 0.55:
                margin = int(0.08 * w)
                x0, y0 = max(0, x - margin), max(0, y - margin)
                x1, y1 = min(width, x + w + margin), min(height, y + h + margin)
                image = image[y0:y1, x0:x1]
                info["cropped"] = True

    # Hand the (possibly cropped) picture to the project's own preprocessing
    ok, encoded = cv2.imencode(".png", image)
    if not ok:
        raise ValueError("The image could not be processed.")
    handle, temp_path = tempfile.mkstemp(suffix=".png")
    try:
        with os.fdopen(handle, "wb") as temp_file:
            temp_file.write(encoded.tobytes())
        feature_vector = preprocess_image(temp_path)
        gray_image = preprocess_image_lbph(temp_path)
    finally:
        os.unlink(temp_path)

    if feature_vector is None or gray_image is None:
        raise ValueError("The image could not be processed.")

    info["preprocessed"] = _png_data_url(gray_image, scale=3)
    info["thumbnail"] = _png_data_url(gray_image)
    return feature_vector, gray_image, info
