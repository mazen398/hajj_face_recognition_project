// Internationalisation: English (ltr) and Arabic (rtl).
//
// Translations live in src/i18n/locales/<lang>/<namespace>.json, one namespace
// per feature (common, identify, gallery, performance, control, reports,
// assistant, mock). Every JSON file in that tree is picked up automatically.
//
// The whole app is re-mounted when the language changes (see main.tsx), so
// plain `t()` calls outside React (formatters, mock data, intent engines) are
// always rendered in the current language as well.
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export type Language = 'en' | 'ar'
export const LANGUAGES: { code: Language; label: string; dir: 'ltr' | 'rtl' }[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
]

const STORAGE_KEY = 'hip.language'

const files = import.meta.glob('./locales/*/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Record<string, unknown>
>
const resources: Record<string, Record<string, Record<string, unknown>>> = {}
for (const [path, content] of Object.entries(files)) {
  const [, language, namespace] = path.match(/\.\/locales\/([^/]+)\/([^/]+)\.json$/) ?? []
  if (!language || !namespace) continue
  resources[language] ??= {}
  resources[language][namespace] = content
}

function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'ar'
}

/** `?lang=ar` wins for this page load only (not stored); otherwise the stored choice; otherwise English. */
function initialLanguage(): Language {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang')
    if (isLanguage(fromUrl)) return fromUrl
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isLanguage(stored)) return stored
  } catch {
    // fall through
  }
  return 'en'
}

export function directionOf(language: string): 'ltr' | 'rtl' {
  return language === 'ar' ? 'rtl' : 'ltr'
}

/** Product name straight from the bundled resources, so it is available before init finishes */
function brandName(language: string): string | undefined {
  const brand = (resources[language]?.common ?? resources.en?.common)?.brand
  const name = brand && typeof brand === 'object' ? (brand as Record<string, unknown>).name : undefined
  return typeof name === 'string' ? name : undefined
}

function applyToDocument(language: string) {
  document.documentElement.lang = language
  document.documentElement.dir = directionOf(language)
  const title = brandName(language)
  if (title) document.title = title
}

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage(),
  fallbackLng: 'en',
  defaultNS: 'common',
  ns: Object.keys(resources.en ?? { common: {} }),
  interpolation: { escapeValue: false },
  returnNull: false,
})

applyToDocument(i18n.language)
i18n.on('languageChanged', applyToDocument)

/** Switch language and remember the choice. */
export function setLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language)
  } catch {
    // storage is a convenience only
  }
  void i18n.changeLanguage(language)
}

export const currentLanguage = () => (isLanguage(i18n.language) ? i18n.language : 'en') as Language
export const isRtl = () => directionOf(i18n.language) === 'rtl'

/**
 * Locale for Intl formatting. Arabic keeps Western digits (0-9), which is the
 * convention for Saudi government interfaces and keeps figures comparable.
 */
export const numberLocale = () => (i18n.language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US')
export const dateLocale = () => (i18n.language === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB')

/** Translate outside React. Inside components prefer `useTranslation('<namespace>')`. */
export const t = i18n.t.bind(i18n)

export default i18n
