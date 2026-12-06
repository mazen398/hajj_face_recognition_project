// Checks every translation namespace in src/i18n/locales. Run: bun scripts/check-i18n.ts
//
//  (a) en and ar have the same keys. Plural families are folded: a base key that is
//      plural needs _one/_other in English and _zero/_one/_two/_few/_many/_other in Arabic.
//  (b) en and ar use the same interpolation variables for each key (plural families
//      are compared as a whole; Arabic forms may leave {{count}} out, e.g. "صورتان").
//  (c) every literal key used in src/**/*.{ts,tsx} exists. Keys built with template
//      literals are listed as "dynamic, check by hand".
//  (d) Arabic values identical to the English value and made only of Latin text are
//      listed as likely untranslated (acronyms, units and proper names are allowed).
//
// (a)-(c) fail the run; (d) fails too unless the value is on the allow-list below.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const SRC = join(import.meta.dir, '..', 'src')
const LOCALES = join(SRC, 'i18n', 'locales')
const EN_FORMS = ['one', 'other']
const AR_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other']
const PLURAL = /_(zero|one|two|few|many|other)$/

/**
 * Deliberate differences in interpolation variables between en and ar, by
 * "<namespace>:<base key>". Arabic sometimes needs a counted noun ("{{referencePhotos}}")
 * where English prints a bare number; the code passes both. Each entry is checked
 * against the code by hand.
 */
const VARIABLE_EXCEPTIONS: Record<string, string> = {
  'assistant:intents.dataset_size.text':
    'ar inflects two counted nouns ({{referencePhotos}}, {{heldOutPhotos}}); the code passes all four values',
  'performance:comparison.harderCounts': 'ar nests $t(performance:n.*) plurals and needs the raw counts',
  'performance:identities.takeaway': 'ar nests $t(performance:n.*) plurals and needs the raw counts',
  'performance:method.split.textWithCounts': 'ar nests $t(performance:n.*) plurals and needs the raw counts',
}

/** Latin-only Arabic values that are correct as they are (acronyms, units, proper names, ids). */
const LATIN_ALLOWED = new Set([
  'Extended Yale B',
  'Pins',
  'Eigenfaces',
  'Fisherfaces',
  'English',
  'Grad-CAM',
  'scikit-learn',
  'OpenCV',
  'k',
  'K',
])
/** Only capitals, digits, symbols and placeholders: acronyms, ids, formulas */
const LATIN_ALLOWED_PATTERN = /^[A-Z0-9\s+\-–—./%×·:,;()[\]{}#=<>≤≥|'"_²]*$/

type Json = { [key: string]: Json } | string | number | boolean | null

let failures = 0
const fail = (message: string) => {
  failures++
  console.log(`  FAIL ${message}`)
}

function leaves(value: Json, prefix = '', out = new Map<string, string>()): Map<string, string> {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) leaves(child, prefix ? `${prefix}.${key}` : key, out)
  } else {
    out.set(prefix, String(value))
  }
  return out
}

const load = (lang: string, ns: string) =>
  leaves(JSON.parse(readFileSync(join(LOCALES, lang, `${ns}.json`), 'utf8')) as Json)

const namespaces = readdirSync(join(LOCALES, 'en'))
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.replace(/\.json$/, ''))
  .sort()
const arNamespaces = readdirSync(join(LOCALES, 'ar')).filter((name) => name.endsWith('.json'))
for (const name of arNamespaces) {
  if (!namespaces.includes(name.replace(/\.json$/, ''))) fail(`ar/${name} has no English file`)
}

const en: Record<string, Map<string, string>> = {}
const ar: Record<string, Map<string, string>> = {}
for (const ns of namespaces) {
  en[ns] = load('en', ns)
  try {
    ar[ns] = load('ar', ns)
  } catch {
    fail(`${ns}: ar/${ns}.json is missing or invalid`)
    ar[ns] = new Map()
  }
}

/** base key -> forms present ('' for a plain key) */
function families(keys: Map<string, string>) {
  const out = new Map<string, Set<string>>()
  for (const key of keys.keys()) {
    const match = key.match(PLURAL)
    const base = match ? key.slice(0, -match[0].length) : key
    if (!out.has(base)) out.set(base, new Set())
    out.get(base)!.add(match ? match[1] : '')
  }
  return out
}

/**
 * {{var}} and {{var, format}}, plus the variables of a nested $t(key) that takes no
 * options of its own (it then reads the parent's values, e.g. Arabic counting nouns
 * through $t(performance:n.photos) with the parent's {{n}}).
 */
function variables(text: string, lang?: 'en' | 'ar', ns?: string, depth = 0): Set<string> {
  const out = new Set<string>()
  for (const match of text.matchAll(/\{\{\s*([\w.]+)\s*(?:,[^}]*)?\}\}/g)) out.add(match[1])
  if (lang && ns && depth < 4) {
    for (const match of text.matchAll(/\$t\(\s*(?:([\w-]+):)?([\w.-]+)\s*\)/g)) {
      const targetNs = match[1] ?? ns
      const map = (lang === 'en' ? en : ar)[targetNs]
      if (!map) continue
      for (const [key, value] of map) {
        if (key === match[2] || key.replace(PLURAL, '') === match[2]) {
          for (const name of variables(value, lang, targetNs, depth + 1)) if (name !== 'count') out.add(name)
        }
      }
    }
  }
  return out
}

/**
 * Keys that are plural in English but deliberately plain in Arabic, because the
 * Arabic sentence avoids a counted noun ("الإجابات الخاطئة، وعددها {{n}}").
 */
const PLURAL_EXCEPTIONS = new Set(['performance:confusions.takeaway.spread'])
/** <0>…</0> / <strong>…</strong> tags used by <Trans> */
function tags(text: string): string {
  return [...text.matchAll(/<\/?([\w]+)\s*\/?>/g)]
    .map((match) => match[1])
    .sort()
    .join(',')
}

// (a) + (b) + (d)
console.log('Key parity, plural families and variables')
const latinSuspects: string[] = []
for (const ns of namespaces) {
  const enFamilies = families(en[ns])
  const arFamilies = families(ar[ns])
  const before = failures
  for (const [base, forms] of enFamilies) {
    const arForms = arFamilies.get(base)
    if (!arForms) {
      fail(`${ns}: "${base}" is missing in ar`)
      continue
    }
    const enPlural = !forms.has('')
    const arPlural = !arForms.has('')
    if (enPlural) {
      for (const form of EN_FORMS) if (!forms.has(form)) fail(`${ns}: en "${base}_${form}" is missing`)
    } else if (forms.size > 1) {
      fail(`${ns}: en "${base}" is both a plain key and a plural family`)
    }
    if (arPlural) {
      for (const form of AR_FORMS) if (!arForms.has(form)) fail(`${ns}: ar "${base}_${form}" is missing`)
    } else if (arForms.size > 1) {
      fail(`${ns}: ar "${base}" is both a plain key and a plural family`)
    }
    if (enPlural !== arPlural) {
      // Arabic may count through a nested $t(...) plural instead; that is allowed when
      // the plain Arabic value nests one.
      const arValue = ar[ns].get(base) ?? ''
      if (!(enPlural && /\$t\(/.test(arValue)) && !PLURAL_EXCEPTIONS.has(`${ns}:${base}`)) {
        fail(`${ns}: "${base}" is ${enPlural ? 'plural' : 'plain'} in en but ${arPlural ? 'plural' : 'plain'} in ar`)
      }
    }

    // (b) variables, family-wide
    const keysOf = (map: Map<string, string>, formSet: Set<string>) =>
      [...formSet].map((form) => (form ? `${base}_${form}` : base)).map((key) => map.get(key) ?? '')
    const enValues = keysOf(en[ns], forms)
    const arValues = keysOf(ar[ns], arForms)
    const enVars = new Set(enValues.flatMap((value) => [...variables(value, 'en', ns)]))
    const arVars = new Set(arValues.flatMap((value) => [...variables(value, 'ar', ns)]))
    if (enPlural || arPlural) {
      enVars.delete('count')
      arVars.delete('count')
    }
    const onlyEn = [...enVars].filter((name) => !arVars.has(name))
    const onlyAr = [...arVars].filter((name) => !enVars.has(name))
    if ((onlyEn.length || onlyAr.length) && !VARIABLE_EXCEPTIONS[`${ns}:${base}`]) {
      fail(
        `${ns}: "${base}" variables differ (${onlyEn.length ? `only en: ${onlyEn.join(', ')}` : ''}${onlyEn.length && onlyAr.length ? '; ' : ''}${onlyAr.length ? `only ar: ${onlyAr.join(', ')}` : ''})`,
      )
    }
    const enTags = new Set(enValues.map(tags))
    const arTags = new Set(arValues.map(tags))
    if (enTags.size === 1 && arTags.size === 1 && [...enTags][0] !== [...arTags][0]) {
      fail(`${ns}: "${base}" <Trans> tags differ (en ${[...enTags][0] || '-'} / ar ${[...arTags][0] || '-'})`)
    }

    // (d) identical Latin-only values
    for (const form of forms) {
      const key = form ? `${base}_${form}` : base
      const enValue = en[ns].get(key)
      const arValue = ar[ns].get(key)
      if (enValue === undefined || arValue === undefined || enValue !== arValue) continue
      const stripped = arValue.replace(/\{\{[^}]*\}\}/g, '').replace(/\$t\([^)]*\)/g, '').trim()
      if (!/[A-Za-z]/.test(stripped) || /[؀-ۿ]/.test(stripped)) continue
      if (LATIN_ALLOWED.has(stripped) || LATIN_ALLOWED_PATTERN.test(stripped)) continue
      latinSuspects.push(`${ns}:${key} = "${arValue}"`)
    }
  }
  for (const base of arFamilies.keys()) if (!enFamilies.has(base)) fail(`${ns}: "${base}" is missing in en`)
  const enCount = en[ns].size
  const arCount = ar[ns].size
  console.log(
    `  ${failures === before ? 'ok  ' : 'FAIL'} ${ns.padEnd(12)} ${String(enFamilies.size).padStart(4)} keys  (${enCount} en / ${arCount} ar leaves)`,
  )
}

console.log('\nLikely untranslated Arabic values (identical to English, Latin only)')
if (latinSuspects.length) for (const line of latinSuspects) fail(line)
else console.log('  none')

// (c) keys used in code
console.log('\nKeys used in src')
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === 'locales' ? [] : sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts') ? [path] : []
  })
}

function exists(ns: string, key: string) {
  const map = en[ns]
  if (!map) return false
  if (map.has(key)) return true
  return EN_FORMS.some((form) => map.has(`${key}_${form}`))
}

/** Namespace guessed from the folder: features/<ns>/… or pages/<Name>Page.tsx */
function folderNamespace(file: string): string | undefined {
  const parts = relative(SRC, file).split(sep)
  if (parts[0] === 'features' && namespaces.includes(parts[1])) return parts[1]
  if (parts[0] === 'mock') return 'mock'
  return undefined
}

const TRANSLATORS = String.raw`(?:\bt|\btp|\btranslate|\bplural|\btr|i18n\.t|\$t)`
const LITERAL_CALL = new RegExp(String.raw`${TRANSLATORS}\(\s*(['"])([^'"\n]+?)\1\s*(?=[,)])`, 'g')
const TEMPLATE_CALL = new RegExp(String.raw`${TRANSLATORS}\(\s*\x60([^\x60]*)\x60`, 'g')
const TRANS_KEY = /i18nKey=(?:\{\s*)?(['"])([^'"]+)\1/g
const USE_NS = /useTranslation\(\s*(?:\[\s*)?(['"])([\w-]+)\1/g

let checked = 0
const dynamic: string[] = []
for (const file of sourceFiles(SRC)) {
  const text = readFileSync(file, 'utf8')
  const hookNamespaces = [...text.matchAll(USE_NS)].map((match) => match[2])
  const candidates = [...new Set([...hookNamespaces, folderNamespace(file), 'common'].filter(Boolean))] as string[]
  const rel = relative(SRC, file).replaceAll(sep, '/')
  const lineOf = (index: number) => text.slice(0, index).split('\n').length

  const checkKey = (raw: string, index: number) => {
    if (raw.includes('<namespace>') || raw.includes('<your namespace>')) return
    // looks like a key: identifiers with dots, optional ns: prefix
    if (!/^(?:[\w-]+:)?[\w-]+(?:\.[\w-]+)*$/.test(raw)) return
    checked++
    const colon = raw.indexOf(':')
    if (colon > 0) {
      const ns = raw.slice(0, colon)
      const key = raw.slice(colon + 1)
      if (!namespaces.includes(ns)) return fail(`${rel}:${lineOf(index)} unknown namespace in "${raw}"`)
      if (!exists(ns, key)) fail(`${rel}:${lineOf(index)} missing key "${raw}"`)
      return
    }
    if (!candidates.some((ns) => exists(ns, raw))) {
      fail(`${rel}:${lineOf(index)} missing key "${raw}" (looked in ${candidates.join(', ')})`)
    }
  }

  for (const match of text.matchAll(LITERAL_CALL)) checkKey(match[2], match.index ?? 0)
  for (const match of text.matchAll(TRANS_KEY)) checkKey(match[2], match.index ?? 0)
  for (const match of text.matchAll(TEMPLATE_CALL)) {
    if (match[1].includes('${')) dynamic.push(`${rel}:${lineOf(match.index ?? 0)} \`${match[1]}\``)
    else checkKey(match[1], match.index ?? 0)
  }
}

// keys nested inside translations: $t(ns:key, …)
for (const ns of namespaces) {
  for (const lang of ['en', 'ar'] as const) {
    const map = lang === 'en' ? en[ns] : ar[ns]
    for (const [key, value] of map) {
      for (const match of value.matchAll(/\$t\(\s*([\w-]+:)?([\w.-]+)/g)) {
        checked++
        const targetNs = match[1] ? match[1].slice(0, -1) : ns
        const target = lang === 'en' ? en[targetNs] : ar[targetNs]
        const ok = target && (target.has(match[2]) || AR_FORMS.some((form) => target.has(`${match[2]}_${form}`)))
        if (!ok) fail(`${lang}/${ns}.json "${key}" nests a missing key "${match[0].slice(3)}"`)
      }
    }
  }
}
console.log(`  ${checked} literal keys checked`)
console.log(`\nDynamic keys (built with template literals), check by hand: ${dynamic.length}`)
for (const line of dynamic) console.log(`  ${line}`)

console.log(failures ? `\nFAILED: ${failures} problem(s)` : '\nOK')
process.exit(failures ? 1 : 0)
