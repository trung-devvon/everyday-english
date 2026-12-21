import { BookOpen, PencilLine, Search } from 'lucide-react'
import { Link } from 'react-router-dom'

export function SiteHeader({ current }) {
  const linkClass = 'inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-sm border-2 border-transparent px-1.5 text-sm font-bold whitespace-nowrap hover:bg-accent aria-[current=page]:border-border aria-[current=page]:bg-primary aria-[current=page]:shadow-hard-sm sm:px-3 max-[380px]:[&>svg]:hidden'

  return (
    <header id="page-top" className="border-b-2 border-border bg-card">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
        <Link to="/" aria-label="Everyday English, trang chủ" className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-bold tracking-tight sm:text-base">
          <span className="grid size-9 shrink-0 place-items-center rounded-sm border-2 border-border bg-primary shadow-hard-sm"><BookOpen className="size-5" aria-hidden="true" /></span>
          <span className="hidden min-[560px]:inline">Everyday English</span>
        </Link>
        <nav aria-label="Điều hướng chính" className="flex items-center gap-1 sm:gap-2">
          <Link className={linkClass} to="/" aria-current={current === 'home' ? 'page' : undefined}>Bài học</Link>
          <Link className={linkClass} to="/luyen-viet/" aria-current={current === 'writing' ? 'page' : undefined}><PencilLine className="size-4" aria-hidden="true" />Luyện viết</Link>
          <Link className={linkClass} to="/tra-cuu/" aria-current={current === 'catalog' ? 'page' : undefined}><Search className="size-4" aria-hidden="true" />Tra cứu</Link>
        </nav>
      </div>
    </header>
  )
}
