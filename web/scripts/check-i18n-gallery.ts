// Checks the "gallery" namespace: en and ar have the same keys (plural forms
// folded together) and every key used in the gallery source exists.
// Run from web/: bun scripts/check-i18n-gallery.ts
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

type Tree = { [key: string]: Tree | string }
const root = join(import.meta.dir, '..', 'src')
const load = (language: string, namespace: string) =>
  JSON.parse(readFileSync(join(root, 'i18n', 'locales', language, `${namespace}.json`), 'utf8')) as Tree

const PLURAL = /_(zero|one|two|few|many|other)$/
function leaves(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [prefix + key] : leaves(value, `${prefix}${key}.`),
  )
}
const fold = (keys: string[]) => new Set(keys.map((key) => key.replace(PLURAL, '')))

const en = leaves(load('en', 'gallery'))
const ar = leaves(load('ar', 'gallery'))
const enKeys = fold(en)
const arKeys = fold(ar)
let problems = 0
const report = (message: string) => {
  problems += 1
  console.log(message)
}
for (const key of enKeys) if (!arKeys.has(key)) report(`missing in ar: ${key}`)
for (const key of arKeys) if (!enKeys.has(key)) report(`missing in en: ${key}`)

// Plural completeness
for (const base of new Set(en.filter((key) => PLURAL.test(key)).map((key) => key.replace(PLURAL, '')))) {
  for (const form of ['one', 'other']) if (!en.includes(`${base}_${form}`)) report(`en lacks ${base}_${form}`)
  for (const form of ['zero', 'one', 'two', 'few', 'many', 'other'])
    if (!ar.includes(`${base}_${form}`)) report(`ar lacks ${base}_${form}`)
}

// Keys used in the source
const common = fold(leaves(load('en', 'common')))
const files = [
  join(root, 'pages', 'GalleryPage.tsx'),
  ...readdirSync(join(root, 'features', 'gallery')).map((name) => join(root, 'features', 'gallery', name)),
]
const used = new Set<string>()
for (const file of files) {
  const source = readFileSync(file, 'utf8')
  for (const match of source.matchAll(/\bt\(\s*[`']([^`'$]+)[`']/g)) used.add(match[1])
  for (const match of source.matchAll(/i18nKey="([^"]+)"/g)) used.add(match[1])
}
for (const key of used) {
  const [namespace, path] = key.includes(':') ? key.split(':') : ['gallery', key]
  const known = namespace === 'common' ? common : enKeys
  if (!known.has(path)) report(`used but not defined: ${key}`)
}
const usedGallery = new Set([...used].filter((key) => !key.startsWith('common:')).map((key) => key.replace(/^gallery:/, '')))
for (const key of enKeys) {
  if (!usedGallery.has(key) && !key.startsWith('build.status.')) report(`defined but not used: ${key}`)
}

console.log(`gallery: ${en.length} en leaf keys, ${ar.length} ar leaf keys, ${enKeys.size} distinct messages, ${problems} problems`)
process.exit(problems ? 1 : 0)
