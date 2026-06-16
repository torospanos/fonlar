"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, TrendingUp, RefreshCw, Sparkles } from "lucide-react"
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine
} from "recharts"

function formatPara(v: number) {
  if (v >= 1_000_000) return `₺${(v / 1_000_000).toFixed(2)}M`
  if (v >= 1_000) return `₺${(v / 1_000).toFixed(1)}K`
  return `₺${v.toFixed(0)}`
}

interface GrafikNokta {
  ay: string
  yatirilan: number
  deger: number
}

export default function DcaHesaplama() {
  const [aylikMiktar, setAylikMiktar] = useState("1000")
  const [baslangicTutar, setBaslangicTutar] = useState("0")
  const [yillikGetiri, setYillikGetiri] = useState("60")
  const [sure, setSure] = useState("5")
  const [fonKod, setFonKod] = useState("")
  const [fonYukleniyor, setFonYukleniyor] = useState(false)
  const [fonHata, setFonHata] = useState<string | null>(null)
  const [fonBilgi, setFonBilgi] = useState<{ kod: string; unvan: string; getiri1Y: number } | null>(null)
  const [aiYorum, setAiYorum] = useState<string | null>(null)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)

  const fonGetiriCek = async () => {
    const kod = fonKod.trim().toUpperCase()
    if (!kod) return
    setFonYukleniyor(true)
    setFonHata(null)
    setFonBilgi(null)
    try {
      const res = await fetch("/api/tefas/analiz?fontip=YAT")
      const json = await res.json()
      const fon = (json.data || []).find((f: any) => f.kod === kod)
      if (!fon || fon.getiri1Y === null) throw new Error("Fon bulunamadı veya 1Y verisi yok")
      setFonBilgi({ kod: fon.kod, unvan: fon.unvan, getiri1Y: fon.getiri1Y })
      setYillikGetiri(fon.getiri1Y.toFixed(1))
    } catch (e: any) {
      setFonHata(e.message)
    } finally {
      setFonYukleniyor(false)
    }
  }

  const sonuclar = useMemo(() => {
    const aylik = parseFloat(aylikMiktar) || 0
    const baslangic = parseFloat(baslangicTutar) || 0
    const yillik = parseFloat(yillikGetiri) / 100
    const yil = parseInt(sure) || 1
    const aylikOran = Math.pow(1 + yillik, 1 / 12) - 1
    const toplamAy = yil * 12

    const grafik: GrafikNokta[] = []
    let deger = baslangic
    let toplamYatirilan = baslangic

    for (let ay = 0; ay <= toplamAy; ay++) {
      if (ay > 0) {
        deger = deger * (1 + aylikOran) + aylik
        toplamYatirilan += aylik
      }
      if (ay % 12 === 0 || ay === toplamAy) {
        grafik.push({
          ay: ay === 0 ? "Başlangıç" : `${ay / 12}. Yıl`,
          yatirilan: Math.round(toplamYatirilan),
          deger: Math.round(deger),
        })
      }
    }

    const toplamKazanc = deger - toplamYatirilan
    const toplamGetiriYuzde = toplamYatirilan > 0 ? (toplamKazanc / toplamYatirilan) * 100 : 0

    return { sonDeger: deger, toplamYatirilan, toplamKazanc, toplamGetiriYuzde, grafik }
  }, [aylikMiktar, baslangicTutar, yillikGetiri, sure])

  const aiYorumIste = async () => {
    setAiYukleniyor(true)
    setAiYorum(null)
    try {
      const res = await fetch("/api/ai/analiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mod: "dca",
          dca: {
            aylikMiktar: parseFloat(aylikMiktar),
            baslangicTutar: parseFloat(baslangicTutar) || 0,
            yillikGetiri: parseFloat(yillikGetiri),
            sure: parseInt(sure),
            sonDeger: sonuclar.sonDeger,
            toplamYatirilan: sonuclar.toplamYatirilan,
            toplamKazanc: sonuclar.toplamKazanc,
            fonBilgi,
          }
        }),
      })
      const json = await res.json()
      setAiYorum(json.analiz || json.error)
    } catch {
      setAiYorum("AI yorumu alınamadı.")
    } finally {
      setAiYukleniyor(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-6">

        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white"><ArrowLeft size={20} /></Link>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <TrendingUp size={20} className="text-emerald-400" /> DCA Hesaplama
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Düzenli aylık yatırımın uzun vadeli etkisini hesaplayın</p>
          </div>
        </div>

        {/* Parametreler */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          <h2 className="text-white font-medium mb-4">Parametreler</h2>

          {/* Gerçek fon getirisi çek */}
          <div className="flex gap-2 mb-4">
            <input
              type="text"
              value={fonKod}
              onChange={e => setFonKod(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === "Enter" && fonGetiriCek()}
              placeholder="Fon kodu ile gerçek getiri çek (örn: AAK)"
              maxLength={6}
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-emerald-600 placeholder-gray-600"
            />
            <button
              onClick={fonGetiriCek}
              disabled={fonYukleniyor || !fonKod}
              className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm transition-colors"
            >
              {fonYukleniyor ? <RefreshCw size={14} className="animate-spin" /> : "Getir"}
            </button>
          </div>
          {fonBilgi && (
            <p className="text-emerald-400 text-xs mb-4">✓ {fonBilgi.kod} — {fonBilgi.unvan.substring(0, 50)} · 1Y getiri: %{fonBilgi.getiri1Y.toFixed(1)}</p>
          )}
          {fonHata && <p className="text-red-400 text-xs mb-4">{fonHata}</p>}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Aylık Yatırım (₺)</label>
              <input
                type="number"
                value={aylikMiktar}
                onChange={e => setAylikMiktar(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Başlangıç Tutarı (₺)</label>
              <input
                type="number"
                value={baslangicTutar}
                onChange={e => setBaslangicTutar(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Yıllık Getiri (%)</label>
              <input
                type="number"
                value={yillikGetiri}
                onChange={e => setYillikGetiri(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Süre (Yıl)</label>
              <input
                type="number"
                value={sure}
                min={1}
                max={40}
                onChange={e => setSure(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Hızlı süre seçici */}
          <div className="flex gap-2 mt-3">
            {[1, 3, 5, 10, 20].map(y => (
              <button
                key={y}
                onClick={() => setSure(y.toString())}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${sure === y.toString() ? "bg-emerald-600 text-white" : "bg-gray-800 text-gray-400 hover:text-white"}`}
              >
                {y}Y
              </button>
            ))}
          </div>
        </div>

        {/* Sonuç kartları */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {[
            { label: "Toplam Yatırılan", deger: formatPara(sonuclar.toplamYatirilan), renk: "text-white" },
            { label: "Son Değer", deger: formatPara(sonuclar.sonDeger), renk: "text-emerald-400" },
            { label: "Net Kazanç", deger: formatPara(sonuclar.toplamKazanc), renk: sonuclar.toplamKazanc >= 0 ? "text-green-400" : "text-red-400" },
            { label: "Toplam Getiri", deger: `%${sonuclar.toplamGetiriYuzde.toFixed(1)}`, renk: sonuclar.toplamGetiriYuzde >= 0 ? "text-green-400" : "text-red-400" },
          ].map(({ label, deger, renk }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-500 text-xs mb-1">{label}</p>
              <p className={`text-xl font-bold ${renk}`}>{deger}</p>
            </div>
          ))}
        </div>

        {/* Grafik */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          <h2 className="text-white font-medium mb-4">Büyüme Grafiği</h2>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={sonuclar.grafik}>
              <defs>
                <linearGradient id="degerGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="yatiGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="ay" tick={{ fill: "#6b7280", fontSize: 11 }} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} tickFormatter={v => formatPara(v)} width={75} />
              <Tooltip
                contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                formatter={(v: any, name: string | undefined) => [formatPara(v as number), name === "deger" ? "Toplam Değer" : "Yatırılan"]}
              />
              <Legend formatter={v => v === "deger" ? "Toplam Değer" : "Yatırılan"} />
              <Area type="monotone" dataKey="yatirilan" stroke="#3b82f6" strokeWidth={2} fill="url(#yatiGrad)" dot={false} />
              <Area type="monotone" dataKey="deger" stroke="#10b981" strokeWidth={2} fill="url(#degerGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Yıllık tablo */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden mb-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-800 text-gray-400 text-xs">
                <tr>
                  <th className="px-4 py-3 text-left">Dönem</th>
                  <th className="px-4 py-3 text-right">Toplam Yatırılan</th>
                  <th className="px-4 py-3 text-right">Portföy Değeri</th>
                  <th className="px-4 py-3 text-right">Kazanç</th>
                  <th className="px-4 py-3 text-right hidden sm:table-cell">Getiri %</th>
                </tr>
              </thead>
              <tbody>
                {sonuclar.grafik.map((satir, i) => {
                  const kazanc = satir.deger - satir.yatirilan
                  const getiriYuzde = satir.yatirilan > 0 ? (kazanc / satir.yatirilan) * 100 : 0
                  return (
                    <tr key={i} className="border-t border-gray-800 hover:bg-gray-800/40">
                      <td className="px-4 py-2.5 text-gray-300 font-medium">{satir.ay}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-gray-300">{formatPara(satir.yatirilan)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-emerald-400 font-medium">{formatPara(satir.deger)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono ${kazanc >= 0 ? "text-green-400" : "text-red-400"}`}>{formatPara(kazanc)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono hidden sm:table-cell ${getiriYuzde >= 0 ? "text-green-400" : "text-red-400"}`}>%{getiriYuzde.toFixed(1)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* AI Yorum */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={15} className="text-purple-400" />
            <h2 className="text-white font-medium">AI Yorum</h2>
          </div>
          {!aiYorum && !aiYukleniyor && (
            <button
              onClick={aiYorumIste}
              className="w-full flex items-center justify-center gap-2 bg-purple-900/30 hover:bg-purple-800/40 border border-purple-800 text-purple-300 py-2.5 rounded-lg text-sm font-medium transition-colors"
            >
              <Sparkles size={14} /> Bu senaryoyu AI ile değerlendir
            </button>
          )}
          {aiYukleniyor && (
            <div className="flex items-center gap-2 justify-center text-purple-300 text-sm py-3">
              <RefreshCw size={14} className="animate-spin" /> AI analiz yapıyor...
            </div>
          )}
          {aiYorum && (
            <div className="bg-purple-900/20 border border-purple-800 rounded-lg p-3">
              <p className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{aiYorum}</p>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
