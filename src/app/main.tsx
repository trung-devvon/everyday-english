import { lazy, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '../index.css'
import { OfflineNotice } from './pwa'

const LessonPage = lazy(() => import('@/features/lessons/lesson-page'))
const WritingRoute = lazy(() => import('@/features/writing/writing-route'))
const DialoguePage = lazy(() => import('@/features/dialogues/dialogue-page'))
const CatalogPage = lazy(() => import('@/features/catalog/catalog-page'))
// IndexedDB and the service worker can answer queries offline.
const queryClient = new QueryClient({ defaultOptions: { queries: { networkMode: 'always' } } })

function AppRoutes() {
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = pathname.startsWith('/tra-cuu')
      ? 'Tra cứu · Everyday English'
      : pathname.startsWith('/luyen-viet')
        ? 'Từ ý đến lời · Everyday English'
        : pathname.startsWith('/hoi-thoai')
          ? 'Hội thoại theo vai · Everyday English'
          : 'Everyday English'
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <Suspense fallback={<p role="status" className="mx-auto max-w-6xl p-6">Đang tải trang…</p>}>
      <Routes>
        <Route path="/" element={<LessonPage />} />
        <Route path="/luyen-viet/" element={<WritingRoute />} />
        <Route path="/hoi-thoai/" element={<DialoguePage />} />
        <Route path="/tra-cuu/" element={<CatalogPage />} />
        <Route path="*" element={<main className="p-6"><h1>Không tìm thấy trang</h1><Link to="/">Về bài học</Link></main>} />
      </Routes>
    </Suspense>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing React root')

createRoot(root).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <OfflineNotice />
      <AppRoutes />
    </BrowserRouter>
  </QueryClientProvider>,
)
