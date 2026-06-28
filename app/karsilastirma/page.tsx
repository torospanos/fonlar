"use client"

import { useState } from "react"
import Link from "next/link"
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts"
import { ArrowLeft, Plus, X, Sparkles, RefreshCw } from "lucide-react"
import { TefasVeri } from "@/lib/types"

const RENKLER = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#a855f7"]

interface FonVeri {
  kod: string
  unvan: string
  veriler: TefasVeri[]
  renk: string
  paraBirimi: string
}

function fiyatFormat(v: number | undefined, paraBirimi: string): string {
  if (v == null) return "-"
  if (paraBirimi === "TRY") return `₺${v.toFixed(6)}`
  const sembol = paraBirimi === "USD" ? "$" : `${paraBirimi} `
  return `${sembol}${v.toFixed(2)}`
}

function normalizeFiyat(veriler: TefasVeri[]): { tarih: string; deger: number }[] {
  const sirali = [...veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))
  if (sirali.length === 0) return []
  const ilk = sirali[0].FIYAT
  return sirali.map((v) => ({
    tarih: new Date(Number(v.TARIH)).toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit" }),
    deger: ((v.FIYAT - ilk) / ilk) * 100,
  }))
}

export default function Karsilastirma() {
  const [fonlar, setFonlar] = useState<FonVeri[]>([])
  const [aramaKod, setAramaKod] = useState("")
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [fontip, setFontip] = useState("YAT")
  const [pazar, setPazar] = useState<"TEFAS" | "ABD">("TEFAS")
  const [aiAnaliz, setAiAnaliz] = useState<string | null>(null)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)
  const [aiHata, setAiHata] = useState<string | null>(null)
  const [aiSoru, setAiSoru] = useState("")

  const aiKarsilastir = async () => {
    if (fonlar.length < 2) return
    setAiYukleniyor(true)
    setAiHata(null)
    setAiAnaliz(null)
    try {
      const payload = ozetTablosu.map((f) => ({
        kod: f.kod,
        unvan: f.unvan,
        toplam: f.toplam,
        getiri1A: f.getiri1A,
        sonFiyat: f.sonFiyat ?? null,
      }))
      const res = await fetch("/api/ai/karsilastir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fonlar: payload, soru: aiSoru || undefined }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setAiAnaliz(json.analiz)
    } catch (e: any) {
      setAiHata(e.message)
    } finally {
      setAiYukleniyor(false)
    }
  }

  const fonEkle = async () => {
    const kod = aramaKod.trim().toUpperCase()
    if (!kod || fonlar.find((f) => f.kod === kod) || fonlar.length >= 5) return

    setYukleniyor(true)
    setHata(null)
    try {
      let veriler: TefasVeri[]
      let unvan: string
      let paraBirimi: string

      if (pazar === "ABD") {
        const res = await fetch(`/api/us/fon/${kod}`)
        if (!res.ok) throw new Error("ABD fonu bulunamadı")
        const json = await res.json()
        if (!json.veriler?.length) throw new Error("Veri yok")
        veriler = json.veriler
        unvan = json.analiz?.unvan || json.veriler[0]?.FONUNVAN || kod
        paraBirimi = json.analiz?.paraBirimi || "USD"
      } else {
        const res = await fetch(`/api/tefas/fon/${kod}?fontip=${fontip}&gun=365`)
        if (!res.ok) throw new Error("Fon bulunamadı")
        const json = await res.json()
        if (!json.veriler?.length) throw new Error("Veri yok")
        veriler = json.veriler
        unvan = json.veriler[0]?.FONUNVAN || kod
        paraBirimi = "TRY"
      }

      const yeni: FonVeri = {
        kod,
        unvan,
        veriler,
        renk: RENKLER[fonlar.length],
        paraBirimi,
      }
      setFonlar([...fonlar, yeni])
      setAramaKod("")
    } catch (e: any) {
      setHata(e.message || "Fon yüklenemedi")
    } finally {
      setYukleniyor(false)
    }
  }

  const fonKaldir = (kod: string) => setFonlar(fonlar.filter((f) => f.kod !== kod))

  // Korelasyon hesaplama
  const korelasyonHesapla = (a: FonVeri, b: FonVeri): number => {
    const normA = normalizeFiyat(a.veriler).map(d => d.deger)
    const normB = normalizeFiyat(b.veriler).map(d => d.deger)
    const n = Math.min(normA.length, normB.length)
    if (n < 2) return 0
    const aSlice = normA.slice(0, n)
    const bSlice = normB.slice(0, n)
    const meanA = aSlice.reduce((s, v) => s + v, 0) / n
    const meanB = bSlice.reduce((s, v) => s + v, 0) / n
    const cov = aSlice.reduce((s, v, i) => s + (v - meanA) * (bSlice[i] - meanB), 0) / n
    const stdA = Math.sqrt(aSlice.reduce((s, v) => s + Math.pow(v - meanA, 2), 0) / n)
    const stdB = Math.sqrt(bSlice.reduce((s, v) => s + Math.pow(v - meanB, 2), 0) / n)
    if (stdA === 0 || stdB === 0) return 0
    return Math.max(-1, Math.min(1, cov / (stdA * stdB)))
  }

  const korelasyonMatrisi = fonlar.map(a =>
    fonlar.map(b => a.kod === b.kod ? 1 : korelasyonHesapla(a, b))
  )

  // Grafik verisi: normalize edilmiş getiri karşılaştırması
  const grafikVeri = (() => {
    if (fonlar.length === 0) return []
    const normalized = fonlar.map((f) => ({ kod: f.kod, data: normalizeFiyat(f.veriler) }))
    const tarihler = normalized[0].data.map((d) => d.tarih)

    return tarihler.map((tarih, i) => {
      const satir: Record<string, string | number> = { tarih }
      for (const fon of normalized) {
        satir[fon.kod] = fon.data[i]?.deger ?? 0
      }
      return satir
    })
  })()

  // Özet tablosu
  const ozetTablosu = fonlar.map((f) => {
    const sirali = [...f.veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))
    const ilk = sirali[0]?.FIYAT
    const son = sirali[sirali.length - 1]?.FIYAT
    const toplam = ilk && son ? ((son - ilk) / ilk) * 100 : null

    const ay30 = sirali.find((v) => Number(v.TARIH) >= Date.now() - 30 * 86400000)
    const getiri1A = ay30 && son ? ((son - ay30.FIYAT) / ay30.FIYAT) * 100 : null

    return { kod: f.kod, unvan: f.unvan, renk: f.renk, toplam, getiri1A, sonFiyat: son, paraBirimi: f.paraBirimi }
  })

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-2xl font-bold">Fon Karşılaştırma</h1>
        </div>

        {/* Fon ekleme */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
          <p className="text-gray-400 text-sm mb-3">Karşılaştırmak istediğiniz fonları ekleyin (max 5). TEFAS ve ABD fonlarını karıştırabilirsiniz — grafik normalize (% bazlı) olduğu için para birimi farkı sorun olmaz.</p>
          <div className="flex flex-wrap gap-2 mb-3">
            <div className="flex bg-gray-800 rounded-lg p-1">
              <button onClick={() => setPazar("TEFAS")} className={`px-3 py-1 rounded text-sm transition-colors ${pazar === "TEFAS" ? "bg-blue-600 text-white" : "text-gray-400"}`}>TEFAS</button>
              <button onClick={() => setPazar("ABD")} className={`px-3 py-1 rounded text-sm transition-colors ${pazar === "ABD" ? "bg-sky-600 text-white" : "text-gray-400"}`}>ABD</button>
            </div>
            {pazar === "TEFAS" && (
              <div className="flex bg-gray-800 rounded-lg p-1">
                <button onClick={() => setFontip("YAT")} className={`px-3 py-1 rounded text-sm transition-colors ${fontip === "YAT" ? "bg-blue-600 text-white" : "text-gray-400"}`}>YAT</button>
                <button onClick={() => setFontip("EMK")} className={`px-3 py-1 rounded text-sm transition-colors ${fontip === "EMK" ? "bg-blue-600 text-white" : "text-gray-400"}`}>EMK</button>
              </div>
            )}
            <input
              type="text"
              value={aramaKod}
              onChange={(e) => setAramaKod(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === "Enter" && fonEkle()}
              placeholder={pazar === "ABD" ? "Sembol (örn: SPY)" : "Fon kodu (örn: AAK)"}
              className="flex-1 min-w-[160px] bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-blue-500 placeholder-gray-500"
              maxLength={pazar === "ABD" ? 8 : 6}
            />
            <button
              onClick={fonEkle}
              disabled={yukleniyor || fonlar.length >= 5}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              <Plus size={14} /> Ekle
            </button>
          </div>

          {hata && <p className="text-red-400 text-sm">{hata}</p>}

          <div className="flex flex-wrap gap-2">
            {fonlar.map((f) => (
              <span key={f.kod} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium" style={{ backgroundColor: f.renk + "33", border: `1px solid ${f.renk}` }}>
                <span style={{ color: f.renk }}>{f.kod}</span>
                <button onClick={() => fonKaldir(f.kod)} className="text-gray-400 hover:text-white ml-1">
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        </div>

        {fonlar.length > 0 && (
          <>
            {/* Getiri grafiği (normalize) */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
              <h2 className="font-semibold text-white mb-1">Normalize Getiri Karşılaştırması</h2>
              <p className="text-gray-500 text-xs mb-4">Başlangıç noktası sıfırlanarak karşılaştırma yapılır</p>
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={grafikVeri}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="tarih" tick={{ fill: "#6b7280", fontSize: 11 }} interval={Math.floor(grafikVeri.length / 8)} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} tickFormatter={(v) => `${v.toFixed(1)}%`} width={65} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                    formatter={(v: any, name: any) => [`${(v as number) >= 0 ? "+" : ""}${(v as number).toFixed(2)}%`, name]}
                  />
                  <Legend />
                  {fonlar.map((f) => (
                    <Line key={f.kod} type="monotone" dataKey={f.kod} stroke={f.renk} strokeWidth={2} dot={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Özet tablo */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-800 text-gray-400 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Fon</th>
                    <th className="px-4 py-3 text-right">Son Fiyat</th>
                    <th className="px-4 py-3 text-right">1 Ay</th>
                    <th className="px-4 py-3 text-right">1 Yıl Toplam</th>
                  </tr>
                </thead>
                <tbody>
                  {ozetTablosu.map((f) => (
                    <tr key={f.kod} className="border-t border-gray-800">
                      <td className="px-4 py-3">
                        <span className="font-mono font-bold" style={{ color: f.renk }}>{f.kod}</span>
                        <span className="text-gray-400 text-xs ml-2">{f.unvan.substring(0, 35)}...</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{fiyatFormat(f.sonFiyat, f.paraBirimi)}</td>
                      <td className={`px-4 py-3 text-right font-mono ${f.getiri1A !== null ? (f.getiri1A >= 0 ? "text-green-400" : "text-red-400") : "text-gray-400"}`}>
                        {f.getiri1A !== null ? `${f.getiri1A >= 0 ? "+" : ""}${f.getiri1A.toFixed(2)}%` : "-"}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono ${f.toplam !== null ? (f.toplam >= 0 ? "text-green-400" : "text-red-400") : "text-gray-400"}`}>
                        {f.toplam !== null ? `${f.toplam >= 0 ? "+" : ""}${f.toplam.toFixed(2)}%` : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* AI Karşılaştırma */}
            {fonlar.length >= 2 && (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mt-6">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles size={16} className="text-purple-400" />
                  <h2 className="font-semibold text-white">AI Karşılaştırma Yorumu</h2>
                </div>
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={aiSoru}
                    onChange={(e) => setAiSoru(e.target.value)}
                    placeholder="Opsiyonel: Özel soru (örn: hangisi daha güvenli?)"
                    className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-purple-600"
                  />
                  <button
                    onClick={aiKarsilastir}
                    disabled={aiYukleniyor}
                    className="flex items-center gap-1.5 bg-purple-700 hover:bg-purple-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  >
                    {aiYukleniyor ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    {aiYukleniyor ? "Analiz ediliyor..." : "Karşılaştır"}
                  </button>
                </div>
                {aiHata && <p className="text-red-400 text-xs mb-2">{aiHata}</p>}
                {aiAnaliz && (
                  <div className="bg-purple-900/20 border border-purple-800 rounded-lg p-3">
                    <p className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{aiAnaliz}</p>
                  </div>
                )}
              </div>
            )}

            {/* Korelasyon Matrisi */}
            {fonlar.length >= 2 && (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mt-6">
                <h2 className="font-semibold text-white mb-1">Korelasyon Matrisi</h2>
                <p className="text-gray-500 text-xs mb-4">1 = tam pozitif, 0 = ilişkisiz, -1 = tam negatif. Düşük korelasyon = iyi çeşitlendirme.</p>
                <div className="overflow-x-auto">
                  <table className="text-sm">
                    <thead>
                      <tr>
                        <th className="px-3 py-2 text-gray-500 text-xs"></th>
                        {fonlar.map(f => (
                          <th key={f.kod} className="px-3 py-2 text-xs font-mono" style={{ color: f.renk }}>{f.kod}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {fonlar.map((f, i) => (
                        <tr key={f.kod}>
                          <td className="px-3 py-2 text-xs font-mono font-bold" style={{ color: f.renk }}>{f.kod}</td>
                          {korelasyonMatrisi[i].map((kor, j) => {
                            const abs = Math.abs(kor)
                            const bg = i === j ? "bg-gray-700" : abs > 0.7 ? "bg-red-900/50" : abs > 0.4 ? "bg-yellow-900/40" : "bg-green-900/30"
                            const renk = i === j ? "text-gray-400" : abs > 0.7 ? "text-red-300" : abs > 0.4 ? "text-yellow-300" : "text-green-300"
                            return (
                              <td key={j} className={`px-3 py-2 text-center rounded font-mono text-xs ${bg} ${renk}`}>
                                {kor.toFixed(2)}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex gap-4 mt-3 text-xs text-gray-500">
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-900/50 inline-block" /> &lt;0.4 İyi çeşitlendirme</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-900/50 inline-block" /> 0.4–0.7 Orta</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-900/50 inline-block" /> &gt;0.7 Yüksek korelasyon</span>
                </div>
              </div>
            )}
          </>
        )}

        {fonlar.length === 0 && (
          <div className="text-center py-24 text-gray-600">
            <p className="text-lg mb-2">Henüz fon eklenmedi</p>
            <p className="text-sm">Yukarıdan fon kodu girerek karşılaştırma başlatın</p>
          </div>
        )}
      </div>
    </div>
  )
}
