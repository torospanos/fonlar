"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, RefreshCw, TrendingUp, TrendingDown, Sparkles, BarChart2 } from "lucide-react"
import { useRouter } from "next/navigation"

interface FonPerf {
  kod: string
  unvan: string
  getiri: number
  buyukluk: number
}

interface Istatistik {
  toplamFon: number
  pozitif: number
  negatif: number
  duzey: number
  ortGetiri: number
  enIyi5: FonPerf[]
  enKotu5: FonPerf[]
  enBuyuk5: FonPerf[]
}

interface OzetVeri {
  istatistik: Istatistik
  ozet: string | null
  tarih: string
}

function OzetMetni({ metin }: { metin: string }) {
  const satirlar = metin.split("\n")
  return (
    <div className="space-y-1">
      {satirlar.map((satir, i) => {
        if (satir.startsWith("**") && satir.endsWith("**")) {
          return <h3 key={i} className="text-white font-bold mt-4 mb-1 first:mt-0 text-sm uppercase tracking-wide">{satir.replace(/\*\*/g, "")}</h3>
        }
        if (satir.startsWith("- ") || satir.startsWith("• ")) {
          return <p key={i} className="text-gray-300 text-sm ml-3">{satir.replace(/^[-•] /, "• ")}</p>
        }
        if (satir.trim() === "") return <div key={i} className="h-1" />
        return <p key={i} className="text-gray-300 text-sm leading-relaxed">{satir}</p>
      })}
    </div>
  )
}

export default function PiyasaOzeti() {
  const router = useRouter()
  const [veri, setVeri] = useState<OzetVeri | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)

  const veriCek = async () => {
    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch("/api/ai/piyasa-ozeti")
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setVeri(json)
    } catch (e: any) {
      setHata(e.message || "Veri alınamadı")
    } finally {
      setYukleniyor(false)
    }
  }

  useEffect(() => { veriCek() }, [])

  const ist = veri?.istatistik

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-gray-400 hover:text-white transition-colors">
              <ArrowLeft size={20} />
            </Link>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <BarChart2 size={22} className="text-blue-400" /> Piyasa Özeti
              </h1>
              {veri && (
                <p className="text-gray-500 text-xs mt-0.5">
                  {new Date(veri.tarih).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} — Haftalık performans
                </p>
              )}
            </div>
          </div>
          <button
            onClick={veriCek}
            disabled={yukleniyor}
            className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
          >
            <RefreshCw size={14} className={yukleniyor ? "animate-spin" : ""} /> Yenile
          </button>
        </div>

        {hata && (
          <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 text-red-400 text-sm mb-4">{hata}</div>
        )}

        {yukleniyor ? (
          <div className="flex flex-col items-center justify-center py-32 gap-3">
            <RefreshCw size={32} className="animate-spin text-blue-500" />
            <p className="text-gray-400">Piyasa verileri ve AI özeti hazırlanıyor...</p>
            <p className="text-gray-600 text-sm">Bu 15-20 saniye sürebilir</p>
          </div>
        ) : ist ? (
          <div className="space-y-4">
            {/* Genel İstatistikler */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
                <p className="text-gray-500 text-xs mb-1">Toplam Fon</p>
                <p className="text-2xl font-bold text-white">{ist.toplamFon}</p>
              </div>
              <div className="bg-gray-900 border border-green-900 rounded-xl p-4 text-center">
                <p className="text-gray-500 text-xs mb-1 flex items-center justify-center gap-1"><TrendingUp size={11} /> Yükselen</p>
                <p className="text-2xl font-bold text-green-400">{ist.pozitif}</p>
                <p className="text-green-600 text-xs">{((ist.pozitif / ist.toplamFon) * 100).toFixed(0)}%</p>
              </div>
              <div className="bg-gray-900 border border-red-900 rounded-xl p-4 text-center">
                <p className="text-gray-500 text-xs mb-1 flex items-center justify-center gap-1"><TrendingDown size={11} /> Düşen</p>
                <p className="text-2xl font-bold text-red-400">{ist.negatif}</p>
                <p className="text-red-600 text-xs">{((ist.negatif / ist.toplamFon) * 100).toFixed(0)}%</p>
              </div>
              <div className={`bg-gray-900 border rounded-xl p-4 text-center ${ist.ortGetiri >= 0 ? "border-green-900" : "border-red-900"}`}>
                <p className="text-gray-500 text-xs mb-1">Ort. Haftalık</p>
                <p className={`text-2xl font-bold ${ist.ortGetiri >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {ist.ortGetiri >= 0 ? "+" : ""}{ist.ortGetiri.toFixed(2)}%
                </p>
              </div>
            </div>

            {/* En İyi / En Kötü / En Büyük */}
            <div className="grid md:grid-cols-3 gap-4">
              {/* En İyi */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-green-900/20 border-b border-gray-800 text-green-400 text-xs font-semibold">EN İYİ 5 (Haftalık)</div>
                <div className="divide-y divide-gray-800">
                  {ist.enIyi5.map((f, i) => (
                    <div key={f.kod} className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-800/50 cursor-pointer" onClick={() => router.push(`/fon/${f.kod}`)}>
                      <span className="text-gray-600 text-xs w-4">{i + 1}</span>
                      <span className="font-mono font-bold text-blue-400 text-sm w-12">{f.kod}</span>
                      <span className="text-gray-400 text-xs flex-1 truncate">{f.unvan.substring(0, 25)}</span>
                      <span className="text-green-400 font-mono text-sm font-medium">+{f.getiri.toFixed(2)}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* En Kötü */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-red-900/20 border-b border-gray-800 text-red-400 text-xs font-semibold">EN KÖTÜ 5 (Haftalık)</div>
                <div className="divide-y divide-gray-800">
                  {ist.enKotu5.map((f, i) => (
                    <div key={f.kod} className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-800/50 cursor-pointer" onClick={() => router.push(`/fon/${f.kod}`)}>
                      <span className="text-gray-600 text-xs w-4">{i + 1}</span>
                      <span className="font-mono font-bold text-blue-400 text-sm w-12">{f.kod}</span>
                      <span className="text-gray-400 text-xs flex-1 truncate">{f.unvan.substring(0, 25)}</span>
                      <span className="text-red-400 font-mono text-sm font-medium">{f.getiri.toFixed(2)}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* En Büyük */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-blue-900/20 border-b border-gray-800 text-blue-400 text-xs font-semibold">EN BÜYÜK 5 (Portföy)</div>
                <div className="divide-y divide-gray-800">
                  {ist.enBuyuk5.map((f, i) => (
                    <div key={f.kod} className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-800/50 cursor-pointer" onClick={() => router.push(`/fon/${f.kod}`)}>
                      <span className="text-gray-600 text-xs w-4">{i + 1}</span>
                      <span className="font-mono font-bold text-blue-400 text-sm w-12">{f.kod}</span>
                      <span className="text-gray-400 text-xs flex-1 truncate">{f.unvan.substring(0, 20)}</span>
                      <span className={`font-mono text-sm font-medium ${f.getiri >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {f.getiri >= 0 ? "+" : ""}{f.getiri.toFixed(2)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Claude AI Özet */}
            {veri?.ozet ? (
              <div className="bg-gray-900 border border-purple-800 rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 px-5 py-3 bg-purple-900/30 border-b border-purple-800">
                  <Sparkles size={14} className="text-purple-400" />
                  <span className="text-purple-300 text-sm font-semibold">CLAUDE AI HAFTALIK ANALİZ</span>
                </div>
                <div className="p-5">
                  <OzetMetni metin={veri.ozet} />
                </div>
              </div>
            ) : (
              <div className="bg-gray-900 border border-gray-700 rounded-xl p-5 text-center text-gray-500 text-sm">
                <Sparkles size={20} className="mx-auto mb-2 opacity-30" />
                AI özeti için .env.local dosyasına ANTHROPIC_API_KEY ekleyin
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
