"""FastAPI service exposing the recognition engine to the web platform.

Run from the project root:

    python -m uvicorn server.app:app --port 8000
"""

# Standard libraries
import json
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

# Web framework
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

# Project modules
from server.engine import (
    CACHE_DIR,
    MODEL_IDS,
    MODEL_NAMES,
    DatasetEngine,
    _png_data_url,
    display_name,
    face_detection_available,
    prepare_probe,
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
LOG_FILE = CACHE_DIR / "recognitions.json"
MAX_LOG_ENTRIES = 2000
MAX_UPLOAD_BYTES = 15 * 1024 * 1024

DATASETS = {
    "dataset1": DatasetEngine(
        "dataset1",
        PROJECT_ROOT / "datasets" / "dataset1",
        "Controlled enrolment set",
        "Extended Yale B: frontal faces captured under controlled, varying lighting.",
    ),
    "dataset2": DatasetEngine(
        "dataset2",
        PROJECT_ROOT / "datasets" / "dataset2",
        "In-the-wild set",
        "Pins Face Recognition: unconstrained photos with varied pose, lighting and expression.",
    ),
}

app = FastAPI(title="Facial Recognition API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)


# ----------------------------------------------------------------------
# Startup: train in the background so the API answers immediately
# ----------------------------------------------------------------------
def _build_all():
    for engine in DATASETS.values():
        engine.build()


@app.on_event("startup")
def start_training():
    threading.Thread(target=_build_all, daemon=True, name="trainer").start()


def ready_engine(dataset_id):
    engine = DATASETS.get(dataset_id)
    if engine is None:
        raise HTTPException(404, f"Unknown dataset: {dataset_id}")
    if engine.status == "error":
        raise HTTPException(500, engine.error)
    if engine.status != "ready":
        raise HTTPException(503, f"{engine.label} is still being prepared: {engine.stage}")
    return engine


# ----------------------------------------------------------------------
# Recognition log (feeds the reports and the assistant)
# ----------------------------------------------------------------------
_log_lock = threading.Lock()
_log = []


def _load_log():
    global _log
    if LOG_FILE.exists():
        try:
            _log = json.loads(LOG_FILE.read_text(encoding="utf-8"))
        except (ValueError, OSError):
            _log = []


def _append_log(entries):
    global _log
    with _log_lock:
        _log.extend(entries)
        _log = _log[-MAX_LOG_ENTRIES:]
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        LOG_FILE.write_text(json.dumps(_log), encoding="utf-8")


_load_log()


def _log_entry(engine, result, source, probe, batch_id=None):
    truth = probe.get("ground_truth")
    return {
        "id": uuid.uuid4().hex[:12],
        "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "dataset": engine.id,
        "dataset_label": engine.label,
        "model": result["model"],
        "model_name": result["model_name"],
        "source": source,
        "batch_id": batch_id,
        "identity": result["identity"],
        "display_name": result["display_name"],
        "confidence": round(result["confidence"], 4),
        "verdict": result["verdict"],
        "raw_metric": result["raw_metric"],
        "raw_value": round(result["raw_value"], 4),
        "duration_ms": result["duration_ms"],
        "ground_truth": truth,
        "ground_truth_display_name": display_name(truth) if truth else None,
        "correct": (result["identity"] == truth) if truth else None,
        "reference_url": result["reference"]["url"],
        "probe_url": probe.get("url"),
        "probe_thumbnail": probe.get("thumbnail"),
    }


# ----------------------------------------------------------------------
# Status and datasets
# ----------------------------------------------------------------------
@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "face_detection_available": face_detection_available(),
        "datasets": {key: engine.status for key, engine in DATASETS.items()},
        "models": [{"id": model_id, "name": MODEL_NAMES[model_id]} for model_id in MODEL_IDS],
    }


@app.get("/api/datasets")
def list_datasets():
    return [engine.summary() for engine in DATASETS.values()]


@app.get("/api/datasets/{dataset_id}")
def get_dataset(dataset_id: str):
    engine = DATASETS.get(dataset_id)
    if engine is None:
        raise HTTPException(404, f"Unknown dataset: {dataset_id}")
    return engine.summary()


@app.get("/api/datasets/{dataset_id}/evaluation")
def get_evaluation(dataset_id: str):
    """Held-out evaluation of all three models on this dataset."""
    engine = ready_engine(dataset_id)
    return {
        "dataset": engine.id,
        "label": engine.label,
        "held_out_images": int(len(engine.test_idx)),
        "reference_images": int(len(engine.train_idx)),
        "identities": len(engine.identities),
        "models": [engine.evaluation[model_id] for model_id in MODEL_IDS],
    }


# ----------------------------------------------------------------------
# Reference gallery
# ----------------------------------------------------------------------
@app.get("/api/datasets/{dataset_id}/identities")
def list_identities(
    dataset_id: str,
    search: str = "",
    offset: int = Query(0, ge=0),
    limit: int = Query(60, ge=1, le=500),
):
    engine = ready_engine(dataset_id)
    needle = search.strip().lower()
    names = [
        name
        for name in engine.identities
        if not needle or needle in name.lower() or needle in display_name(name).lower()
    ]
    accuracy = {
        model_id: {row["identity"]: row["accuracy"] for row in engine.evaluation[model_id]["per_identity"]}
        for model_id in MODEL_IDS
    }
    items = []
    for name in names[offset : offset + limit]:
        samples = engine.identity_samples[name]
        reference_samples = [s for s in samples if not engine.is_test[s]]
        items.append(
            {
                "identity": name,
                "display_name": display_name(name),
                "image_count": len(samples),
                "reference_count": len(reference_samples),
                "held_out_count": len(samples) - len(reference_samples),
                "cover": engine.image_ref(engine.cover_sample(name)),
                "accuracy": {model_id: accuracy[model_id].get(name) for model_id in MODEL_IDS},
            }
        )
    return {"total": len(names), "offset": offset, "limit": limit, "items": items}


@app.get("/api/datasets/{dataset_id}/identities/{identity}")
def get_identity(dataset_id: str, identity: str):
    engine = ready_engine(dataset_id)
    samples = engine.identity_samples.get(identity)
    if samples is None:
        raise HTTPException(404, f"Unknown identity: {identity}")
    return {
        "identity": identity,
        "display_name": display_name(identity),
        "image_count": len(samples),
        "images": [engine.image_ref(sample) for sample in samples],
        "accuracy": {
            model_id: next(
                (
                    row["accuracy"]
                    for row in engine.evaluation[model_id]["per_identity"]
                    if row["identity"] == identity
                ),
                None,
            )
            for model_id in MODEL_IDS
        },
    }


@app.get("/api/datasets/{dataset_id}/images/{sample_id}")
def get_image(dataset_id: str, sample_id: int):
    """Serve one dataset photo by sample id (never by path)."""
    engine = ready_engine(dataset_id)
    if not 0 <= sample_id < len(engine.paths):
        raise HTTPException(404, "Unknown image")
    return FileResponse(engine.paths[sample_id], headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/datasets/{dataset_id}/samples")
def held_out_samples(
    dataset_id: str,
    count: int = Query(12, ge=1, le=60),
    seed: Optional[int] = None,
):
    """Random held-out photos the models never saw, to use as probes."""
    engine = ready_engine(dataset_id)
    rng = np.random.default_rng(seed)
    chosen = rng.choice(engine.test_idx, size=min(count, len(engine.test_idx)), replace=False)
    return [engine.image_ref(sample) for sample in chosen]


# ----------------------------------------------------------------------
# Recognition
# ----------------------------------------------------------------------
def _resolve_models(model):
    if model == "all":
        return list(MODEL_IDS)
    if model not in MODEL_IDS:
        raise HTTPException(400, f"Unknown model: {model}. Use one of {MODEL_IDS} or 'all'.")
    return [model]


@app.post("/api/recognize")
async def recognize(
    dataset: str = Form("dataset1"),
    model: str = Form("all"),
    auto_crop: bool = Form(True),
    sample_id: Optional[int] = Form(None),
    file: Optional[UploadFile] = File(None),
):
    """Match one probe photo against the reference gallery.

    Send either ``file`` (an uploaded photo) or ``sample_id`` (a held-out
    dataset photo). ``model`` is one model id or ``all`` to compare the three.
    """
    engine = ready_engine(dataset)
    model_ids = _resolve_models(model)

    if file is not None:
        image_bytes = await file.read()
        if len(image_bytes) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, "The photo is larger than 15 MB.")
        try:
            feature_vector, gray_image, info = prepare_probe(image_bytes, auto_crop)
        except ValueError as problem:
            raise HTTPException(400, str(problem))
        probe = {
            "source": "upload",
            "filename": file.filename,
            "url": None,
            "ground_truth": None,
            **info,
        }
    elif sample_id is not None:
        if not 0 <= sample_id < len(engine.y):
            raise HTTPException(404, "Unknown sample")
        if not engine.is_test[sample_id]:
            raise HTTPException(400, "Only held-out photos can be used as probes.")
        feature_vector = engine.X[sample_id]
        gray_image = engine.gray[sample_id]
        reference = engine.image_ref(sample_id)
        probe = {
            "source": "held_out",
            "filename": engine.paths[sample_id].name,
            "url": reference["url"],
            "sample_id": sample_id,
            "ground_truth": reference["identity"],
            "ground_truth_display_name": reference["display_name"],
            "face_detection_available": face_detection_available(),
            "face_detected": True,
            "face_box": None,
            "cropped": False,
            "preprocessed": _png_data_url(gray_image, scale=3),
            "thumbnail": _png_data_url(gray_image),
        }
    else:
        raise HTTPException(400, "Send a photo in 'file' or a held-out 'sample_id'.")

    results = []
    for model_id in model_ids:
        result = engine.recognize(feature_vector, gray_image, model_id)
        if probe["ground_truth"]:
            result["correct"] = result["identity"] == probe["ground_truth"]
        else:
            result["correct"] = None
        results.append(result)

    # The headline answer comes from the model that is most accurate on this dataset
    best = max(results, key=lambda r: r["model_accuracy"])
    agreeing = [r["model"] for r in results if r["identity"] == best["identity"]]

    _append_log([_log_entry(engine, result, probe["source"], probe) for result in results])

    return {
        "id": uuid.uuid4().hex[:12],
        "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "dataset": engine.id,
        "dataset_label": engine.label,
        "gallery": {
            "identities": len(engine.identities),
            "reference_images": int(len(engine.train_idx)),
        },
        "probe": probe,
        "best_model": best["model"],
        "agreement": {"models": agreeing, "count": len(agreeing), "of": len(results)},
        "results": results,
    }


@app.post("/api/batch")
def batch_screening(
    dataset: str = Form("dataset1"),
    model: str = Form("lbph"),
    count: int = Form(40),
    seed: Optional[int] = Form(None),
):
    """Screen a batch of random held-out photos and log every result."""
    engine = ready_engine(dataset)
    model_ids = _resolve_models(model)
    count = max(1, min(count, 300, len(engine.test_idx)))
    rng = np.random.default_rng(seed)
    chosen = rng.choice(engine.test_idx, size=count, replace=False)
    batch_id = uuid.uuid4().hex[:8]

    started = time.perf_counter()
    entries = []
    for sample in chosen:
        reference = engine.image_ref(sample)
        probe = {
            "ground_truth": reference["identity"],
            "url": reference["url"],
            "thumbnail": None,
        }
        for model_id in model_ids:
            result = engine.recognize(engine.X[sample], engine.gray[sample], model_id)
            entries.append(_log_entry(engine, result, "batch", probe, batch_id))
    _append_log(entries)

    by_model = []
    for model_id in model_ids:
        rows = [entry for entry in entries if entry["model"] == model_id]
        by_model.append(
            {
                "model": model_id,
                "model_name": MODEL_NAMES[model_id],
                "screened": len(rows),
                "correct": sum(1 for row in rows if row["correct"]),
                "accuracy": sum(1 for row in rows if row["correct"]) / len(rows),
                "mean_confidence": sum(row["confidence"] for row in rows) / len(rows),
                "verdicts": {
                    verdict: sum(1 for row in rows if row["verdict"] == verdict)
                    for verdict in ["match", "review", "no_match"]
                },
            }
        )
    return {
        "batch_id": batch_id,
        "dataset": engine.id,
        "screened": count,
        "duration_ms": round((time.perf_counter() - started) * 1000, 1),
        "models": by_model,
        "entries": entries,
    }


# ----------------------------------------------------------------------
# Recognition log
# ----------------------------------------------------------------------
@app.get("/api/recognitions")
def list_recognitions(
    limit: int = Query(200, ge=1, le=MAX_LOG_ENTRIES),
    dataset: Optional[str] = None,
    model: Optional[str] = None,
):
    """Most recent recognitions first."""
    with _log_lock:
        rows = list(_log)
    if dataset:
        rows = [row for row in rows if row["dataset"] == dataset]
    if model:
        rows = [row for row in rows if row["model"] == model]
    rows.reverse()
    return {"total": len(rows), "items": rows[:limit]}


@app.get("/api/recognitions/summary")
def recognitions_summary():
    """Aggregates over the whole recognition log."""
    with _log_lock:
        rows = list(_log)

    def aggregate(group):
        verified = [row for row in group if row["correct"] is not None]
        return {
            "total": len(group),
            "verdicts": {
                verdict: sum(1 for row in group if row["verdict"] == verdict)
                for verdict in ["match", "review", "no_match"]
            },
            "mean_confidence": (sum(row["confidence"] for row in group) / len(group)) if group else None,
            "mean_duration_ms": (sum(row["duration_ms"] for row in group) / len(group)) if group else None,
            "verified": len(verified),
            "verified_correct": sum(1 for row in verified if row["correct"]),
            "verified_accuracy": (
                sum(1 for row in verified if row["correct"]) / len(verified) if verified else None
            ),
        }

    by_model = []
    for model_id in MODEL_IDS:
        group = [row for row in rows if row["model"] == model_id]
        by_model.append({"model": model_id, "model_name": MODEL_NAMES[model_id], **aggregate(group)})

    by_dataset = []
    for engine in DATASETS.values():
        group = [row for row in rows if row["dataset"] == engine.id]
        by_dataset.append({"dataset": engine.id, "label": engine.label, **aggregate(group)})

    by_source = {
        source: sum(1 for row in rows if row["source"] == source)
        for source in ["upload", "held_out", "batch"]
    }

    counts = {}
    for row in rows:
        key = (row["dataset"], row["identity"])
        counts[key] = counts.get(key, 0) + 1
    top_identities = [
        {"dataset": dataset, "identity": identity, "display_name": display_name(identity), "count": count}
        for (dataset, identity), count in sorted(counts.items(), key=lambda item: -item[1])[:10]
    ]

    return {
        **aggregate(rows),
        "first_timestamp": rows[0]["timestamp"] if rows else None,
        "last_timestamp": rows[-1]["timestamp"] if rows else None,
        "by_model": by_model,
        "by_dataset": by_dataset,
        "by_source": by_source,
        "top_identities": top_identities,
    }


@app.delete("/api/recognitions")
def clear_recognitions():
    global _log
    with _log_lock:
        _log = []
        if LOG_FILE.exists():
            LOG_FILE.unlink()
    return {"cleared": True}
