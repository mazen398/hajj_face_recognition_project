// Checks the "control" namespace: en/ar key parity, and that every key used in the feature exists.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..', 'src')
const load = (lang: string, ns: string) =>
  JSON.parse(readFileSync(join(root, 'i18n', 'locales', lang, `${ns}.json`), 'utf8')) as Record<string, unknown>

const PLURAL = /_(zero|one|two|few|many|other)$/
function flatten(node: unknown, prefix = '', out: string[] = []) {
  if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) flatten(value, prefix ? `${prefix}.${key}` : key, out)
  } else out.push(prefix)
  return out
}
const base = (keys: string[]) => new Set(keys.map((key) => key.replace(PLURAL, '')))

const en = flatten(load('en', 'control'))
const ar = flatten(load('ar', 'control'))
const enBase = base(en)
const arBase = base(ar)
let problems = 0
for (const key of enBase) if (!arBase.has(key)) (problems++, console.log('missing in ar:', key))
for (const key of arBase) if (!enBase.has(key)) (problems++, console.log('missing in en:', key))
for (const key of enBase) {
  const plural = en.some((k) => k.startsWith(`${key}_`) && PLURAL.test(k))
  if (!plural) continue
  for (const form of ['one', 'other']) if (!en.includes(`${key}_${form}`)) (problems++, console.log('en plural form missing:', key, form))
  for (const form of ['zero', 'one', 'two', 'few', 'many', 'other'])
    if (!ar.includes(`${key}_${form}`)) (problems++, console.log('ar plural form missing:', key, form))
}

const common = base(flatten(load('en', 'common')))
const files = [
  join(root, 'pages', 'ControlCenterPage.tsx'),
  ...readdirSync(join(root, 'features', 'control')).map((name) => join(root, 'features', 'control', name)),
]
const used = new Set<string>()
for (const file of files) {
  const source = readFileSync(file, 'utf8')
  for (const match of source.matchAll(/(?:\bt|translate)\(\s*['"`]([^'"`]+)['"`]|i18nKey="([^"]+)"/g)) {
    const key = match[1] ?? match[2]
    if (key.includes('${')) {
      // dynamic key: check that the static prefix exists
      const prefix = key.slice(0, key.indexOf('${')).replace(/^control:/, '')
      if (![...enBase].some((k) => k.startsWith(prefix))) (problems++, console.log('no keys under dynamic prefix:', key, file))
      continue
    }
    if (key.startsWith('common:')) {
      if (!common.has(key.slice(7))) (problems++, console.log('unknown common key:', key, file))
      continue
    }
    const local = key.replace(/^control:/, '')
    used.add(local)
    if (!enBase.has(local)) (problems++, console.log('unknown key:', key, file))
  }
}
const dynamicPrefixes = ['status.', 'sites.', 'alerts.severity.', 'alerts.kind.', 'alerts.state.']
for (const key of enBase)
  if (!used.has(key) && !dynamicPrefixes.some((prefix) => key.startsWith(prefix))) console.log('unused key:', key)
console.log(`leaf keys: en ${en.length}, ar ${ar.length}; base keys ${enBase.size}; problems ${problems}`)
process.exit(problems ? 1 : 0)
