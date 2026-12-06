// The logo is Al-Bab (the gate): a pointed arch framed by camera corners.
// Files in web/public:
//   logo.svg       light strokes, for dark backgrounds (sidebar, report band, PDF header)
//   logo-pine.svg  pine and brass, for light backgrounds
//   favicon.svg    simplified tile for the browser tab
//
// The names are translated: edit them in src/i18n/locales/<lang>/common.json ("brand").
import { t } from '@/i18n'

export const brand = {
  /** Product name in the current language */
  get name() {
    return t('common:brand.name')
  },
  shortName: 'HIP',
  /** The product name in the other language, shown small under the main one */
  get secondaryName() {
    return t('common:brand.secondaryName')
  },
  /** @deprecated use secondaryName */
  get arabicName() {
    return t('common:brand.secondaryName')
  },
  get tagline() {
    return t('common:brand.tagline')
  },
  get organisation() {
    return t('common:brand.organisation')
  },
  /** Logo for dark backgrounds (sidebar, report header band). Set to null to show the empty slot. */
  logoSrc: '/logo.svg' as string | null,
  /** Logo for light backgrounds */
  logoOnLightSrc: '/logo-pine.svg',
}
