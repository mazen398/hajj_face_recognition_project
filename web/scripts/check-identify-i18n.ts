// Checks the "identify" namespace: same keys in en and ar, and every key used in the owned sources exists.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..', 'src')
type Json = { [key: string]: string | Json }
const load = (lang: string): Json => JSON.parse(readFileSync(join(root, 'i18n/locales', lang, 'identify.json'), 'utf8'))
const flatten = (obj: Json, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([k, v]) => (typeof v === 'string' ? [prefix + k] : flatten(v, `${prefix}${k}.`)))

const en = flatten(load('en'))
const ar = flatten(load('ar'))
const base = (keys: string[]) => new Set(keys.map((k) => k.replace(/_(zero|one|two|few|many|other)$/, '')))
const enBase = base(en)
const arBase = base(ar)
const missingAr = [...enBase].filter((k) => !arBase.has(k))
const missingEn = [...arBase].filter((k) => !enBase.has(k))
console.log('en leaf keys', en.length, 'ar leaf keys', ar.length)
console.log('missing in ar', missingAr, 'missing in en', missingEn)
const enPlural = en.filter((k) => /_(one|other)$/.test(k))
for (const k of enPlural) {
  const b = k.replace(/_(one|other)$/, '')
  for (const f of ['zero', 'one', 'two', 'few', 'many', 'other']) if (!ar.includes(`${b}_${f}`)) console.log('ar plural missing', `${b}_${f}`)
}

const files = [join(root, 'pages/IdentifyPage.tsx'), ...readdirSync(join(root, 'features/identify')).map((f) => join(root, 'features/identify', f))]
const used = new Set<string>()
for (const file of files) {
  const src = readFileSync(file, 'utf8')
  for (const m of src.matchAll(/\bt\(\s*['`]([^'`$]+)['`]/g)) used.add(m[1])
}
const commonKeys = new Set(flatten(JSON.parse(readFileSync(join(root, 'i18n/locales/en/common.json'), 'utf8'))))
const missingUsed = [...used].filter((k) => {
  if (k.startsWith('common:')) return !commonKeys.has(k.slice(7))
  const key = k.replace(/^identify:/, '')
  return !enBase.has(key) && !en.some((e) => e.startsWith(key + '.'))
})
console.log('used keys', used.size, 'missing', missingUsed)
