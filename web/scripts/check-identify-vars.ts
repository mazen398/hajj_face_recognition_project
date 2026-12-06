// Compares interpolation variables between en and ar for every key of the "identify" namespace.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

type Json = { [key: string]: string | Json }
const root = join(import.meta.dir, '..', 'src/i18n/locales')
const load = (lang: string) => JSON.parse(readFileSync(join(root, lang, 'identify.json'), 'utf8')) as Json
const flat = (obj: Json, prefix = ''): [string, string][] =>
  Object.entries(obj).flatMap(([k, v]) => (typeof v === 'string' ? [[prefix + k, v] as [string, string]] : flat(v, `${prefix}${k}.`)))
const vars = (s: string) => [...new Set([...s.matchAll(/\{\{(\w+)\}\}|\$t\(([^)]+)\)/g)].map((m) => m[1] ?? m[2]))].sort()

const en = new Map(flat(load('en')))
const plural = /_(zero|one|two|few|many|other)$/
let problems = 0
for (const [key, value] of flat(load('ar'))) {
  const base = key.replace(plural, '')
  const enValue = en.get(key) ?? en.get(`${base}_other`)
  if (enValue === undefined) continue
  const a = vars(value)
  const e = vars(enValue)
  // Arabic singular / dual forms may spell the number out instead of using {{formatted}} / {{count}}
  const extra = a.filter((v) => !e.includes(v))
  const missing = e.filter((v) => !a.includes(v) && !(plural.test(key) && ['formatted', 'count'].includes(v)))
  if (extra.length || missing.length) {
    problems++
    console.log(key, { extra, missing })
  }
}
console.log('variable mismatches', problems)
