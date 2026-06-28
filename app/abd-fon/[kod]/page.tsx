"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, AreaChart, Area,
} from "recharts"
import { ArrowLeft, ExternalLink, Globe, Sparkles, RefreshCw } from "lucide-react"
import { TefasVeri } from "@/lib/types"
import { YatirimciProfili } from "@/lib/recommendation"
import { abdFonuFonAnaliz } from "@/lib/us-map"

interface UsFonAnaliz {
  kod: string
  unvan: string
  tip: "ETF" | "MUTUALFUND"
  paraBirimi: string
  sonFiyat: number
  getiri1H: number | null
  getiri1A: number | null
  getiri3A: number | null
  getiri6A: number | null
  getiri1Y: number | null
  volatilite: number | null
  sharpeOrani: number | null
  maxDrawdown: number | null
}

type Periyot = "1H" | "1A" | "3A" | "6A" | "1Y"
const PERIYOT_GUN: Record<Periyot, number> = { "1H": 7, "1A": 30, "3A": 90, "6A": 180, "1Y": 365 }

const usd = (v: number) => `$${v.toFixed(2)}`
function getiriRenk(v: number | null) {
  if (v === null) return "text-gray-400"
  return v >= 0 ? "text-green-400" : "text-red-400"
}
function tarihFormat(ts: string): string {
  const d = new Date(Number(ts))
  return `${d.getDate().toString().padStart(2, "0")}.${(d.getMonth() + 1).toString().padStart(2, "0")}.${d.getFullYear()}`
}

export default function AbdFonDetay() {
  const params = useParams()
  const kod = (params.kod as string).toUpperCase()

  const [veriler, setVeriler] = useState<TefasVeri[]>([])
  const [analiz, setAnaliz] = useState<UsFonAnaliz | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [periyot, setPeriyot] = useState<Periyot>("1Y")
  const [secilenProfil, setSecilenProfil] = useState<YatirimciProfili>("dengeli")
  const [aiAnaliz, setAiAnaliz] = useState<string | null>(null)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)
  const [aiHata, setAiHata] = useState<string | null>(null)

  useEffect(() => {
    const veriCek = async () => {
      setYukleniyor(true)
      setHata(null)
      try {
        const res = await fetch(`/api/us/fon/${kod}`)
        if (!res.ok) {
          let m = `Sunucu hatası (HTTP ${res.status})`
          try { const j = await res.json(); if (j.error) m = j.error } catch {}
          throw new Error(m)
        }
        const json = await res.json()
        setVeriler(json.veriler || [])
        setAnaliz(json.analiz)
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Veri alınamadı")
      } finally {
        setYukleniyor(false)
      }
    }
    veriCek()
  }, [kod])

  const aiAnalizIste = async () => {
    if (!analiz) return
    setAiYukleniyor(true)
    setAiHata(null)
    setAiAnaliz(null)
    try {
      const res = await fetch("/api/ai/analiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fon: abdFonuFonAnaliz(analiz as unknown as Record<string, unknown>),
          profil: secilenProfil,
          mod: "tek_fon",
          pazar: "ABD",
        }),
      })
      if (!res.ok) {
        let m = `Sunucu hatası (HTTP ${res.status})`
        try { const j = await res.json(); if (j.error) m = j.error } catch {}
        throw new Error(m)
      }
      const json = await res.json()
      setAiAnaliz(json.analiz)
    } catch (e) {
      setAiHata(e instanceof Error ? e.message : "AI analizi yapılamadı")
    } finally {
      setAiYukleniyor(false)
    }
  }

  const filtreliVeriler = veriler
    .filter((v) => Number(v.TARIH) >= Date.now() - PERIYOT_GUN[periyot] * 86400000)
    .sort((a, b) => Number(a.TARIH) - Number(b.TARIH))

  const grafikVeri = filtreliVeriler.map((v) => ({ tarih: tarihFormat(v.TARIH), fiyat: v.FIYAT }))
  const ilkFiyat = grafikVeri[0]?.fiyat
  const sonFiyat = grafikVeri[grafikVeri.length - 1]?.fiyat
  const getiri = ilkFiyat && sonFiyat ? ((sonFiyat - ilkFiyat) / ilkFiyat) * 100 : null

  const MetrikKart = ({ label, deger, renk, alt }: { label: string; deger: string; renk?: string; alt?: string }) => (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <p className="text-gray-500 text-xs mb-1">{label}</p>
      <p className={`text-xl font-bold ${renk || "text-white"}`}>{deger}</p>
      {alt && <p className="text-gray-500 text-xs mt-1">{alt}</p>}
    </div>
  )

  if (yukleniyor) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-400">Yükleniyor…</p>
        </div>
      </div>
    )
  }

  if (hata || !analiz) {
    return (
      <div className="min-h-screen bg-gray-950 text-gray-100">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <Link href="/abd-fonlar" className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-6">
            <ArrowLeft size={18} /> ABD Fonları
          </Link>
          <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 text-red-400 text-sm">
            {hata || "Fon bulunamadı"} — sembolü kontrol edin (örn. SPY, QQQ, VFIAX).
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/abd-fonlar" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white font-mono flex items-center gap-2">
              <Globe size={18} className="text-sky-400" /> {kod}
              <span className={`text-[10px] px-1.5 py-0.5 rounded ${analiz.tip === "ETF" ? "bg-blue-900/50 text-blue-300" : "bg-purple-900/50 text-purple-300"}`}>
                {analiz.tip === "ETF" ? "ETF" : "FON"}
              </span>
            </h1>
            <p className="text-gray-400 text-sm">{analiz.unvan}</p>
          </div>
          <a
            href={`https://finance.yahoo.com/quote/${kod}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto flex items-center gap-2 bg-gray-800 hover:bg-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            Yahoo&apos;da aç <ExternalLink size={14} />
          </a>
        </div>

        {/* Metrik kartları */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
          <MetrikKart label="Son Fiyat" deger={usd(analiz.sonFiyat)} alt={analiz.paraBirimi} />
          <MetrikKart
            label="1 Yıl Getiri"
            deger={analiz.getiri1Y !== null ? `${analiz.getiri1Y >= 0 ? "+" : ""}${analiz.getiri1Y.toFixed(2)}%` : "-"}
            renk={getiriRenk(analiz.getiri1Y)}
          />
          <MetrikKart
            label="3 Ay Getiri"
            deger={analiz.getiri3A !== null ? `${analiz.getiri3A >= 0 ? "+" : ""}${analiz.getiri3A.toFixed(2)}%` : "-"}
            renk={getiriRenk(analiz.getiri3A)}
          />
          <MetrikKart
            label="Sharpe Oranı"
            deger={analiz.sharpeOrani !== null ? analiz.sharpeOrani.toFixed(2) : "-"}
            renk={analiz.sharpeOrani !== null ? (analiz.sharpeOrani > 0 ? "text-green-400" : "text-red-400") : undefined}
            alt="Risk ayarlı getiri (rf ~%4)"
          />
          <MetrikKart
            label="Volatilite"
            deger={analiz.volatilite !== null ? `${analiz.volatilite.toFixed(1)}%` : "-"}
            alt="Yıllıklaştırılmış"
          />
          <MetrikKart
            label="Max Drawdown"
            deger={analiz.maxDrawdown !== null ? `${analiz.maxDrawdown.toFixed(2)}%` : "-"}
            renk="text-red-400"
            alt="En büyük düşüş"
          />
        </div>

        {/* Grafik */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-white">Fiyat Grafiği (USD)</h2>
              {getiri !== null && (
                <span className={`text-sm font-medium ${getiri >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {getiri >= 0 ? "+" : ""}{getiri.toFixed(2)}% ({periyot})
                </span>
              )}
            </div>
            <div className="flex gap-1">
              {(["1H", "1A", "3A", "6A", "1Y"] as Periyot[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriyot(p)}
                  className={`px-3 py-1 rounded text-xs font-medium transition-colors ${periyot === p ? "bg-sky-600 text-white" : "text-gray-400 hover:text-white"}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={grafikVeri}>
              <defs>
                <linearGradient id="abdFiyatGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="tarih" tick={{ fill: "#6b7280", fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} domain={["auto", "auto"]} tickFormatter={(v) => `$${v.toFixed(0)}`} width={60} />
              <Tooltip
                contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                labelStyle={{ color: "#9ca3af" }}
                formatter={(v) => [usd(Number(v)), "Fiyat"]}
              />
              {ilkFiyat && <ReferenceLine y={ilkFiyat} stroke="#374151" strokeDasharray="4 4" />}
              <Area
                type="monotone"
                dataKey="fiyat"
                stroke={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"}
                strokeWidth={2}
                fill="url(#abdFiyatGradient)"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Dönemsel getiriler */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
          <h2 className="font-semibold text-white mb-4">Dönemsel Getiriler</h2>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {([
              { label: "1 Hafta", deger: analiz.getiri1H },
              { label: "1 Ay", deger: analiz.getiri1A },
              { label: "3 Ay", deger: analiz.getiri3A },
              { label: "6 Ay", deger: analiz.getiri6A },
              { label: "1 Yıl", deger: analiz.getiri1Y },
            ] as { label: string; deger: number | null }[]).map(({ label, deger }) => (
              <div key={label} className="text-center p-3 bg-gray-800 rounded-lg">
                <p className="text-gray-500 text-xs mb-1">{label}</p>
                <p className={`font-bold text-lg ${getiriRenk(deger)}`}>
                  {deger !== null ? `${deger >= 0 ? "+" : ""}${deger.toFixed(2)}%` : "-"}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* AI Analiz */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
            <Sparkles size={16} className="text-purple-400" /> AI Yatırım Analizi
          </h2>

          <div className="flex gap-2 mb-4">
            {(["muhafazakar", "dengeli", "agresif"] as YatirimciProfili[]).map((p) => (
              <button
                key={p}
                onClick={() => { setSecilenProfil(p); setAiAnaliz(null) }}
                className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors border capitalize ${secilenProfil === p ? "bg-purple-800/50 border-purple-600 text-white" : "border-gray-700 text-gray-400 hover:text-white"}`}
              >
                {p === "muhafazakar" ? "Muhafazakâr" : p === "dengeli" ? "Dengeli" : "Agresif"}
              </button>
            ))}
          </div>

          {!aiAnaliz && !aiYukleniyor && (
            <button
              onClick={aiAnalizIste}
              className="w-full flex items-center justify-center gap-2 bg-purple-900/40 hover:bg-purple-800/50 border border-purple-700 text-purple-300 rounded-lg py-2.5 text-sm font-medium transition-colors"
            >
              <Sparkles size={14} /> AI ile Detaylı Analiz Yaptır
            </button>
          )}
          {aiYukleniyor && (
            <div className="flex items-center gap-2 justify-center text-purple-300 text-sm py-3">
              <RefreshCw size={14} className="animate-spin" /> AI analiz yapıyor…
            </div>
          )}
          {aiHata && <p className="text-red-400 text-xs mt-2">{aiHata}</p>}
          {aiAnaliz && (
            <div className="bg-purple-900/20 border border-purple-800 rounded-xl p-4 mt-2">
              <div className="flex items-center gap-1.5 mb-3 text-purple-300 text-xs font-semibold">
                <Sparkles size={12} /> AI ANALİZİ
              </div>
              <div className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{aiAnaliz}</div>
            </div>
          )}
        </div>

        <p className="text-gray-700 text-xs mt-6 text-center">
          Veriler Yahoo Finance&apos;ten alınır, USD cinsindendir. Sharpe oranı ABD risksiz faizine (~%4) göre hesaplanır.
          Bilgilendirme amaçlıdır; yatırım tavsiyesi değildir.
        </p>
      </div>
    </div>
  )
}
