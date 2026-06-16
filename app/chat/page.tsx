"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { ArrowLeft, Send, Bot, User, Sparkles, RefreshCw } from "lucide-react"

interface Mesaj {
  role: "user" | "assistant"
  content: string
}

const HIZLI_SORULAR = [
  "Altın fonları mı daha iyi, dolar fonları mı?",
  "Sharpe oranı nedir, nasıl yorumlanır?",
  "Muhafazakâr yatırımcı için en iyi fon tipleri hangileri?",
  "Enflasyona karşı korunmak için hangi fonlara bakmalıyım?",
  "Portföyümü nasıl çeşitlendirmeliyim?",
  "Maksimum drawdown ne anlama gelir?",
]

export default function ChatSayfasi() {
  const [mesajlar, setMesajlar] = useState<Mesaj[]>([])
  const [input, setInput] = useState("")
  const [yaziyor, setYaziyor] = useState(false)
  const altRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    altRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [mesajlar])

  const gonder = async (metin?: string) => {
    const soru = (metin ?? input).trim()
    if (!soru || yaziyor) return

    const yeniMesajlar: Mesaj[] = [...mesajlar, { role: "user", content: soru }]
    setMesajlar(yeniMesajlar)
    setInput("")
    setYaziyor(true)

    const asistanMesaj: Mesaj = { role: "assistant", content: "" }
    setMesajlar([...yeniMesajlar, asistanMesaj])

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mesajlar: yeniMesajlar.map((m) => ({ role: m.role, content: m.content })),
        }),
      })

      if (!res.ok || !res.body) throw new Error("Bağlantı hatası")

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let birikmiş = ""

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        birikmiş += decoder.decode(value, { stream: true })
        setMesajlar([...yeniMesajlar, { role: "assistant", content: birikmiş }])
      }
    } catch (e: any) {
      setMesajlar([...yeniMesajlar, { role: "assistant", content: `Hata: ${e.message}` }])
    } finally {
      setYaziyor(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  const temizle = () => setMesajlar([])

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex flex-col">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center gap-3">
        <Link href="/" className="text-gray-400 hover:text-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-purple-900/60 border border-purple-700 flex items-center justify-center">
            <Sparkles size={14} className="text-purple-400" />
          </div>
          <div>
            <h1 className="font-bold text-white text-sm">FonAnaliz AI Asistan</h1>
            <p className="text-gray-500 text-xs">TEFAS & Türk Yatırım Fonları Uzmanı</p>
          </div>
        </div>
        {mesajlar.length > 0 && (
          <button
            onClick={temizle}
            className="ml-auto flex items-center gap-1.5 text-gray-500 hover:text-gray-300 text-xs transition-colors"
          >
            <RefreshCw size={12} /> Temizle
          </button>
        )}
      </div>

      {/* Mesajlar */}
      <div className="flex-1 overflow-y-auto px-4 py-6 max-w-3xl w-full mx-auto">
        {mesajlar.length === 0 ? (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-900/40 border border-purple-700 rounded-2xl mb-4">
              <Bot size={32} className="text-purple-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Merhaba! Size nasıl yardımcı olabilirim?</h2>
            <p className="text-gray-500 text-sm mb-8">Yatırım fonları hakkında her türlü soruyu sorabilirsiniz.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
              {HIZLI_SORULAR.map((soru) => (
                <button
                  key={soru}
                  onClick={() => gonder(soru)}
                  className="bg-gray-900 border border-gray-700 hover:border-purple-600 hover:bg-purple-900/20 rounded-xl px-4 py-3 text-sm text-gray-300 hover:text-white transition-all text-left"
                >
                  {soru}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {mesajlar.map((mesaj, i) => (
              <div key={i} className={`flex gap-3 ${mesaj.role === "user" ? "justify-end" : "justify-start"}`}>
                {mesaj.role === "assistant" && (
                  <div className="w-7 h-7 rounded-full bg-purple-900/60 border border-purple-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles size={12} className="text-purple-400" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    mesaj.role === "user"
                      ? "bg-blue-600 text-white rounded-tr-sm"
                      : "bg-gray-900 border border-gray-800 text-gray-200 rounded-tl-sm"
                  }`}
                >
                  {mesaj.content || (
                    <span className="flex gap-1 items-center text-gray-500">
                      <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-1.5 h-1.5 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </span>
                  )}
                </div>
                {mesaj.role === "user" && (
                  <div className="w-7 h-7 rounded-full bg-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                    <User size={12} className="text-white" />
                  </div>
                )}
              </div>
            ))}
            <div ref={altRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-gray-800 bg-gray-900 px-4 py-3">
        <div className="max-w-3xl mx-auto flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && gonder()}
            placeholder="Yatırım fonları hakkında bir şey sorun..."
            className="flex-1 bg-gray-800 border border-gray-700 focus:border-purple-600 rounded-xl px-4 py-2.5 text-sm outline-none placeholder-gray-500 text-white transition-colors"
            disabled={yaziyor}
          />
          <button
            onClick={() => gonder()}
            disabled={!input.trim() || yaziyor}
            className="bg-purple-700 hover:bg-purple-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl px-4 py-2.5 transition-colors"
          >
            {yaziyor ? <RefreshCw size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
        <p className="text-center text-gray-600 text-xs mt-2">Bu sohbet yatırım tavsiyesi niteliği taşımaz.</p>
      </div>
    </div>
  )
}
