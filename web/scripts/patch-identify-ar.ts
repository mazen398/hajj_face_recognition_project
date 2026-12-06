// One-off editorial pass on the Arabic "identify" namespace (review fixes). Safe to re-run.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const file = join(import.meta.dir, '..', 'src/i18n/locales/ar/identify.json')
type Json = { [key: string]: string | Json }
const data = JSON.parse(readFileSync(file, 'utf8')) as Json

const set = (path: string, value: string) => {
  const parts = path.split('.')
  let node = data
  for (const part of parts.slice(0, -1)) node = node[part] as Json
  const last = parts[parts.length - 1]
  if (typeof node[last] !== 'string') throw new Error(`No string at ${path}`)
  node[last] = value
}

const honestyCore =
  'يعرض النظام دائمًا أقرب هوية مسجلة، فحتى الشخص غير المسجل يُعرض مقابله اسم، ولهذا تُعرض درجة الثقة المنخفضة بعبارة «$t(common:verdict.no_match)». ودرجة الثقة معايرة على الأشخاص المسجلين فقط، لذا قد تكون مرتفعة أيضًا لشخص غير مسجل أو لصورة ليست لوجه.'

const fixes: Record<string, string> = {
  'page.description':
    'أرفق صورة للوجه لمطابقتها مع الصور المرجعية في المجموعة المحددة، فتُعرض أقرب هوية مسجلة مع درجة ثقة معايرة.',
  'units.megabytes': '{{value}} ميجابايت',
  'errors.tooLarge': 'حجم الصورة يتجاوز 15 ميجابايت.',
  'errors.unknownSample': 'عينة غير معروفة',
  'photo.referenceOf': 'صورة مرجعية: {{name}}',
  'probe.dropIdle': 'أفلت صورة وجه هنا، أو انقر للاستعراض',
  'probe.autoCrop.label': 'اقتصاص تلقائي حول الوجه',
  'probe.autoCrop.notInstalled':
    'خاصية اكتشاف الوجوه غير مثبتة على الخادم، لذا تُستخدم الصور كما هي. ارفع صورًا أمامية مقتصة بإحكام حول الوجه مثل الصور المرجعية.',
  'probe.autoCrop.unknown':
    'لم يُفد الخادم بما إذا كانت خاصية اكتشاف الوجوه مثبتة. لا تُقتص الصور المرفوعة حول الوجه إلا إذا كانت مثبتة.',
  'probe.autoCrop.enabled': 'يكتشف الوجه في الصورة المرفوعة ويقتصها حوله قبل المطابقة.',
  'samples.shuffle': 'صور أخرى',
  'samples.description':
    'لم تطّلع الخوارزميات على هذه الصور أثناء التدريب، والهوية الحقيقية لكل منها معروفة، لذا يمكن التحقق من النتيجة.',
  'explainer.coversLabel': 'أول الهويات المسجلة',
  'explainer.accuracy.eyebrow': 'مقيسة على الصور المستبعدة من التدريب',
  'explainer.accuracy.title': 'كم مرة تتعرف كل خوارزمية على الشخص الصحيح',
  'explainer.accuracy.notSelected': 'غير مختارة',
  'explainer.confidence.honesty': honestyCore,
  'processing.label': 'جارٍ التعرف',
  // "التوحيد" carries a strong religious meaning (Tawhid); "التسوية" is the usual term for normalisation.
  'processing.normalise.title': 'التسوية',
  'pipeline.normalise.title': 'التسوية',
  'pipeline.photo.heldOut': 'صورة من المجموعة المرجعية مستبعدة من التدريب، ولم تُستخدم فيه قط.',
  'pipeline.compare.knn_zero': 'تصوّت أقرب 5 صور من بين {{formatted}} هوية بأوزان تحددها المسافة.',
  'pipeline.compare.knn_one': 'تصوّت أقرب 5 صور لهوية واحدة بأوزان تحددها المسافة.',
  'pipeline.compare.knn_two': 'تصوّت أقرب 5 صور من بين هويتين بأوزان تحددها المسافة.',
  'pipeline.compare.knn_few': 'تصوّت أقرب 5 صور من بين {{formatted}} هويات بأوزان تحددها المسافة.',
  'pipeline.compare.knn_many': 'تصوّت أقرب 5 صور من بين {{formatted}} هوية بأوزان تحددها المسافة.',
  'pipeline.compare.knn_other': 'تصوّت أقرب 5 صور من بين {{formatted}} هوية بأوزان تحددها المسافة.',
  'pipeline.calibrate.detail':
    'تُحوَّل الدرجة الأولية إلى احتمال معايَر على الصور المستبعدة من التدريب. النتيجة: {{verdict}}.',
  'match.honesty': `${honestyCore} تحقق من المطابقة بصريًا قبل اتخاذ أي إجراء بناءً عليها.`,
  'match.algorithmNote':
    'نسبة الإجابات الصحيحة {{accuracy}} على الصور المستبعدة من التدريب في هذه المجموعة · زمن الإجابة {{time}}',
  'match.rawScore.chi_square_distance':
    'مسافة مربع كاي {{distance}} عن أقرب صورة مرجعية (كلما قلّت كانت الصورة أقرب)',
  'match.agreement.onlyNamed': 'لم تُظهر هذه الهوية سوى {{names}}، وخالفتها الخوارزميات الأخرى.',
  'match.agreement.onlyThis': 'لم تُظهر هذه الهوية سوى هذه الخوارزمية، وخالفتها الخوارزميات الأخرى.',
  'match.agreement.some_one': 'خوارزمية واحدة من أصل {{of}} متفقة على هذه الهوية ({{names}}).',
  'comparison.eyebrow': 'مقارنة مباشرة',
  'candidates.asideVote': 'حصة التصويت بين أقرب 5 جيران',
  'neighbors.aside': 'المسافة الأصغر تعني صورة أقرب',
  'neighbors.alt': 'الصورة المرجعية رقم {{id}}: {{name}}',
  'neighbors.noDistance': 'دون مسافة',
  'probeDetails.alt': 'صورة الاستعلام بعد المعالجة الأولية: ⁦64 × 64⁩ بكسل بتدرج رمادي',
  'record.title': 'سجل الخدمة الذي قد تفتحه المطابقة',
}

for (const [path, value] of Object.entries(fixes)) set(path, value)
writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
console.log('patched', Object.keys(fixes).length)
