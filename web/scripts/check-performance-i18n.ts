// Checks the "performance" namespace: en and ar have the same keys (plural suffixes folded),
// and every key used in the owned sources exists.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..', 'src')
const load = (lang: string, ns: string) =>
  JSON.parse(readFileSync(join(root, 'i18n', 'locales', lang, `${ns}.json`), 'utf8')) as Record<string, unknown>

function flatten(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  )
}
const fold = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, '')

const en = new Set(flatten(load('en', 'performance')).map(fold))
const ar = new Set(flatten(load('ar', 'performance')).map(fold))
const onlyEn = [...en].filter((k) => !ar.has(k))
const onlyAr = [...ar].filter((k) => !en.has(k))
console.log('leaf keys en', flatten(load('en', 'performance')).length, 'ar', flatten(load('ar', 'performance')).length)
console.log('only in en:', onlyEn)
console.log('only in ar:', onlyAr)

const common = new Set(flatten(load('en', 'common')).map(fold))
const files = [
  join(root, 'pages', 'PerformancePage.tsx'),
  ...readdirSync(join(root, 'features', 'performance')).map((f) => join(root, 'features', 'performance', f)),
]
const used = new Set<string>()
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(/\b(?:t|tp)\(\s*['`]([^'`$]+)['`]/g)) used.add(m[1])
}
const missing = [...used].filter((k) => {
  if (k.startsWith('common:')) return !common.has(k.slice(7))
  const key = k.replace(/^performance:/, '')
  return !en.has(key) && ![...en].some((e) => e.startsWith(`${key}.`))
})
console.log('used', used.size, 'missing:', missing)

// Interpolation variables per key (plural forms folded); a nested $t(...) brings in the variables of its target.
function leaves(obj: Record<string, unknown>, prefix = ''): [string, string][] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? leaves(v as Record<string, unknown>, `${prefix}${k}.`) : [[`${prefix}${k}`, String(v)] as [string, string]],
  )
}
function varsByKey(lang: string) {
  const entries = leaves(load(lang, 'performance'))
  const map = new Map<string, Set<string>>()
  const own = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1])
  for (const [key, text] of entries) {
    const set = map.get(fold(key)) ?? new Set<string>()
    for (const name of own(text)) set.add(name)
    for (const m of text.matchAll(/\$t\(performance:([\w.]+)/g)) {
      for (const [k2, t2] of entries) if (fold(k2) === m[1]) for (const name of own(t2)) set.add(name)
    }
    map.set(fold(key), set)
  }
  return map
}
const enVars = varsByKey('en')
const arVars = varsByKey('ar')
for (const [key, vars] of enVars) {
  const a = arVars.get(key) ?? new Set<string>()
  const diff = [...new Set([...vars, ...a])].filter((v) => vars.has(v) !== a.has(v))
  if (diff.length) console.log('vars differ', key, 'en', [...vars], 'ar', [...a])
}
