import { useEffect, useState } from 'react'

// Banner "Instalar AGROPOLY".
// - Android/Chrome: captura `beforeinstallprompt` y ofrece el botón nativo.
// - iOS/Safari: no existe ese evento, así que se muestran las instrucciones.
// - Si el usuario lo descarta, no vuelve a aparecer por 30 días.
// - No aparece durante una partida (/game, /room) ni si la app ya está instalada.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'agropoly:install-dismissed-at'
const DISMISS_DAYS = 30
const SHOW_DELAY_MS = 15_000

function recentlyDismissed(): boolean {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY) ?? 0)
    return t > 0 && Date.now() - t < DISMISS_DAYS * 24 * 60 * 60 * 1000
  } catch { return false }
}

function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua)
  const webkitOnly = /WebKit/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)
  return ios && webkitOnly
}

function inGame(pathname: string): boolean {
  return pathname.startsWith('/game') || pathname.startsWith('/room')
}

// `pathname` viene del router: el banner se oculta al entrar a una partida aunque
// ya estuviera visible, y vuelve a mostrarse al regresar a otras pantallas.
export function InstallPromptBanner({ pathname }: { pathname: string }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [ready, setReady] = useState(false)
  const [visible, setVisible] = useState(false)
  const ios = isIosSafari()

  useEffect(() => {
    if (isStandalone() || recentlyDismissed()) return

    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => { setVisible(false); setDeferred(null) }

    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    const timer = window.setTimeout(() => setReady(true), SHOW_DELAY_MS)

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      window.clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (ready && (deferred || ios)) setVisible(true)
  }, [ready, deferred, ios])

  if (!visible || inGame(pathname)) return null

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* ignore */ }
    setVisible(false)
  }

  const install = async () => {
    if (!deferred) return
    await deferred.prompt()
    const { outcome } = await deferred.userChoice
    setDeferred(null)
    if (outcome === 'accepted') setVisible(false)
    else dismiss()
  }

  return (
    <div
      role="dialog"
      aria-label="Instalar AGROPOLY"
      className="fixed inset-x-3 bottom-3 z-[1000] mx-auto max-w-md rounded-2xl border border-yellow-500/40 bg-[#0D2B14]/95 p-4 text-white shadow-2xl backdrop-blur"
    >
      <div className="flex items-start gap-3">
        <img src="/pwa-192.png" alt="" width={44} height={44} className="rounded-xl" />
        <div className="flex-1 text-sm">
          <p className="font-bold text-yellow-400">Instalá AGROPOLY en tu teléfono</p>
          {ios ? (
            <p className="mt-1 text-white/80">
              Tocá <span aria-label="Compartir">Compartir</span> y luego
              «Agregar a pantalla de inicio».
            </p>
          ) : (
            <p className="mt-1 text-white/80">Jugá a pantalla completa y sin conexión.</p>
          )}
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          onClick={dismiss}
          className="min-h-[44px] rounded-lg px-4 text-sm text-white/70 hover:text-white"
        >
          Ahora no
        </button>
        {!ios && (
          <button
            onClick={install}
            className="min-h-[44px] rounded-lg bg-yellow-400 px-5 text-sm font-bold text-[#0D2B14]"
          >
            Instalar
          </button>
        )}
      </div>
    </div>
  )
}
