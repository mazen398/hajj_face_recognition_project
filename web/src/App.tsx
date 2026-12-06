import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'

// Each page is a default export in src/pages and owns a folder in src/features.
const IdentifyPage = lazy(() => import('@/pages/IdentifyPage'))
const GalleryPage = lazy(() => import('@/pages/GalleryPage'))
const PerformancePage = lazy(() => import('@/pages/PerformancePage'))
const ControlCenterPage = lazy(() => import('@/pages/ControlCenterPage'))
const ReportsPage = lazy(() => import('@/pages/ReportsPage'))
const AssistantPage = lazy(() => import('@/pages/AssistantPage'))

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<IdentifyPage />} />
        <Route path="gallery" element={<GalleryPage />} />
        <Route path="performance" element={<PerformancePage />} />
        <Route path="control" element={<ControlCenterPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
