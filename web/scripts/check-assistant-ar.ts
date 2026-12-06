// Checks the scripted assistant in both languages. Run from web/: bun scripts/check-assistant-ar.ts
//  1. en and ar "assistant" namespaces have the same keys (Arabic adds plural forms)
//  2. every literal key used in the owned sources exists
//  3. every suggested question / follow-up chip, in both languages, reaches its intended intent
//  4. at least three natural Arabic paraphrases per intent reach the right intent
//  5. English phrasings keep matching as before
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { INTENT_IDS, matchRule, readQuestion, type IntentId } from '../src/features/assistant/matcher'
import { QUESTION_INTENT, SUGGESTIONS, type QuestionKey } from '../src/features/assistant/suggestions'

const root = join(import.meta.dir, '..', 'src')
type Json = { [key: string]: string | Json }
const load = (lang: string, ns = 'assistant'): Json => JSON.parse(readFileSync(join(root, 'i18n/locales', lang, `${ns}.json`), 'utf8'))
const flatten = (obj: Json, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([k, v]) => (typeof v === 'string' ? [prefix + k] : flatten(v, `${prefix}${k}.`)))
const lookup = (obj: Json, key: string) => key.split('.').reduce<Json | string | undefined>((node, part) => (typeof node === 'object' ? node[part] : undefined), obj)

let failures = 0
const fail = (message: string) => {
  failures++
  console.log('FAIL', message)
}

// 1. key sets ---------------------------------------------------------------
const enJson = load('en')
const arJson = load('ar')
const en = flatten(enJson)
const ar = flatten(arJson)
const PLURAL = /_(zero|one|two|few|many|other)$/
const base = (keys: string[]) => new Set(keys.map((k) => k.replace(PLURAL, '')))
const enBase = base(en)
const arBase = base(ar)
for (const k of enBase) if (!arBase.has(k)) fail(`missing in ar: ${k}`)
for (const k of arBase) if (!enBase.has(k)) fail(`missing in en: ${k}`)
for (const k of en.filter((key) => PLURAL.test(key))) {
  const b = k.replace(PLURAL, '')
  for (const form of ['one', 'other']) if (!en.includes(`${b}_${form}`)) fail(`en plural missing ${b}_${form}`)
  for (const form of ['zero', 'one', 'two', 'few', 'many', 'other']) if (!ar.includes(`${b}_${form}`)) fail(`ar plural missing ${b}_${form}`)
}
for (const k of ar.filter((key) => PLURAL.test(key))) if (!en.some((key) => key.replace(PLURAL, '') === k.replace(PLURAL, ''))) fail(`ar plural without en: ${k}`)
// Same placeholders where both languages have the same key (Arabic may drop {{count}} in a plural form)
for (const k of en) {
  const e = lookup(enJson, k)
  const a = lookup(arJson, k) ?? lookup(arJson, k.replace(PLURAL, '_other'))
  if (typeof e !== 'string' || typeof a !== 'string') continue
  const vars = (s: string) => new Set([...s.matchAll(/{{(\w+)}}/g)].map((m) => m[1]))
  const ev = vars(e)
  for (const v of vars(a)) if (!ev.has(v) && !['count', 'referencePhotos', 'heldOutPhotos', 'pilgrims'].includes(v)) fail(`ar uses {{${v}}} not in en: ${k}`)
}
console.log(`keys: en ${en.length}, ar ${ar.length}`)

// 2. used keys ----------------------------------------------------------------
const files: string[] = [join(root, 'pages/AssistantPage.tsx')]
const walk = (dir: string) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (/\.tsx?$/.test(name)) files.push(path)
  }
}
walk(join(root, 'features/assistant'))
const common = flatten(load('en', 'common'))
const has = (keys: string[], key: string) => keys.some((k) => k === key || k.replace(PLURAL, '') === key)
let used = 0
for (const file of files) {
  const source = readFileSync(file, 'utf8')
  for (const m of source.matchAll(/\b(?:t|translate|i18nKey=)\(?\s*['"]([\w.:]+)['"]/g)) {
    const key = m[1]
    used++
    if (key.startsWith('common:')) {
      if (!has(common, key.slice(7))) fail(`${file}: common key missing ${key}`)
    } else if (!has(en, key.replace(/^assistant:/, ''))) fail(`${file}: key missing ${key}`)
  }
}
// Keys built at run time
const dynamic = [
  ...Object.keys(QUESTION_INTENT).map((k) => `questions.${k}`),
  ...SUGGESTIONS.flatMap((g) => [`suggestions.${g.id}.title`, `suggestions.${g.id}.note`]),
  ...['identities', 'photos', 'referencePhotos', 'heldOutPhotos', 'recognitions', 'loggedRecognitions', 'times', 'matches', 'zones', 'monitoredZones', 'checkpoints', 'people', 'entries', 'faces'].map((k) => `counts.${k}`),
  ...['normal', 'elevated', 'critical'].map((k) => `status.zone.${k}`),
  ...['online', 'degraded', 'offline'].flatMap((k) => [`status.checkpoint.${k}`, `status.checkpointInline.${k}`]),
  ...['info', 'warning', 'critical'].map((k) => `status.severity.${k}`),
  ...['pending', 'loading', 'training', 'ready', 'error'].map((k) => `status.dataset.${k}`),
  'intents.greeting.text',
  'intents.greeting.salam',
  'intents.how_lda.adds',
  'intents.how_lda.loses',
  ...['splitMatch', 'splitReview', 'splitNoMatch'].map((k) => `intents.log_summary.${k}`),
]
for (const key of dynamic) if (!has(en, key)) fail(`dynamic key missing ${key}`)
console.log(`literal keys checked: ${used}, dynamic: ${dynamic.length}`)

// 3. suggested questions and follow-up chips, both languages ------------------------
const expect = (question: string, intent: IntentId, label: string) => {
  const { rule, score } = matchRule(question)
  if (rule?.id !== intent) fail(`${label}: "${question}" -> ${rule?.id ?? 'fallback'} (${score}), expected ${intent}`)
}
for (const [lang, json] of [['en', enJson], ['ar', arJson]] as const) {
  for (const [key, intent] of Object.entries(QUESTION_INTENT) as [QuestionKey, IntentId][]) {
    const text = lookup(json, `questions.${key}`)
    if (typeof text !== 'string') fail(`${lang} question missing ${key}`)
    else expect(text, intent, `${lang} questions.${key}`)
  }
}

// 4. Arabic paraphrases ------------------------------------------------------------
const AR: Record<IntentId, string[]> = {
  best_algorithm: ['ما أفضل خوارزمية؟', 'أي الخوارزميات أدق؟', 'ما هي الخوارزمية الأكثر دقة', 'أي نموذج يعطي أعلى دقة؟', 'ايش افضل خوارزميه'],
  model_accuracy: ['ما دقة LBPH؟', 'كم دقة خوارزمية PCA + KNN', 'ما مدى دقة LDA في المجموعة الثانية؟', 'ما أداء خوارزمية الأنماط الثنائية؟', 'كم نسبة الخطأ في فيشر'],
  compare_sets: ['لماذا المجموعة الثانية أصعب؟', 'قارن بين المجموعتين', 'ما الفرق بين المجموعة الأولى والثانية؟', 'لماذا الدقة منخفضة في مجموعة الصور الواقعية؟', 'لماذا مجموعة Pins اصعب'],
  dataset_size: ['كم عدد الهويات المسجلة؟', 'كم صورة مرجعية لدينا؟', 'كم شخصا مسجلا في النظام؟', 'ما حجم المجموعة المرجعية؟', 'كم عدد الصور المستبعدة من التدريب'],
  confidence: ['كيف تُحسب درجة الثقة؟', 'ما معنى درجة الثقة؟', 'كيف تتم المعايرة؟', 'ما هي عتبات النتيجة؟', 'كيف يتم حساب الثقه'],
  needs_review: ['ماذا تعني تحتاج إلى مراجعة؟', 'ما المقصود بنتيجة المراجعة؟', 'متى تحتاج النتيجة إلى تحقق يدوي؟', 'ماذا يجب أن يفعل الموظف عند المراجعة؟'],
  not_enrolled: ['ماذا يحدث مع شخص غير مسجل؟', 'ماذا لو كان الحاج غير مسجل في النظام؟', 'هل يتعرف النظام على شخص مجهول؟', 'ماذا لو صورت شخصا غريبا؟', 'ماذا لو لم يكن الشخص ضمن الصور المرجعية'],
  how_lbph: ['كيف تعمل LBPH؟', 'اشرح خوارزمية LBPH', 'ما هي الأنماط الثنائية المحلية؟', 'كيف تعمل خوارزمية الأنماط الثنائية'],
  how_pca: ['كيف تعمل PCA؟', 'اشرح طريقة الوجوه الذاتية', 'ما هو تحليل المكونات الرئيسية؟', 'وضح لي فكرة PCA'],
  how_lda: ['كيف تعمل LDA؟', 'اشرح وجوه فيشر', 'ما هو التحليل التمييزي الخطي؟', 'ما فكرة خوارزمية LDA'],
  preprocessing: ['كيف تتم المعالجة الأولية للصور؟', 'ماذا يحدث للصورة قبل المقارنة؟', 'هل يتم قص الوجه من الصورة؟', 'لماذا تحول الصور إلى تدرج رمادي؟', 'كيف يتم تجهيز الصور'],
  log_summary: ['كم عدد عمليات التعرف المنفذة حتى الآن؟', 'لخص سجل التعرف', 'كم عملية مطابقة تمت اليوم؟', 'ما متوسط الثقة في السجل؟', 'ماذا يوجد في السجل'],
  top_identities: ['ما الهويات الأكثر مطابقة؟', 'من أكثر الأشخاص ظهورا في النتائج؟', 'أي الهويات تتكرر أكثر؟', 'ما الوجوه الأكثر تكرارا في السجل؟'],
  hardest_identities: ['ما الهويات الأصعب في التعرف عليها؟', 'من أصعب الأشخاص في التعرف؟', 'أي الهويات أقل دقة؟', 'من يصعب التعرف عليه؟'],
  common_confusions: ['ما أكثر حالات الخلط بين الهويات؟', 'من يخلط النظام بينهم؟', 'ما أخطاء التعرف الشائعة؟', 'أي الأشخاص يلتبس على الخوارزمية؟'],
  speed: ['ما سرعة التعرف؟', 'كم يستغرق التعرف على صورة؟', 'ما زمن المطابقة؟', 'أي خوارزمية أسرع؟', 'كم من الوقت تحتاج المطابقة'],
  peak_hour: ['ما ساعة الذروة اليوم؟', 'متى يكون الازدحام في أشده؟', 'في أي ساعة يكون الدخول أكثر؟', 'ما أكثر الساعات ازدحاما؟'],
  busiest_zone: ['ما المنطقة الأكثر ازدحاما الآن؟', 'أين الازدحام حاليا؟', 'ما أعلى منطقة كثافة؟', 'أي منطقة مكتظة الآن؟'],
  zone_status: ['ما المناطق ذات الكثافة الحرجة أو المرتفعة؟', 'هل توجد مناطق حرجة؟', 'ما حالة كثافة الحشود في المناطق؟', 'أي المناطق تجاوزت الطاقة الاستيعابية؟'],
  checkpoints: ['ما نقاط التحقق المتوقفة أو المتدهورة؟', 'هل هناك بوابات معطلة؟', 'ما حالة نقاط التحقق؟', 'أي نقطة تفتيش خارج الخدمة؟'],
  alerts: ['ما التنبيهات المفتوحة؟', 'هل توجد إنذارات حاليا؟', 'اعرض التنبيهات', 'ما آخر تحذير؟'],
  pilgrims_on_site: ['كم عدد الحجاج في الموقع؟', 'كم حاجا موجودون الآن؟', 'كم عدد ضيوف الرحمن في المشاعر؟', 'ما أعداد الحاضرين في الموقع؟'],
  screened_today: ['كم وجها فُحص اليوم؟', 'كم عدد الوجوه المفحوصة اليوم؟', 'كم عملية فحص تمت في نقاط التحقق؟', 'ما نتائج فحص الوجوه اليوم'],
  help: ['ما الأسئلة التي يمكنك الإجابة عنها؟', 'ماذا تستطيع أن تفعل؟', 'ساعدني', 'ما المواضيع التي تغطيها؟'],
  greeting: ['السلام عليكم', 'مرحبا', 'أهلا', 'صباح الخير'],
}
const EN: Partial<Record<IntentId, string[]>> = {
  best_algorithm: ['Which algorithm is most accurate?', 'How accurate is the second set?', 'best model'],
  model_accuracy: ['How accurate is LBPH?', 'How well does PCA perform on set 2?'],
  compare_sets: ['Why is the second reference set harder?', 'compare the sets'],
  dataset_size: ['How many identities are enrolled?', 'How many photos are there?'],
  how_lbph: ['How does LBPH work?', 'explain local binary patterns'],
  how_pca: ['How does PCA work?', 'What are eigenfaces?'],
  how_lda: ['How does LDA work?', 'explain fisherfaces'],
  log_summary: ['How many recognitions have been run so far?', 'show the log'],
  greeting: ['hello', 'Assalamu alaikum'],
  checkpoints: ['Is CP-07 down?'],
  not_enrolled: ['What if the person is a stranger?'],
}
for (const id of INTENT_IDS) {
  const list = AR[id]
  if (list.length < 3) fail(`fewer than 3 Arabic paraphrases for ${id}`)
  for (const q of list) expect(q, id, 'ar paraphrase')
}
for (const [id, list] of Object.entries(EN) as [IntentId, string[]][]) for (const q of list) expect(q, id, 'en phrasing')
// Out-of-scope questions must fall back rather than guess
for (const q of ['ما الطقس اليوم؟', 'من فاز بالمباراة؟', 'What is the weather?']) {
  const { rule } = matchRule(q)
  if (rule) fail(`out of scope "${q}" matched ${rule.id}`)
}
// Arabic mentions of the sets and algorithms
const context = [
  ['ما دقة LBPH في المجموعة الأولى؟', 'dataset1', 'lbph'],
  ['دقة خوارزمية فيشر في المجموعة الثانية', 'dataset2', 'pca_lda_knn'],
  ['أداء الوجوه الذاتية في المجموعة المضبوطة', 'dataset1', 'pca_knn'],
  ['دقة PCA + KNN على الصور الواقعية', 'dataset2', 'pca_knn'],
] as const
for (const [q, dataset, model] of context) {
  const c = readQuestion(q)
  if (c.dataset !== dataset || c.model !== model) fail(`context "${q}" -> ${c.dataset}/${c.model}, expected ${dataset}/${model}`)
}

console.log(failures ? `${failures} failure(s)` : 'all checks passed')
process.exit(failures ? 1 : 0)
