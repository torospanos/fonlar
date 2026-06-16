"use client"

import { useEffect, useState } from "react"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
      setVisible(true)
    }

    window.addEventListener("beforeinstallprompt", handler)
    return () => window.removeEventListener("beforeinstallprompt", handler)
  }, [])

  const install = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    setVisible(false)
    setDeferredPrompt(null)
  }

  if (!visible) return null

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 rounded-3xl border border-gray-700 bg-slate-950/95 p-4 shadow-2xl shadow-black/30 backdrop-blur-md text-sm text-white md:max-w-xl md:left-auto md:right-8">
      <div className="flex flex-col gap-3">
        <div>
          <p className="font-semibold text-white">FonAnaliz uygulamasını yükleyin</p>
          <p className="text-gray-300 text-xs mt-1">Ana ekrana ekleyerek hızlı erişim ve daha iyi mobil deneyim sağlayın.</p>
        </div>
        <div className="flex flex-wrap gap-2 justify-end">
          <button
            onClick={() => setVisible(false)}
            className="rounded-full border border-gray-700 bg-gray-800 px-3 py-2 text-xs text-gray-300 hover:bg-gray-700"
          >
            Kapat
          </button>
          <button
            onClick={install}
            className="rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            Yükle
          </button>
        </div>
      </div>
    </div>
  )
}
