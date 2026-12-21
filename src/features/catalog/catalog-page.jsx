import { CatalogSearch } from './catalog-search'
import { SiteHeader } from '@/app/site-header'

export default function CatalogPage() {
  return <>
    <a href="#catalog-query" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10 focus:rounded-sm focus:bg-card focus:p-2">Đến ô tra cứu</a>
    <SiteHeader current="catalog" />
    <CatalogSearch />
  </>
}
