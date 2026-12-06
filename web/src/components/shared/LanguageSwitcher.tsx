import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES, setLanguage, type Language } from '@/i18n'
import { cn } from '@/lib/utils'

/** English / Arabic switch for the sidebar. Each option is written in its own language. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { t, i18n } = useTranslation()
  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className={cn(
        'flex items-center gap-1 rounded-md border border-sidebar-border p-1 group-data-[collapsible=icon]:hidden',
        className,
      )}
    >
      <Languages aria-hidden className="mx-1.5 size-3.5 shrink-0 text-sidebar-foreground/50" />
      {LANGUAGES.map((language) => {
        const active = i18n.language === language.code
        return (
          <button
            key={language.code}
            type="button"
            lang={language.code}
            dir={language.dir}
            aria-pressed={active}
            onClick={() => setLanguage(language.code as Language)}
            className={cn(
              'flex-1 rounded-sm px-2 py-1 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
              language.code === 'ar' && 'font-arabic',
              active
                ? 'bg-sidebar-primary font-medium text-sidebar-primary-foreground'
                : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
            )}
          >
            {language.label}
          </button>
        )
      })}
    </div>
  )
}
