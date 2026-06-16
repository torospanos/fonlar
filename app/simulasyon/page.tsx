"use client"

import { useState } from "react"
import Link from "next/link"
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from "recharts"
import { ArrowLeft, Calculator, TrendingUp, Sparkles, RefreshCw } from "lucide-react"
import { TefasVeri } from "@/lib/types"
import { portfoySimule } from "@/lib/analysis"

interface SimulasyonSonuc {
  kod: string
  unvan: string
  baslangicTarih: Date
  miktar: number
  grafik: { tarih: string; deger: number; ts: number }[]
  sonDeger: number
  getiri: number
  getiriYuzde: number
}

const HIZLI_MIKTAR = [1000, 5000, 10000, 50000, 100000]

export default function Simulasyon() {
  const [fonKod, setFonKod] = useState("")
  const [miktar, setMiktar] = useState("10000")
  const [baslangicTarih, setBaslangicTarih] = useState(() => {
    const d = new Date()
    d.setFullYear(d.getFullYear() - 1)
    return d.toISOString().split("T")[0]
  })
  const [fontip, setFontip] = useState("YAT")
  const [sonuc, setSonuc] = useState<SimulasyonSonuc | null>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)

  // Çoklu fon karşılaştırma
  const [karsilastirmaFonlar, setKarsilastirmaFonlar] = useState<SimulasyonSonuc[]>([])
  const [aiYorum, setAiYorum] = useState<string | null>(null)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)

  const simYorumuIste = async (s: SimulasyonSonuc) => {
    setAiYukleniyor(true)
    setAiYorum(null)
    try {
      const res = await fetch("/api/ai/simulasyon-yorum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fonKod: s.kod,
          fonUnvan: s.unvan,
          miktar: s.miktar,
          sonDeger: s.sonDeger,
          getiriYuzde: s.getiriYuzde,
          baslangicTarih: s.baslangicTarih,
        }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setAiYorum(json.yorum)
    } catch (e: any) {
      setAiYorum(`Hata: ${e.message}`)
    } finally {
      setAiYukleniyor(false)
    }
  }

  const simuleEt = async (karsilastirmaIcin = false) => {
    const kod = fonKod.trim().toUpperCase()
    if (!kod || !miktar) return

    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch(`/api/tefas/fon/${kod}?fontip=${fontip}&gun=730`)
      if (!res.ok) throw new Error("Fon bulunamadı")
      const json = await res.json()
      const veriler: TefasVeri[] = json.veriler || []
      if (!veriler.length) throw new Error("Veri yok")

      const tarih = new Date(baslangicTarih)
      const grafik = portfoySimule(veriler, parseFloat(miktar), tarih)

      if (!grafik.length) throw new Error("Seçilen tarihte veri yok")

      const sonDeger = grafik[grafik.length - 1].deger
      const getiri = sonDeger - parseFloat(miktar)
      const getiriYuzde = (getiri / parseFloat(miktar)) * 100

      const yeniSonuc: SimulasyonSonuc = {
        kod,
        unvan: veriler[0].FONUNVAN,
        baslangicTarih: tarih,
        miktar: parseFloat(miktar),
        grafik: grafik.map((g) => ({
          tarih: g.tarih.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "2-digit" }),
          deger: Math.round(g.deger * 100) / 100,
          ts: g.tarih.getTime(),
        })),
        sonDeger,
        getiri,
        getiriYuzde,
      }

      if (karsilastirmaIcin) {
        setKarsilastirmaFonlar((prev) => {
          const filtre = prev.filter((f) => f.kod !== kod)
          return [...filtre, yeniSonuc].slice(-3)
        })
      } else {
        setSonuc(yeniSonuc)
      }
    } catch (e: any) {
      setHata(e.message || "Simülasyon yapılamadı")
    } finally {
      setYukleniyor(false)
    }
  }

  const formatPara = (v: number) =>
    new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(v)

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-2xl font-bold">Portföy Simülatörü</h1>
        </div>

        {/* Giriş formu */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-6">
          <div className="grid md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="text-gray-400 text-xs block mb-1.5">Fon Tipi</label>
              <div className="flex bg-gray-800 rounded-lg p-1">
                <button onClick={() => setFontip("YAT")} className={`flex-1 py-1.5 rounded text-sm transition-colors ${fontip === "YAT" ? "bg-blue-600 text-white" : "text-gray-400"}`}>YAT</button>
                <button onClick={() => setFontip("EMK")} className={`flex-1 py-1.5 rounded text-sm transition-colors ${fontip === "EMK" ? "bg-blue-600 text-white" : "text-gray-400"}`}>EMK</button>
              </div>
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1.5">Fon Kodu</label>
              <input
                type="text"
                value={fonKod}
                onChange={(e) => setFonKod(e.target.value.toUpperCase())}
                placeholder="örn: AAK"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-blue-500"
                maxLength={6}
              />
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1.5">Başlangıç Tarihi</label>
              <input
                type="date"
                value={baslangicTarih}
                onChange={(e) => setBaslangicTarih(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="text-gray-400 text-xs block mb-1.5">Yatırım Miktarı (₺)</label>
              <input
                type="number"
                value={miktar}
                onChange={(e) => setMiktar(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {HIZLI_MIKTAR.map((m) => (
              <button
                key={m}
                onClick={() => setMiktar(m.toString())}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${miktar === m.toString() ? "bg-blue-600 text-white" : "bg-gray-800 text-gray-400 hover:text-white"}`}
              >
                {formatPara(m)}
              </button>
            ))}
          </div>

          {hata && <p className="text-red-400 text-sm mb-3">{hata}</p>}

          <div className="flex gap-2">
            <button
              onClick={() => simuleEt(false)}
              disabled={yukleniyor}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              <Calculator size={14} /> {yukleniyor ? "Hesaplanıyor..." : "Simüle Et"}
            </button>
            <button
              onClick={() => simuleEt(true)}
              disabled={yukleniyor}
              className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 px-5 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              + Karşılaştırmaya Ekle
            </button>
          </div>
        </div>

        {/* Sonuç */}
        {sonuc && (
          <div className="mb-6">
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <p className="text-gray-500 text-xs mb-1">Başlangıç</p>
                <p className="text-xl font-bold text-white">{formatPara(sonuc.miktar)}</p>
              </div>
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                <p className="text-gray-500 text-xs mb-1">Güncel Değer</p>
                <p className="text-xl font-bold text-white">{formatPara(sonuc.sonDeger)}</p>
              </div>
              <div className={`bg-gray-900 border rounded-xl p-4 ${sonuc.getiri >= 0 ? "border-green-800" : "border-red-800"}`}>
                <p className="text-gray-500 text-xs mb-1">Kazanç / Kayıp</p>
                <p className={`text-xl font-bold ${sonuc.getiri >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {sonuc.getiri >= 0 ? "+" : ""}{formatPara(sonuc.getiri)}
                </p>
                <p className={`text-sm ${sonuc.getiri >= 0 ? "text-green-500" : "text-red-500"}`}>
                  {sonuc.getiriYuzde >= 0 ? "+" : ""}{sonuc.getiriYuzde.toFixed(2)}%
                </p>
              </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <h2 className="font-semibold text-white mb-4">
                {sonuc.kod} — Portföy Değer Grafiği
              </h2>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={sonuc.grafik}>
                  <defs>
                    <linearGradient id="simGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={sonuc.getiri >= 0 ? "#22c55e" : "#ef4444"} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={sonuc.getiri >= 0 ? "#22c55e" : "#ef4444"} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="tarih" tick={{ fill: "#6b7280", fontSize: 11 }} interval={Math.floor(sonuc.grafik.length / 8)} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} tickFormatter={(v) => formatPara(v)} width={90} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                    formatter={(v: any) => [formatPara(v as number), "Değer"]}
                  />
                  <ReferenceLine y={sonuc.miktar} stroke="#374151" strokeDasharray="4 4" label={{ value: "Başlangıç", fill: "#6b7280", fontSize: 11 }} />
                  <Area type="monotone" dataKey="deger" stroke={sonuc.getiri >= 0 ? "#22c55e" : "#ef4444"} strokeWidth={2} fill="url(#simGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* AI Yorum */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mt-4">
              {!aiYorum && (
                <button
                  onClick={() => simYorumuIste(sonuc)}
                  disabled={aiYukleniyor}
                  className="w-full flex items-center justify-center gap-2 bg-purple-900/40 hover:bg-purple-800/50 border border-purple-700 text-purple-300 rounded-lg py-2.5 text-sm font-medium transition-colors"
                >
                  {aiYukleniyor ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  {aiYukleniyor ? "AI yorumu hazırlanıyor..." : "Bu simülasyonu AI ile Yorumla"}
                </button>
              )}
              {aiYorum && (
                <div>
                  <div className="flex items-center gap-2 mb-2 text-purple-300 text-xs font-semibold">
                    <Sparkles size={12} /> AI SİMÜLASYON YORUMU
                  </div>
                  <p className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{aiYorum}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Karşılaştırma */}
        {karsilastirmaFonlar.length > 1 && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <h2 className="font-semibold text-white mb-4">Fon Karşılaştırması — {formatPara(parseFloat(miktar))} yatırım</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-gray-400 text-xs uppercase border-b border-gray-800">
                  <tr>
                    <th className="py-2 text-left">Fon</th>
                    <th className="py-2 text-right">Son Değer</th>
                    <th className="py-2 text-right">Kazanç</th>
                    <th className="py-2 text-right">Getiri %</th>
                  </tr>
                </thead>
                <tbody>
                  {[...karsilastirmaFonlar].sort((a, b) => b.getiriYuzde - a.getiriYuzde).map((f, i) => (
                    <tr key={f.kod} className="border-t border-gray-800">
                      <td className="py-3">
                        {i === 0 && <span className="text-yellow-400 mr-2">🏆</span>}
                        <span className="font-mono font-bold text-blue-400">{f.kod}</span>
                      </td>
                      <td className="py-3 text-right font-mono">{formatPara(f.sonDeger)}</td>
                      <td className={`py-3 text-right font-mono ${f.getiri >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {f.getiri >= 0 ? "+" : ""}{formatPara(f.getiri)}
                      </td>
                      <td className={`py-3 text-right font-bold ${f.getiriYuzde >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {f.getiriYuzde >= 0 ? "+" : ""}{f.getiriYuzde.toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
