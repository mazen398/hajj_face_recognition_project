// Scripted intent matcher. Not a language model: every intent is a set of
// keyword patterns, English and Arabic, and the best scoring intent answers.
//
// This file has no dependency on the translation runtime, so it can be checked
// from a plain script (web/scripts/check-assistant-ar.ts).
import type { DatasetId, ModelId } from '@/lib/types'
import type { QuestionContext } from './types'

/** Minimum score an intent needs to answer; below it the assistant falls back */
export const MATCH_THRESHOLD = 2.5

export const INTENT_IDS = [
  'best_algorithm',
  'model_accuracy',
  'compare_sets',
  'dataset_size',
  'confidence',
  'needs_review',
  'not_enrolled',
  'how_lbph',
  'how_pca',
  'how_lda',
  'preprocessing',
  'log_summary',
  'top_identities',
  'hardest_identities',
  'common_confusions',
  'speed',
  'peak_hour',
  'busiest_zone',
  'zone_status',
  'checkpoints',
  'alerts',
  'pilgrims_on_site',
  'screened_today',
  'help',
  'greeting',
] as const
export type IntentId = (typeof INTENT_IDS)[number]
export type TopicId = 'recognition' | 'reference' | 'operations' | 'general'

/**
 * Folds the spelling variants of Arabic so that a question and a pattern meet:
 * diacritics and tatweel are removed, the alef forms become a bare alef,
 * teh marbuta becomes heh, alef maksura becomes yeh, hamza seats lose the hamza,
 * and Arabic-Indic digits become Western digits. Latin text is left as it is.
 */
export function foldArabic(text: string) {
  return text
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
}

export function normalise(question: string) {
  return foldArabic(question.toLowerCase())
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Not preceded / not followed by an Arabic letter (JavaScript's \b only knows Latin) */
const B = '(?<![\\u0621-\\u064A])'
const E = '(?![\\u0621-\\u064A])'

interface Pattern {
  test: RegExp
  weight: number
}
const p = (test: RegExp, weight: number): Pattern => ({ test, weight })
/** An Arabic pattern, written in ordinary spelling and folded the same way as the question */
const ar = (source: string, weight: number): Pattern => ({ test: new RegExp(foldArabic(source), 'u'), weight })
const arTest = (source: string) => new RegExp(foldArabic(source), 'u')

const FIRST_SET_AR = arTest(`الأولى${E}|المجموعة 1${E}|المضبوط|مجموعة التسجيل|ييل`)
const SECOND_SET_AR = arTest(`الثانية${E}|المجموعة 2${E}|الواقعي|صور واقعية|غير المقيد|غير مقيد|بينز`)

function extractDataset(q: string): DatasetId | null {
  const first =
    /\b(set|dataset) (1|one)\b|\bfirst (reference )?set|controlled|enrol+ment set|yale/.test(q) || FIRST_SET_AR.test(q)
  const second =
    /\b(set|dataset) (2|two)\b|\bsecond (reference )?set|in the wild|wild set|\bpins\b|unconstrained/.test(q) || SECOND_SET_AR.test(q)
  if (first === second) return null
  return first ? 'dataset1' : 'dataset2'
}

const LBPH_AR = arTest('الأنماط الثنائية|أنماط ثنائية|النمط الثنائي|ال بي بي اتش')
const LDA_AR = arTest('فيشر|التحليل التمييزي|تمييزي|ال دي ايه')
const PCA_AR = arTest('الوجوه الذاتية|وجوه ذاتية|المكونات الرئيسية|المكونات الأساسية|مكونات رئيسية|ايجن|بي سي ايه')

function extractModel(q: string): ModelId | null {
  if (/lbph|local binary/.test(q) || LBPH_AR.test(q)) return 'lbph'
  if (/\blda\b|fisher|discriminant/.test(q) || LDA_AR.test(q)) return 'pca_lda_knn'
  if (/\bpca\b|eigen|principal component/.test(q) || PCA_AR.test(q)) return 'pca_knn'
  return null
}

export function readQuestion(question: string): QuestionContext {
  const normalised = normalise(question)
  return { normalised, dataset: extractDataset(normalised), model: extractModel(normalised) }
}

const EXPLAIN_EN = /how does|how do\b|\bworks?\b|explain|what is|what are|describe/
const EXPLAIN_AR = arTest(
  'كيف (تعمل|يعمل|تشتغل|يشتغل)|اشرح|شرح|وضح|ما هي|ما هو|ماهي|ماهو|ما المقصود|ماذا تعني|ما معنى|طريقة عمل|آلية عمل|عرفني|عرف لي|فكرة',
)
const ACCURACY_EN = /accura|how (good|well|reliable)|perform|correct|error rate/
const ACCURACY_AR = arTest(`دقة|${B}أدق|الأدق|(?<!ال)دقيق|نسبة الخطأ|معدل الخطأ|نسبة الصواب|مدى (جودة|موثوقية)|أداء`)

const explainsQuestion = (q: string) => EXPLAIN_EN.test(q) || EXPLAIN_AR.test(q)
const asksAccuracy = (q: string) => ACCURACY_EN.test(q) || ACCURACY_AR.test(q)
const explains = (model: ModelId) => (context: QuestionContext) =>
  context.model === model && explainsQuestion(context.normalised) && !asksAccuracy(context.normalised) ? 5 : 0

export interface IntentRule {
  id: IntentId
  topic: TopicId
  /** Each matching pattern adds its weight to the intent's score */
  patterns: Pattern[]
  /** Extra score from the extracted context (named algorithm, reference set) */
  boost?: (context: QuestionContext) => number
}

const ALGORITHM_AR = '(خوارزمي\\S*|نموذج|نماذج|طريقة|طرق)'
const PEOPLE_AR = '(هوي\\S*|أشخاص|الأشخاص|شخص|الشخص|أفراد|الأفراد|وجوه|الوجوه)'

export const INTENT_RULES: IntentRule[] = [
  {
    id: 'best_algorithm',
    topic: 'recognition',
    patterns: [
      p(/(most|more) accurate|best (algorithm|model|method)|highest accuracy|which (algorithm|model|method) (is|should|performs|wins|works) /, 4),
      p(/\b(algorithm|model|method)s?\b/, 0.5),
      // "How accurate is the second set?" names no algorithm: answer with the ranking
      p(ACCURACY_EN, 2.5),
      ar(
        `(أدق|أفضل|أحسن|أنسب|أقوى) (ال)?${ALGORITHM_AR}|${ALGORITHM_AR} (هي )?(ال)?(أدق|أفضل|أحسن|أنسب|أقوى|أعلى دقة|أكثر دقة)|أعلى دقة|أكثر دقة|الأدق|(تتفوق|يتفوق|تتصدر|يتصدر)`,
        4,
      ),
      ar('خوارزمي|نموذج|نماذج', 0.5),
      p(ACCURACY_AR, 2.5),
    ],
  },
  {
    id: 'model_accuracy',
    topic: 'recognition',
    patterns: [p(ACCURACY_EN, 1), p(ACCURACY_AR, 1)],
    boost: (context) => (context.model && asksAccuracy(context.normalised) ? 5 : 0),
  },
  {
    id: 'compare_sets',
    topic: 'reference',
    patterns: [
      p(/compar|difference between|\bversus\b|\bvs\b/, 3),
      p(/harder|more difficult|so (low|poor|bad)|worse|why .*(second|set 2|wild|pins)/, 3.5),
      p(/(reference|data) ?sets?\b/, 0.5),
      ar('قارن|مقارنة|الفرق بين|الاختلاف بين|ما الفرق|مقابل', 3),
      ar(
        `${B}أصعب|الأصعب|أكثر صعوبة|لماذا .*(الثانية|الواقعي|pins)|(الثانية|الواقعي\\S*|pins) .*(منخفض|ضعيف|متدني|أسوأ|أقل)|(منخفض|ضعيف|متدني|أسوأ|أقل)\\S* .*(الثانية|الواقعي)`,
        3.5,
      ),
      ar('مجموعة|المجموعتين|المجموعتان|مجموعتي', 0.5),
    ],
  },
  {
    id: 'dataset_size',
    topic: 'reference',
    patterns: [
      p(/how (many|much) (identit|people are enrol|persons|subjects|photos|images|pictures|reference|held)/, 3.5),
      p(/enrol+ed\b|reference photos|held out photos|size of the (gallery|reference|set)|gallery size/, 2.5),
      ar(`كم (عدد |يبلغ عدد )?(ال)?(هوي|صور|مسجل|أشخاص|شخص|أفراد)|عدد (ال)?(هويات|صور|مسجلين|أشخاص)|كم (هوية|صورة)${E}`, 4),
      ar(`هوي\\S* (ال)?مسجل|${B}(ال)?مسجلة${E}|المسجلين|المسجلون|صور\\S* (ال)?مرجعية|صور\\S* (ال)?مستبعدة|حجم (ال)?(مجموعة|معرض|صور)`, 2.5),
    ],
  },
  {
    id: 'confidence',
    topic: 'recognition',
    patterns: [
      p(/confidence|calibrat/, 3),
      p(/verdict|bands?\b|threshold|score/, 2.5),
      p(/calculated|computed|mean\b/, 0.5),
      ar('الثقة|درجة ثقة|معاير|المعايرة', 3),
      ar(`نطاق|عتبة|العتبات|عتبات|حد (ال)?(قبول|مطابقة)|(تحدد|تحديد|تتحدد) النتيجة|${B}(ال)?درجة${E}`, 2.5),
      ar('تحسب|يحسب|حساب|تحتسب', 0.5),
    ],
  },
  {
    id: 'needs_review',
    topic: 'recognition',
    patterns: [
      p(/needs? review|review (band|verdict|mean)|manual (review|check)/, 4.5),
      p(/operator (should|do|does)|what should (i|the operator|we) do/, 2.5),
      ar('مراجعة|تدقيق يدوي|تحقق يدوي', 4.5),
      ar('ماذا (يفعل|أفعل|نفعل|على) (ال)?(مشغل|موظف)|ماذا يجب (أن )?(أفعل|يفعل|نفعل)|ما المطلوب من (ال)?(مشغل|موظف)|ماذا علي أن أفعل', 2.5),
    ],
  },
  {
    id: 'not_enrolled',
    topic: 'recognition',
    patterns: [
      p(/not enrol+ed|is ?n t enrol+ed|unenrol+ed|unknown (person|face|pilgrim)|stranger|impostor|unregistered|not registered/, 6),
      p(/not in (the )?(gallery|reference|database|system)|outside the gallery|never (seen|enrol+ed)/, 6),
      ar(
        `غير (ال)?مسجل|(ليس|ليست|لم يكن) (ال)?مسجل|لم يسجل|لم يتم تسجيل|غير معروف|مجهول|${B}غريب|منتحل|(ليس|ليست|غير موجود|لا يوجد|لم يكن)( \\S+)? (في|ضمن) (ال)?(صور|مجموعة|قاعدة|نظام|معرض)|خارج (ال)?(مجموعة|صور|قاعدة|معرض)`,
        6,
      ),
    ],
  },
  { id: 'how_lbph', topic: 'recognition', patterns: [p(/local binary pattern/, 2), p(LBPH_AR, 2)], boost: explains('lbph') },
  { id: 'how_pca', topic: 'recognition', patterns: [p(/eigenfaces?/, 2), p(PCA_AR, 2)], boost: explains('pca_knn') },
  { id: 'how_lda', topic: 'recognition', patterns: [p(/fisherfaces?/, 2), p(LDA_AR, 2)], boost: explains('pca_lda_knn') },
  {
    id: 'preprocessing',
    topic: 'reference',
    patterns: [
      p(/pre ?process|gr[ae]yscale|64 x 64|64x64|resiz|face detect|\bcrop/, 4),
      p(/prepar(e|ed|ation)|what happens to (the|a|my) (photo|image|picture)/, 3),
      ar(
        '(ال)?معالجة (ال)?(أولية|مسبقة|تمهيدية)|رمادي|64 ?x? ?64|تغيير (ال)?حجم|تصغير|كشف (ال)?(وجه|وجوه)|اكتشاف (ال)?(وجه|وجوه)|قص (ال)?(صور|وجه)|اقتصاص',
        4,
      ),
      ar('(تجهيز|تحضير|تهيئة|إعداد) (ال)?صور|ماذا يحدث لل?صور|معالجة', 3),
      ar('قبل (ال)?(مقارنة|مطابقة|تعرف)', 1.5),
    ],
  },
  {
    id: 'log_summary',
    topic: 'recognition',
    patterns: [
      p(/recognitions?( have been| were)? (so far|run|logged|today)|how many recognitions|how many matches/, 4),
      p(/recognition log|\blog\b|verdict split|mean confidence|verified accuracy|so far|history|activity/, 4),
      ar(
        'كم (عدد )?(عمليات|عملية) (ال)?(تعرف|مطابقة)|عدد (عمليات )?(ال)?تعرف|عمليات (ال)?تعرف (ال)?(منفذ|مسجل|حتى|اليوم)|كم (عدد )?(ال)?مطابقات|كم (مرة|عملية) (تم|جرى|جرت|تمت|نفذ)',
        4,
      ),
      ar(`${B}(ال|بال|لل|وال)?سجل${E}|توزيع النتائج|الدقة الموثقة|حتى الآن|${B}(ال)?نشاط${E}`, 4),
      ar('متوسط (درجة |درجات )?الثقة', 6),
    ],
  },
  {
    id: 'top_identities',
    topic: 'recognition',
    patterns: [
      p(/most (frequently|often|commonly) (matched|returned|recogni[sz]ed)|matched most|top (matched )?identit|most frequent/, 5),
      ar(
        `${PEOPLE_AR} (ال)?أكثر (تكرارا?|ظهورا?|مطابقة|ورودا?|شيوعا?)|أكثر (ال)?(هويات|أشخاص|وجوه) (تكرارا?|ظهورا?|مطابقة|ورودا?|شيوعا?)|(تتكرر|تكررت|تظهر|ظهرت|طوبقت|تطابق|تطابقت) أكثر|الأكثر مطابقة|أكثر من (تمت|جرت) مطابقته`,
        5,
      ),
    ],
  },
  {
    id: 'hardest_identities',
    topic: 'reference',
    patterns: [
      p(/hardest|most difficult to|worst (identit|subject|person)|lowest (per identity )?accuracy|struggles? with/, 5),
      ar(
        `${PEOPLE_AR} (ال)?(أصعب|أكثر صعوبة|أقل دقة|أدنى دقة|أسوأ)|(أصعب|أسوأ) (ال)?(هوي|أشخاص|شخص|أفراد|وجوه)|يصعب (ال)?تعرف|صعوبة في (ال)?تعرف|(تتعثر|يتعثر)`,
        5,
      ),
    ],
  },
  {
    id: 'common_confusions',
    topic: 'reference',
    patterns: [
      p(/confus|mistaken for|mixed up|mix up|misidentif|wrong(ly)? (match|identif|named)/, 5),
      ar('خلط|يخلط|تخلط|التباس|تلتبس|يلتبس|أخطاء (ال)?(تعرف|مطابقة|تسمية)|تعرف خاطئ|مطابق\\S* خاطئ|(يخطئ|تخطئ) بين|تسمية خاطئة', 5),
    ],
  },
  {
    id: 'speed',
    topic: 'recognition',
    patterns: [
      p(/how (fast|quick|long|slow)|\bspeed\b|latency|duration|milliseconds|time does|faster|fastest/, 5.5),
      ar(
        'سرعة|سريع|أسرع|بطء|بطيء|أبطأ|تستغرق|يستغرق|المدة|زمن|مللي ?ثانية|ميلي ?ثانية|الوقت اللازم|وقت (ال)?(تعرف|مطابقة|معالجة)|كم من الوقت|كم ثانية',
        5.5,
      ),
    ],
  },
  {
    id: 'peak_hour',
    topic: 'operations',
    patterns: [
      p(/peak (hour|time)|busiest (hour|time)|rush hour|hourly|what time/, 6),
      ar('ذروة|(أكثر|أشد) (ال)?(ساعات|أوقات) ازدحاما?|في أي (ساعة|وقت)|أي ساعة|متى (يكون|تكون|يبلغ|تبلغ|يشتد)|كل ساعة|بالساعة|أهدأ ساعة', 6),
    ],
  },
  {
    id: 'busiest_zone',
    topic: 'operations',
    patterns: [
      p(/busiest|densest|most crowded|highest density|fullest/, 4.5),
      p(/\bzones?\b|right now/, 0.5),
      ar('ازدحام|مزدحم|ازدحم|اكتظاظ|مكتظ|أعلى كثافة|أكثر كثافة|الأكثف|أكثف|(أعلى|أكثر) (ال)?(منطقة|مناطق) (كثافة|ازدحاما?)', 4.5),
      ar('منطقة|مناطق|الآن|حاليا', 0.5),
    ],
  },
  {
    id: 'zone_status',
    topic: 'operations',
    patterns: [
      p(/critical|elevated|over capacity|at risk|\bdensity\b/, 3),
      p(/\bzones?\b/, 1.5),
      p(/crowd/, 1.5),
      ar(`حرج|(مناطق|منطقة|كثافة) (ال)?مرتفع|مرتفعة الكثافة|(تجاوز|تتجاوز|فوق)\\S* (ال)?(طاقة|سعة)|في خطر|${B}(ال)?كثافة`, 3),
      ar('منطقة|مناطق', 1.5),
      ar('حشود|حشد', 1.5),
    ],
  },
  {
    id: 'checkpoints',
    topic: 'operations',
    patterns: [
      p(/checkpoints?|\bgates?\b|\bcp ?\d+/, 3.5),
      p(/offline|degraded|\bdown\b|online/, 3),
      ar('(نقاط|نقطة) (ال)?(تحقق|تفتيش)|بوابة|بوابات|البوابة|البوابات', 3.5),
      ar(`متوقف|غير متصل|خارج الخدمة|متعثر|متدهور|معطل|${B}عطل|لا تعمل|${B}متصلة${E}`, 3),
    ],
  },
  {
    id: 'alerts',
    topic: 'operations',
    patterns: [
      p(/alerts?\b|incidents?|alarms?|warnings?|open issues/, 4.5),
      ar('تنبيه|إنذار|تحذير|بلاغ|حوادث|حادث|(مشكلات|مشاكل) مفتوحة', 4.5),
    ],
  },
  {
    id: 'pilgrims_on_site',
    topic: 'operations',
    patterns: [
      p(/pilgrims|head ?count|on site|occupancy|how many people are (here|there|present)/, 3.5),
      p(/how many/, 0.5),
      ar(`حجاج|${B}(ال)?حاج${E}|ضيوف الرحمن|معتمر|(أعداد|عدد) (ال)?(موجودين|حاضرين)|الإشغال`, 3.5),
      ar('في الموقع|بالموقع|في المشاعر|متواجد|موجودون|موجودين', 4),
      ar(`${B}كم${E}`, 0.5),
    ],
  },
  {
    id: 'screened_today',
    topic: 'operations',
    patterns: [
      p(/screened|screenings?|faces (were )?(checked|scanned)/, 5),
      ar('فحص|مسح (ال)?وجوه|(ال)?وجوه (ال)?(مفحوص|ممسوح)|عمليات (ال)?مسح', 5),
    ],
  },
  {
    id: 'help',
    topic: 'general',
    patterns: [
      p(/what can you|what do you (know|answer|cover)|\bhelp\b|capabilit|topics|what (can|does) (this|the) (platform|assistant) do/, 4),
      ar(
        'ماذا (تستطيع|يمكنك|تعرف|تجيب)|ما الذي (تستطيع|يمكنك)|بماذا (تستطيع|يمكنك)|ما (هي )?(ال)?أسئلة|مساعدة|ساعدني|قدراتك|المواضيع|الموضوعات|ماذا (يفعل|تفعل) (هذا |هذه )?(ال)?(مساعد|منصة)|ما وظيف',
        4,
      ),
    ],
  },
  {
    id: 'greeting',
    topic: 'general',
    patterns: [
      p(/^(hi|hello|hey|salam|salaam|assalamu? alaikum|good (morning|afternoon|evening))\b/, 2.6),
      ar(`^(مرحبا|السلام عليكم|سلام${E}|أهلا|هلا${E}|صباح الخير|مساء الخير|حياك)`, 2.6),
    ],
  },
]

export function scoreIntent(intent: IntentRule, context: QuestionContext) {
  const fromPatterns = intent.patterns.reduce((total, pattern) => total + (pattern.test.test(context.normalised) ? pattern.weight : 0), 0)
  return fromPatterns + (intent.boost?.(context) ?? 0)
}

/** The best intent for a question, or null when nothing reaches the threshold */
export function matchRule(question: string): { rule: IntentRule | null; score: number; context: QuestionContext } {
  const context = readQuestion(question)
  let best: IntentRule | null = null
  let score = 0
  for (const rule of INTENT_RULES) {
    const candidate = scoreIntent(rule, context)
    if (candidate > score) {
      best = rule
      score = candidate
    }
  }
  return score >= MATCH_THRESHOLD ? { rule: best, score, context } : { rule: null, score, context }
}
