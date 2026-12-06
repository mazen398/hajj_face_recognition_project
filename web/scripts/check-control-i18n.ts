import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..', 'src')
const load = (lang: string, ns: string) => JSON.parse(readFileSync(join(root, 'i18n/locales', lang, `${ns}.json`), 'utf8'))

function flatten(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  )
}

const PLURAL = /_(zero|one|two|few|many|other)$/
const base = (keys: string[]) => new Set(keys.map((k) => k.replace(PLURAL, '')))

const en = flatten(load('en', 'control'))
const ar = flatten(load('ar', 'control'))
const enBase = base(en)
const arBase = base(ar)
const enSet = new Set(en)
const arSet = new Set(ar)
console.log('en keys', en.length, 'ar keys', ar.length)
console.log('in en not ar:', en.filter((k) => !arSet.has(k)))
console.log('in ar not en:', ar.filter((k) => !enSet.has(k)))
console.log('bases en-not-ar:', [...enBase].filter((k) => !arBase.has(k)), 'ar-not-en:', [...arBase].filter((k) => !enBase.has(k)))

const common = new Set([...base(flatten(load('en', 'common')))])
const files = [join(root, 'pages/ControlCenterPage.tsx'), ...readdirSync(join(root, 'features/control')).map((f) => join(root, 'features/control', f))]
const missing: string[] = []
for (const file of files) {
  const src = readFileSync(file, 'utf8')
  for (const m of src.matchAll(/(?:\bt|translate)\(\s*[`'"]([^`'"$]+)[`'"]/g)) {
    let key = m[1]
    let set = enBase
    if (key.startsWith('common:')) { key = key.slice(7); set = common }
    else if (key.startsWith('control:')) key = key.slice(8)
    if (!set.has(key)) missing.push(`${file}: ${m[1]}`)
  }
  for (const m of src.matchAll(/i18nKey="([^"]+)"/g)) if (!enBase.has(m[1])) missing.push(`${file}: ${m[1]}`)
}
console.log('missing used keys:', missing)
