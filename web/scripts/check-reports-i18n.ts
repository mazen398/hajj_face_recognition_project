// Checks the "reports" namespace: en and ar have the same keys (plural forms folded),
// and every key used in the reports sources exists. Run: bun scripts/check-reports-i18n.ts
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dir, '..', 'src')
const load = (lang: string, ns: string) =>
  JSON.parse(readFileSync(join(root, 'i18n', 'locales', lang, `${ns}.json`), 'utf8')) as Record<string, unknown>

function leaves(value: unknown, prefix = ''): string[] {
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key))
  }
  return [prefix]
}
const PLURAL = /_(zero|one|two|few|many|other)$/
const fold = (keys: string[]) => new Set(keys.map((key) => key.replace(PLURAL, '')))

let failed = false
const en = leaves(load('en', 'reports'))
const ar = leaves(load('ar', 'reports'))
const enSet = fold(en)
const arSet = fold(ar)
for (const key of enSet) if (!arSet.has(key)) (failed = true), console.log('missing in ar:', key)
for (const key of arSet) if (!enSet.has(key)) (failed = true), console.log('missing in en:', key)
for (const key of en.filter((key) => PLURAL.test(key))) {
  const base = key.replace(PLURAL, '')
  for (const form of ['zero', 'one', 'two', 'few', 'many', 'other']) {
    if (!ar.includes(`${base}_${form}`)) (failed = true), console.log('ar plural form missing:', `${base}_${form}`)
  }
}

const namespaces: Record<string, Set<string>> = {
  reports: new Set(en),
  common: new Set(leaves(load('en', 'common'))),
}
const has = (ns: string, key: string) => {
  const keys = namespaces[ns]
  return keys.has(key) || keys.has(`${key}_one`) || keys.has(`${key}_other`)
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []
  })
}
const sources = [...files(join(root, 'features', 'reports')), join(root, 'pages', 'ReportsPage.tsx')]
const CALL = /\b(?:t|plural)\(\s*['`]([^'`$]+)['`]/g
for (const file of sources) {
  const text = readFileSync(file, 'utf8')
  for (const match of text.matchAll(CALL)) {
    const raw = match[1]
    const [ns, key] = raw.includes(':') ? raw.split(':') : ['reports', raw]
    if (!namespaces[ns]) continue
    if (!has(ns, key)) (failed = true), console.log(`unknown key in ${file}: ${raw}`)
  }
}
console.log(failed ? 'FAILED' : `OK: ${en.length} en leaves, ${ar.length} ar leaves`)
