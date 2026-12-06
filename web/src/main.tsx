import '@fontsource-variable/ibm-plex-sans'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import './index.css'
import './rtl.css'
import '@/i18n'

import { DirectionProvider } from '@radix-ui/react-direction'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { useTranslation } from 'react-i18next'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { directionOf } from '@/i18n'
import { PlatformProvider } from '@/lib/platform-context'
import App from './App'

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } },
})

/**
 * The interface is keyed on the language, so switching language re-mounts it:
 * every label, formatter and piece of simulated data is rendered again in the
 * new language and direction. Server data stays cached in react-query.
 */
function Root() {
  const { i18n, t } = useTranslation()
  const dir = directionOf(i18n.language)
  return (
    <DirectionProvider dir={dir}>
      <TooltipProvider delayDuration={200}>
        <BrowserRouter>
          <App key={i18n.language} />
        </BrowserRouter>
        <Toaster position={dir === 'rtl' ? 'bottom-left' : 'bottom-right'} dir={dir} containerAriaLabel={t('common:notifications')} />
      </TooltipProvider>
    </DirectionProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <PlatformProvider>
        <Root />
      </PlatformProvider>
    </QueryClientProvider>
  </StrictMode>,
)
