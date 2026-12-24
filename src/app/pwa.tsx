import { useEffect, useState } from 'react'
import { Download, WifiOff } from 'lucide-react'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'

type InstallEvent = Event & { prompt: () => Promise<void> }
type State = { install?: InstallEvent; ready: boolean; installed: boolean }
const useApp = create<State>(() => ({
  ready: !!navigator.serviceWorker?.controller,
  installed: window.matchMedia('(display-mode: standalone)').matches,
}))

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    useApp.setState({ install: event as InstallEvent })
  })
  window.addEventListener('appinstalled', () => useApp.setState({ installed: true, install: undefined }))
  navigator.serviceWorker.addEventListener('controllerchange', () => useApp.setState({ ready: true }))
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js')
    .catch(() => useApp.setState({ ready: false }))
}

export function useOfflineReady() {
  return useApp(state => state.ready)
}

export function OfflineNotice() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  if (online) return null
  return <p role="status" className="flex items-center justify-center gap-2 bg-foreground px-4 py-2 text-xs font-bold text-card">
    <WifiOff aria-hidden="true" className="size-4" />Ngoại tuyến · Chỉ mở được nội dung đã lưu
  </p>
}

export function AppSettings() {
  const { ready, install, installed } = useApp()
  return (
    <section className="mt-6 space-y-3 border-t-2 border-border pt-5 text-sm">
      <h2 className="text-xl font-black">Học trên điện thoại</h2>
      {!installed && install && <Button className="h-11 cursor-pointer rounded-sm border-2 border-border bg-secondary font-bold shadow-hard-sm"
        onClick={() => {
          useApp.setState({ install: undefined })
          void install.prompt()
        }}><Download aria-hidden="true" />Cài Everyday English</Button>}
      {!installed && !install && import.meta.env.PROD && window.isSecureContext &&
        <p>Mở menu trình duyệt và chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”. Trên iPhone, mở menu Chia sẻ trong Safari.</p>}
      <p>{ready ? 'Đã lưu ứng dụng. Mở bài khi có mạng để học lại ngoại tuyến trên thiết bị này.'
        : !window.isSecureContext || import.meta.env.DEV ? 'Để cài ứng dụng và học ngoại tuyến trên điện thoại, hãy mở bản đã xuất bản qua HTTPS.'
          : 'Chưa sẵn sàng học ngoại tuyến. Hãy kiểm tra kết nối và dung lượng trống.'}</p>
    </section>
  )
}
