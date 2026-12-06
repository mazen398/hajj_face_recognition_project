import { BarChart3, FileText, Images, MessagesSquare, RadioTower, ScanFace, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation } from 'react-router-dom'
import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { useDatasets } from '@/hooks/use-platform'
import { directionOf } from '@/i18n'
import { brand } from '@/lib/brand'
import { datasetLabel } from '@/lib/format'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  /** Key under "nav" in the common namespace */
  labelKey: string
  icon: LucideIcon
}

const recognition: NavItem[] = [
  { to: '/', labelKey: 'nav.identify', icon: ScanFace },
  { to: '/gallery', labelKey: 'nav.gallery', icon: Images },
  { to: '/performance', labelKey: 'nav.performance', icon: BarChart3 },
]

const operations: NavItem[] = [
  { to: '/control', labelKey: 'nav.control', icon: RadioTower },
  { to: '/reports', labelKey: 'nav.reports', icon: FileText },
  { to: '/assistant', labelKey: 'nav.assistant', icon: MessagesSquare },
]

const groupLabel = 'font-mono text-[0.625rem] uppercase tracking-[0.16em] text-sidebar-foreground/50 rtl:text-[0.6875rem]'

function NavGroup({ label, items }: { label: string; items: NavItem[] }) {
  const { pathname } = useLocation()
  const { t } = useTranslation()
  return (
    <SidebarGroup>
      <SidebarGroupLabel className={groupLabel}>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => {
            const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
            const label = t(item.labelKey)
            return (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton asChild isActive={active} tooltip={label}>
                  <NavLink to={item.to}>
                    <item.icon className={cn(active && 'text-sidebar-primary')} />
                    <span>{label}</span>
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

/** Reserved slot for the logo. Swap in the real file through `brand.logoSrc`. */
function LogoSlot() {
  const { t } = useTranslation()
  if (brand.logoSrc) {
    return <img src={brand.logoSrc} alt={brand.name} className="size-9 shrink-0 object-contain" />
  }
  return (
    <div
      aria-label={t('brand.logoPlaceholder')}
      className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-dashed border-sidebar-foreground/35 font-mono text-[0.5625rem] uppercase tracking-wider text-sidebar-foreground/55"
    >
      {t('brand.logoPlaceholder')}
    </div>
  )
}

function EngineStatus() {
  const { t } = useTranslation()
  const { data, isError } = useDatasets()
  return (
    <div className="space-y-2 rounded-md border border-sidebar-border bg-sidebar-accent/40 p-3 group-data-[collapsible=icon]:hidden">
      <p className={groupLabel}>{t('engine.title')}</p>
      {isError || !data ? (
        <p className="text-xs text-sidebar-foreground/70">{isError ? t('engine.unreachable') : t('engine.connecting')}</p>
      ) : (
        <ul className="space-y-1.5">
          {data.map((dataset) => (
            <li key={dataset.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-sidebar-foreground/85">{datasetLabel(dataset.id)}</span>
              <span className="flex shrink-0 items-center gap-1.5 font-mono text-[0.6875rem] text-sidebar-foreground/60">
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    dataset.status === 'ready' && 'bg-emerald-400',
                    dataset.status === 'error' && 'bg-red-400',
                    dataset.status !== 'ready' && dataset.status !== 'error' && 'animate-pulse bg-sidebar-primary',
                  )}
                />
                {dataset.status === 'ready'
                  ? t('engine.ready')
                  : dataset.status === 'error'
                    ? t('engine.error')
                    : `${Math.round(dataset.progress * 100)}%`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AppSidebar() {
  const { i18n } = useTranslation()
  const rtl = directionOf(i18n.language) === 'rtl'
  return (
    // In Arabic the sidebar sits on the right, where a right-to-left page starts
    <Sidebar collapsible="icon" side={rtl ? 'right' : 'left'}>
      <SidebarHeader className="px-3 pt-4 pb-2">
        <div className="flex items-center gap-3">
          <LogoSlot />
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate font-display text-[0.9375rem] leading-tight font-medium text-sidebar-foreground">
              {brand.name}
            </p>
            {/* The name in the other language, in that language's own direction */}
            <p
              dir={rtl ? 'ltr' : 'rtl'}
              lang={rtl ? 'en' : 'ar'}
              className={cn('truncate text-xs text-sidebar-foreground/60', rtl ? 'text-right' : 'font-arabic text-left')}
            >
              {brand.secondaryName}
            </p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <NavGroup label={i18n.t('nav.recognition')} items={recognition} />
        <NavGroup label={i18n.t('nav.operations')} items={operations} />
      </SidebarContent>
      <SidebarFooter className="gap-2 p-3">
        <LanguageSwitcher />
        <EngineStatus />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
