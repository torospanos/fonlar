"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, Search, Sparkles, RefreshCw } from "lucide-react"
import { FonAnaliz, FonTipi } from "@/lib/types"

const ORNEK_SORGULAR = [
  "Son 1 yılda %80 üzeri getiri sağlayan fonlar",
  "Düşük riskli ve büyük portföylü fonlar",
  "Bu ay yükselen iyi sharpe oranlı fonlar",
  "Volatilitesi %15 altında olan fonlar",
  "1 milyar TL üzeri portföy büyüklüğüne sahip fonlar",
  "Negatif getirisi olan riskli fonlar",
]

function getiriRenk(v: number | null) {
  if (v === null) return "text-gray-500"
  return v >= 0 ? "text-green-400" : "text-red-400"
}

export default function DogalArama() {
  const [sorgu, setSorgu] = useState("")
  const [sonuclar, setSonuclar] = useState<FonAnaliz[]>([])
  const [aciklama, setAciklama] = useState<string | null>(null)
  const [toplam, setToplam] = useState<number | null>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [fontip] = useState<FonTipi>("YAT")

  const ara = async (ozelSorgu?: string) => {
    const q = (ozelSorgu ?? sorgu).trim()
    if (!q) return
    setYukleniyor(true)
    setHata(null)
    setSonuclar([])
    setAciklama(null)

    try {
      // Önce tüm fon verilerini çek
      const analizRes = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
      const analizJson = await analizRes.json()
      if (analizJson.error) throw new Error(analizJson.error)

      // AI filtre uygula
      const filRes = await fetch("/api/ai/dogal-dil-filtre", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sorgu: q, fonlar: analizJson.data }),
      })
      const filJson = await filRes.json()
      if (filJson.error) throw new Error(filJson.error)

      setSonuclar(filJson.fonlar)
      setAciklama(filJson.aciklama)
      setToplam(filJson.toplam)
    } catch (e: any) {
      setHata(e.message || "Arama başarısız")
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Sparkles size={22} className="text-yellow-400" /> Doğal Dil ile Fon Arama
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">İstediğinizi Türkçe yazın, AI uygun fonları bulsun</p>
          </div>
        </div>

        {/* Arama kutusu */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={sorgu}
              onChange={(e) => setSorgu(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && ara()}
              placeholder='Örn: "Düşük riskli ve son 1 yılda %50 üzeri kazandıran fonlar"'
              className="flex-1 bg-gray-800 border border-gray-700 focus:border-yellow-600 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-500 outline-none transition-colors"
              disabled={yukleniyor}
            />
            <button
              onClick={() => ara()}
              disabled={!sorgu.trim() || yukleniyor}
              className="flex items-center gap-2 bg-yellow-600 hover:bg-yellow-500 disabled:opacity-40 text-white px-5 py-3 rounded-xl text-sm font-semibold transition-colors"
            >
              {yukleniyor ? <RefreshCw size={15} className="animate-spin" /> : <Search size={15} />}
              Ara
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {ORNEK_SORGULAR.map((s) => (
              <button
                key={s}
                onClick={() => { setSorgu(s); ara(s) }}
                className="text-xs px-3 py-1.5 bg-gray-800 hover:bg-yellow-900/30 border border-gray-700 hover:border-yellow-700 text-gray-400 hover:text-yellow-300 rounded-full transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {yukleniyor && (
          <div className="text-center py-16">
            <RefreshCw size={32} className="animate-spin mx-auto text-yellow-500 mb-3" />
            <p className="text-gray-400">AI sorgunuzu analiz ediyor ve fonları filtreliyor...</p>
          </div>
        )}

        {hata && (
          <div className="bg-red-900/30 border border-red-700 rounded-xl p-4 text-red-400 text-sm">{hata}</div>
        )}

        {aciklama && !yukleniyor && (
          <div className="bg-yellow-900/20 border border-yellow-800 rounded-xl px-4 py-3 mb-4 flex items-start gap-2">
            <Sparkles size={14} className="text-yellow-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-yellow-300 text-sm font-medium">AI Filtre: {aciklama}</p>
              {toplam !== null && (
                <p className="text-gray-500 text-xs mt-0.5">{toplam} fon bulundu, en iyi 20 gösteriliyor</p>
              )}
            </div>
          </div>
        )}

        {sonuclar.length > 0 && !yukleniyor && (
          <div className="space-y-2">
            {sonuclar.map((fon) => (
              <Link
                key={fon.kod}
                href={`/fon/${fon.kod}`}
                className="block bg-gray-900 border border-gray-800 hover:border-gray-600 rounded-xl p-4 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-mono font-bold text-blue-400 text-lg">{fon.kod}</span>
                      <span className="text-gray-500 text-xs">₺{(fon.portfoyBuyukluk / 1e6).toFixed(0)}M</span>
                    </div>
                    <p className="text-gray-400 text-sm">{fon.unvan.substring(0, 60)}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-center shrink-0">
                    {[
                      { label: "1A", v: fon.getiri1A },
                      { label: "1Y", v: fon.getiri1Y },
                      { label: "Sharpe", v: fon.sharpeOrani, sharpe: true },
                    ].map(({ label, v, sharpe }) => (
                      <div key={label} className="bg-gray-800 rounded-lg px-3 py-1.5">
                        <div className="text-gray-500 text-xs">{label}</div>
                        <div className={`text-sm font-mono font-medium ${getiriRenk(v)}`}>
                          {v !== null ? (sharpe ? v.toFixed(2) : `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`) : "-"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {sonuclar.length === 0 && aciklama && !yukleniyor && (
          <div className="text-center py-12 text-gray-500">
            <Search size={32} className="mx-auto mb-3 opacity-30" />
            <p>Bu kriterlere uyan fon bulunamadı.</p>
            <p className="text-sm mt-1">Sorgunuzu biraz gevşetmeyi deneyin.</p>
          </div>
        )}
      </div>
    </div>
  )
}
