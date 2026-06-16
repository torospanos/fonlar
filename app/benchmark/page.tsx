"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, BarChart3, Sparkles, RefreshCw } from "lucide-react"
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from "recharts"

interface BenchmarkVeri {
  fonKod: string
  fonGetiri: number
  enflasyon: number
  dolar: number
  altin: number
}

const VARSAYILAN_BENCHMARK = {
  enflasyon: 65,
  dolar: 18,
  altin: 42,
}

function getiriRenk(v: number) {
  return v >= 0 ? "#22c55e" : "#ef4444"
}

function AiMetni({ metin }: { metin: string }) {
  return (
    <div className="space-y-1.5">
      {metin.split("\n").map((satir, i) => {
        if (satir.startsWith("**") && satir.endsWith("**"))
          return <h3 key={i} className="text-white font-bold mt-4 mb-1 first:mt-0">{satir.replace(/\*\*/g, "")}</h3>
        if (satir.startsWith("- "))
          return <p key={i} className="text-gray-300 text-sm ml-3">• {satir.slice(2)}</p>
        if (satir.trim() === "") return <div key={i} className="h-1" />
        return <p key={i} className="text-gray-300 text-sm leading-relaxed">{satir}</p>
      })}
    </div>
  )
}

export default function Benchmark() {
  const [fonKod, setFonKod] = useState("")
  const [fonGetiri, setFonGetiri] = useState("")
  const [enflasyon, setEnflasyon] = useState(VARSAYILAN_BENCHMARK.enflasyon.toString())
  const [dolar, setDolar] = useState(VARSAYILAN_BENCHMARK.dolar.toString())
  const [altin, setAltin] = useState(VARSAYILAN_BENCHMARK.altin.toString())
  const [fonUnvan, setFonUnvan] = useState("")
  const [yukleniyor, setYukleniyor] = useState(false)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [aiAnaliz, setAiAnaliz] = useState<string | null>(null)
  const [veriHazir, setVeriHazir] = useState(false)
  const [fontip] = useState("YAT")

  const fonGetirisiCek = async () => {
    const kod = fonKod.trim().toUpperCase()
    if (!kod) return
    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
      const json = await res.json()
      const fon = (json.data || []).find((f: any) => f.kod === kod)
      if (!fon) throw new Error("Fon bulunamadı")
      if (fon.getiri1Y === null) throw new Error("1 yıllık getiri verisi yok")
      setFonGetiri(fon.getiri1Y.toFixed(2))
      setFonUnvan(fon.unvan)
      setVeriHazir(true)
    } catch (e: any) {
      setHata(e.message)
    } finally {
      setYukleniyor(false)
    }
  }

  const aiAnalizYap = async () => {
    setAiYukleniyor(true)
    setAiAnaliz(null)
    try {
      const res = await fetch("/api/ai/benchmark", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fonKod: fonKod.toUpperCase(),
          fonUnvan,
          fonGetiri: parseFloat(fonGetiri),
          enflasyon: parseFloat(enflasyon),
          dolar: parseFloat(dolar),
          altin: parseFloat(altin),
        }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setAiAnaliz(json.analiz)
    } catch (e: any) {
      setHata(e.message)
    } finally {
      setAiYukleniyor(false)
    }
  }

  const grafikVeri = veriHazir ? [
    { isim: "Bu Fon", getiri: parseFloat(fonGetiri) },
    { isim: "Enflasyon", getiri: parseFloat(enflasyon) },
    { isim: "Dolar/TL", getiri: parseFloat(dolar) },
    { isim: "Altın/TL", getiri: parseFloat(altin) },
  ] : []

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <BarChart3 size={22} className="text-orange-400" /> Benchmark Karşılaştırması
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Fonunuzu enflasyon, dolar ve altınla kıyaslayın</p>
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-gray-400 text-xs font-medium block mb-1.5">FON KODU</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fonKod}
                  onChange={(e) => { setFonKod(e.target.value.toUpperCase()); setVeriHazir(false) }}
                  placeholder="örn: AAK"
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-orange-600"
                  maxLength={6}
                />
                <button
                  onClick={fonGetirisiCek}
                  disabled={yukleniyor || !fonKod}
                  className="bg-orange-700 hover:bg-orange-600 disabled:opacity-40 text-white px-3 py-2 rounded-lg text-sm transition-colors"
                >
                  {yukleniyor ? <RefreshCw size={14} className="animate-spin" /> : "Getir"}
                </button>
              </div>
              {veriHazir && <p className="text-green-400 text-xs mt-1">✓ {fonGetiri}% — {fonUnvan.substring(0, 45)}</p>}
            </div>
            <div>
              <label className="text-gray-400 text-xs font-medium block mb-1.5">FON 1Y GETİRİ % (manuel giriş)</label>
              <input
                type="number"
                value={fonGetiri}
                onChange={(e) => setFonGetiri(e.target.value)}
                placeholder="örn: 85.5"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            {[
              { label: "Enflasyon (TÜFE) %", state: enflasyon, set: setEnflasyon },
              { label: "Dolar/TL Değişim %", state: dolar, set: setDolar },
              { label: "Altın/TL Değişim %", state: altin, set: setAltin },
            ].map(({ label, state, set }) => (
              <div key={label}>
                <label className="text-gray-400 text-xs font-medium block mb-1.5">{label}</label>
                <input
                  type="number"
                  value={state}
                  onChange={(e) => set(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600"
                />
              </div>
            ))}
          </div>

          {hata && <p className="text-red-400 text-sm mb-3">{hata}</p>}

          <p className="text-gray-600 text-xs mb-3">Enflasyon ve dolar/altın değişimlerini manuel güncelleyebilirsiniz.</p>

          {fonGetiri && (
            <button
              onClick={aiAnalizYap}
              disabled={aiYukleniyor}
              className="w-full flex items-center justify-center gap-2 bg-orange-800/50 hover:bg-orange-700/60 border border-orange-700 text-orange-300 py-3 rounded-xl text-sm font-semibold transition-colors"
            >
              {aiYukleniyor ? <RefreshCw size={15} className="animate-spin" /> : <Sparkles size={15} />}
              {aiYukleniyor ? "AI analiz yapıyor..." : "AI ile Karşılaştır"}
            </button>
          )}
        </div>

        {grafikVeri.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
            <h2 className="font-semibold text-white mb-4">1 Yıllık Getiri Karşılaştırması</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={grafikVeri} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#6b7280", fontSize: 11 }} tickFormatter={(v) => `%${v}`} />
                <YAxis type="category" dataKey="isim" tick={{ fill: "#9ca3af", fontSize: 12 }} width={80} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                  formatter={(v: any) => [`%${(v as number).toFixed(2)}`, "Getiri"]}
                />
                <Bar dataKey="getiri" radius={[0, 4, 4, 0]}>
                  {grafikVeri.map((entry, i) => (
                    <Cell key={i} fill={i === 0 ? "#f97316" : getiriRenk(entry.getiri)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
              {grafikVeri.map((item) => (
                <div key={item.isim} className="text-center bg-gray-800 rounded-lg py-2">
                  <p className="text-gray-500 text-xs mb-0.5">{item.isim}</p>
                  <p className={`font-bold text-sm ${item.getiri >= 0 ? "text-green-400" : "text-red-400"}`}>
                    {item.getiri >= 0 ? "+" : ""}%{item.getiri.toFixed(1)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {aiAnaliz && (
          <div className="bg-gray-900 border border-orange-900 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-3 bg-orange-900/30 border-b border-orange-900">
              <Sparkles size={14} className="text-orange-400" />
              <span className="text-orange-300 text-sm font-semibold">AI BENCHMARK ANALİZİ</span>
            </div>
            <div className="p-5">
              <AiMetni metin={aiAnaliz} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
