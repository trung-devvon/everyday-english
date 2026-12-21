import { lazy, Suspense } from 'react'
import { BookOpen, Menu, PencilLine, Search, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useNotebookSync } from '@/features/notebook/bookmark'
import { Link } from 'react-router-dom'

const StudyMenu = lazy(() => import('@/features/notebook/study-menu'))

export function SiteHeader({ current }) {
  useNotebookSync()
  const linkClass = 'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-sm border-2 border-transparent px-1 text-sm font-bold whitespace-nowrap hover:bg-accent aria-[current=page]:border-border aria-[current=page]:bg-primary aria-[current=page]:shadow-hard-sm max-[360px]:text-xs sm:px-3 max-[430px]:[&>svg]:hidden'

  return (
    <header id="page-top" className="border-b-2 border-border bg-card">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-1 px-2 min-[380px]:px-4 sm:px-8">
        <Link to="/" aria-label="Everyday English, trang chủ" className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-bold tracking-tight sm:text-base">
          <span className="grid size-9 shrink-0 place-items-center rounded-sm border-2 border-border bg-primary shadow-hard-sm"><BookOpen className="size-5" aria-hidden="true" /></span>
          <span className="hidden min-[680px]:inline">Everyday English</span>
        </Link>
        <nav aria-label="Điều hướng chính" className="flex items-center gap-0.5 min-[380px]:gap-1 sm:gap-2">
          <Link className={linkClass} to="/" aria-current={current === 'home' ? 'page' : undefined}>Bài học</Link>
          <Link className={linkClass} to="/luyen-viet/" aria-current={current === 'writing' ? 'page' : undefined}><PencilLine className="size-4" aria-hidden="true" />Luyện viết</Link>
          <Link className={linkClass} to="/tra-cuu/" aria-current={current === 'catalog' ? 'page' : undefined}><Search className="size-4" aria-hidden="true" />Tra cứu</Link>
          <Dialog.Root>
            <Dialog.Trigger aria-label="Menu" className="ml-1 inline-flex size-9 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-sm border-2 border-border bg-card text-sm font-bold shadow-hard-sm hover:bg-secondary sm:h-10 sm:w-auto sm:px-3">
              <Menu className="size-5" aria-hidden="true" /><span className="hidden sm:inline">Menu</span>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]" />
              <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-[30rem] flex-col bg-card sm:border-l-2 sm:border-border">
                <div className="flex items-center gap-3 border-b-2 border-border bg-primary px-4 py-3 sm:px-6">
                  <BookOpen className="size-6" aria-hidden="true" />
                  <Dialog.Title className="grow text-xl font-black tracking-tight">Góc học tập</Dialog.Title>
                  <Dialog.Description className="sr-only">Sổ tay, tiến độ và tùy chỉnh giọng đọc</Dialog.Description>
                  <Dialog.Close aria-label="Đóng menu" className="grid size-9 cursor-pointer place-items-center rounded-sm border-2 border-border bg-card shadow-hard-sm hover:bg-secondary"><X className="size-5" /></Dialog.Close>
                </div>
                <Suspense fallback={<p className="p-5" role="status">Đang mở menu…</p>}><StudyMenu /></Suspense>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </nav>
      </div>
    </header>
  )
}
