// Checks the "mock" namespace: en and ar have the same keys (plural suffixes folded),
// and every mock:... key used in the owned source files exists.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..', 'src')
const load = (lang: string) => JSON.parse(readFileSync(join(root, 'i18n/locales', lang, 'mock.json'), 'utf8'))
const flatten = (obj: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? flatten(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  )
const fold = (keys: string[]) => new Set(keys.map((k) => k.replace(/_(zero|one|two|few|many|other)$/, '')))
const en = fold(flatten(load('en')))
const ar = fold(flatten(load('ar')))
const onlyEn = [...en].filter((k) => !ar.has(k))
const onlyAr = [...ar].filter((k) => !en.has(k))
console.log('keys', en.size, 'onlyEn', onlyEn, 'onlyAr', onlyAr)

const files = [
  join(root, 'mock/operations.ts'),
  ...readdirSync(join(root, 'components')).filter((f) => f.endsWith('.tsx')).map((f) => join(root, 'components', f)),
  ...readdirSync(join(root, 'components/ui')).map((f) => join(root, 'components/ui', f)),
]
const missing: string[] = []
for (const file of files) {
  const src = readFileSync(file, 'utf8')
  for (const m of src.matchAll(/['"`]mock:([\w.\-${}]+)['"`]/g)) {
    const key = m[1]
    if (key.includes('${')) continue
    if (!en.has(key)) missing.push(`${file}: ${key}`)
  }
}
console.log('missing', missing)
