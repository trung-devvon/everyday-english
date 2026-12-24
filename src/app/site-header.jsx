import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BookOpen, Check, GraduationCap, Menu, MessagesSquare, PencilLine, Search, X } from 'lucide-react'
import { Dialog, DropdownMenu } from 'radix-ui'
import { useNotebookSync } from '@/features/notebook/bookmark'
import { Link } from 'react-router-dom'

const StudyMenu = lazy(() => import('@/features/notebook/study-menu'))

const pages = [
  { id: 'home', path: '/', label: 'Bài học', icon: BookOpen },
  { id: 'writing', path: '/luyen-viet/', label: 'Luyện viết', icon: PencilLine },
  { id: 'dialogues', path: '/hoi-thoai/', label: 'Hội thoại', icon: MessagesSquare },
  { id: 'catalog', path: '/tra-cuu/', label: 'Tra cứu', icon: Search },
]

const toolClass = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-sm border-2 border-transparent px-3 text-sm font-bold outline-none aria-[current=page]:border-border aria-[current=page]:bg-primary data-[highlighted]:border-border data-[highlighted]:bg-secondary'

export function SiteHeader({ current }) {
  useNotebookSync()
  const [toolsOpen, setToolsOpen] = useState(false)
  const [studyOpen, setStudyOpen] = useState(false)
  const tools = useRef(null)

  useEffect(() => {
    if (!toolsOpen) return
    const tablet = window.matchMedia('(min-width: 40rem)')
    const close = () => setToolsOpen(false)
    tablet.addEventListener('change', close)
    return () => tablet.removeEventListener('change', close)
  }, [toolsOpen])

  return (
    <header id="page-top" className="border-b-2 border-border bg-card">
      <div className="mx-auto flex min-h-13 max-w-6xl items-center justify-between gap-1 px-4 sm:min-h-16 sm:px-8">
        <Link to="/" aria-label="Everyday English, trang chủ" className="inline-flex cursor-pointer items-center gap-2.5 text-base font-bold tracking-tight">
          <span className="grid size-8 shrink-0 place-items-center rounded-sm border-2 border-border bg-primary shadow-hard-sm sm:size-9"><BookOpen className="size-5" aria-hidden="true" /></span>
          <span className="sm:hidden min-[840px]:inline">Everyday English</span>
        </Link>
        <nav aria-label="Điều hướng chính" className="flex items-center gap-2">
          {pages.map(({ id, path, label, icon: Icon }) => (
            <Link key={id} to={path} aria-current={current === id ? 'page' : undefined}
              className="hidden h-10 cursor-pointer items-center gap-1.5 rounded-sm border-2 border-transparent px-3 text-sm font-bold whitespace-nowrap hover:bg-accent aria-[current=page]:border-border aria-[current=page]:bg-primary aria-[current=page]:shadow-hard-sm sm:inline-flex">
              {id !== 'home' && <Icon className="size-4" aria-hidden="true" />}{label}
            </Link>
          ))}
          <DropdownMenu.Root open={toolsOpen} onOpenChange={setToolsOpen}>
            <DropdownMenu.Trigger ref={tools} aria-label="Công cụ học tập" title="Công cụ học tập"
              className="grid size-10 cursor-pointer place-items-center rounded-sm border-2 border-border bg-secondary shadow-hard-sm hover:bg-primary data-[state=open]:translate-x-0.5 data-[state=open]:translate-y-0.5 data-[state=open]:bg-primary data-[state=open]:shadow-none sm:hidden">
              <GraduationCap className="size-6" aria-hidden="true" />
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={10} aria-label="Công cụ học tập"
                onCloseAutoFocus={event => { if (studyOpen) event.preventDefault() }}
                className="z-50 grid max-h-[var(--radix-dropdown-menu-content-available-height)] w-60 max-w-[calc(100vw-2rem)] gap-1 overflow-y-auto rounded-sm border-2 border-border bg-card p-1.5 shadow-hard">
                {pages.map(({ id, path, label, icon: Icon }) => (
                  <DropdownMenu.Item key={id} asChild>
                    <Link to={path} aria-current={current === id ? 'page' : undefined} className={toolClass}>
                      <Icon className="size-5" aria-hidden="true" />{label}
                      {current === id && <Check className="ml-auto size-4" aria-hidden="true" />}
                    </Link>
                  </DropdownMenu.Item>
                ))}
                <DropdownMenu.Separator className="mx-1 h-0.5 bg-border" />
                <DropdownMenu.Item className={toolClass} onSelect={() => setStudyOpen(true)}>
                  <Menu className="size-5" aria-hidden="true" />Góc học tập
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <Dialog.Root open={studyOpen} onOpenChange={setStudyOpen}>
            <Dialog.Trigger aria-label="Menu" className="ml-1 hidden h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-sm border-2 border-border bg-card px-3 text-sm font-bold shadow-hard-sm hover:bg-secondary sm:inline-flex">
              <Menu className="size-5" aria-hidden="true" />Menu
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]" />
              <Dialog.Content onCloseAutoFocus={event => {
                if (tools.current?.offsetWidth) {
                  event.preventDefault()
                  tools.current.focus()
                }
              }} className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-[30rem] flex-col bg-card sm:border-l-2 sm:border-border">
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
