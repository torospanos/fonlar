"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, RefreshCw, Globe, ArrowUpDown, ExternalLink } from "lucide-react"

interface UsFon {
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

type SiralamaAlan = "getiri1A" | "getiri3A" | "getiri1Y" | "volatilite" | "sharpeOrani" | "maxDrawdown" | "sonFiyat"

const usd = (v: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v)
function pct(v: number | null) {
  return v == null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`
}
function renk(v: number | null) {
  if (v == null) return "text-gray-600"
  return v >= 0 ? "text-green-400" : "text-red-400"
}

const FILTRELER = [
  { key: "hepsi", label: "Hepsi" },
  { key: "ETF", label: "ETF" },
  { key: "MUTUALFUND", label: "Yatırım Fonu" },
] as const

export default function AbdFonlar() {
  const [fonlar, setFonlar] = useState<UsFon[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [filtre, setFiltre] = useState<"hepsi" | "ETF" | "MUTUALFUND">("hepsi")
  const [arama, setArama] = useState("")
  const [siralama, setSiralama] = useState<{ alan: SiralamaAlan; yon: "asc" | "desc" }>({ alan: "getiri1Y", yon: "desc" })

  const veriCek = async () => {
    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch("/api/us/fonlar")
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setFonlar(json.data)
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Veri alınamadı")
    } finally {
      setYukleniyor(false)
    }
  }
  useEffect(() => { veriCek() }, [])

  const gosterilen = useMemo(() => {
    const a = arama.trim().toLowerCase()
    const list = fonlar.filter(
      (f) =>
        (filtre === "hepsi" || f.tip === filtre) &&
        (a === "" || f.kod.toLowerCase().includes(a) || f.unvan.toLowerCase().includes(a))
    )
    const { alan, yon } = siralama
    return [...list].sort((x, y) => {
      const vx = x[alan] ?? -Infinity
      const vy = y[alan] ?? -Infinity
      return yon === "desc" ? vy - vx : vx - vy
    })
  }, [fonlar, filtre, arama, siralama])

  const sirala = (alan: SiralamaAlan) =>
    setSiralama((s) => (s.alan === alan ? { alan, yon: s.yon === "desc" ? "asc" : "desc" } : { alan, yon: "desc" }))

  const Baslik = ({ alan, etiket }: { alan: SiralamaAlan; etiket: string }) => (
    <th className="px-3 py-3 text-right cursor-pointer hover:text-white select-none" onClick={() => sirala(alan)}>
      <span className="inline-flex items-center gap-1">{etiket}<ArrowUpDown size={11} className={siralama.alan === alan ? "text-blue-400" : "text-gray-600"} /></span>
    </th>
  )

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-gray-400 hover:text-white transition-colors"><ArrowLeft size={20} /></Link>
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <Globe size={20} className="text-sky-400" /> ABD Fonları
              </h1>
              <p className="text-gray-500 text-sm mt-0.5">Popüler ABD ETF&apos;leri ve yatırım fonları — USD, Yahoo Finance kaynaklı</p>
            </div>
          </div>
          <button onClick={veriCek} disabled={yukleniyor} className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={yukleniyor ? "animate-spin" : ""} /> Yenile
          </button>
        </div>

        {hata && <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 text-red-400 text-sm mb-4">{hata}</div>}

        {/* Filtreler */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="flex gap-1.5">
            {FILTRELER.map((f) => (
              <button key={f.key} onClick={() => setFiltre(f.key)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${filtre === f.key ? "bg-sky-700 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
                {f.label}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            placeholder="Kod veya isim ara…"
            className="flex-1 min-w-[180px] bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-sky-600 placeholder-gray-600"
          />
          {!yukleniyor && <span className="text-gray-600 text-xs">{gosterilen.length} fon</span>}
        </div>

        {yukleniyor ? (
          <div className="flex flex-col items-center justify-center py-32 gap-3">
            <RefreshCw size={32} className="animate-spin text-sky-500" />
            <p className="text-gray-400">ABD fon verileri Yahoo Finance&apos;ten çekiliyor…</p>
            <p className="text-gray-600 text-sm">İlk yükleme birkaç saniye sürebilir</p>
          </div>
        ) : (
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-800 text-gray-400 text-xs uppercase">
                  <tr>
                    <th className="px-3 py-3 text-left">Fon</th>
                    <Baslik alan="sonFiyat" etiket="Fiyat" />
                    <Baslik alan="getiri1A" etiket="1A" />
                    <Baslik alan="getiri3A" etiket="3A" />
                    <Baslik alan="getiri1Y" etiket="1Y" />
                    <Baslik alan="volatilite" etiket="Volatilite" />
                    <Baslik alan="sharpeOrani" etiket="Sharpe" />
                    <Baslik alan="maxDrawdown" etiket="Max DD" />
                    <th className="px-3 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {gosterilen.map((f) => (
                    <tr key={f.kod} className="border-t border-gray-800 hover:bg-gray-800/40">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <Link href={`/abd-fon/${f.kod}`} className="font-mono font-bold text-sky-400 hover:underline">{f.kod}</Link>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded ${f.tip === "ETF" ? "bg-blue-900/50 text-blue-300" : "bg-purple-900/50 text-purple-300"}`}>
                            {f.tip === "ETF" ? "ETF" : "FON"}
                          </span>
                        </div>
                        <span className="text-gray-500 text-xs">{f.unvan.substring(0, 38)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-gray-200">{usd(f.sonFiyat)}</td>
                      <td className={`px-3 py-2.5 text-right font-mono ${renk(f.getiri1A)}`}>{pct(f.getiri1A)}</td>
                      <td className={`px-3 py-2.5 text-right font-mono ${renk(f.getiri3A)}`}>{pct(f.getiri3A)}</td>
                      <td className={`px-3 py-2.5 text-right font-mono font-bold ${renk(f.getiri1Y)}`}>{pct(f.getiri1Y)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-gray-400">{f.volatilite == null ? "—" : `${f.volatilite.toFixed(1)}%`}</td>
                      <td className={`px-3 py-2.5 text-right font-mono ${f.sharpeOrani != null && f.sharpeOrani >= 1 ? "text-green-400" : "text-gray-400"}`}>{f.sharpeOrani == null ? "—" : f.sharpeOrani.toFixed(2)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-red-400/80">{f.maxDrawdown == null ? "—" : `${f.maxDrawdown.toFixed(1)}%`}</td>
                      <td className="px-3 py-2.5 text-right">
                        <a href={`https://finance.yahoo.com/quote/${f.kod}`} target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-sky-400" title="Yahoo Finance'te aç">
                          <ExternalLink size={13} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <p className="text-gray-700 text-xs mt-4 text-center">
          Veriler Yahoo Finance&apos;ten alınır; USD cinsindendir ve TEFAS fonlarıyla aynı para biriminde değildir.
          Sharpe oranı ABD risksiz faizine (~%4) göre hesaplanır. Gider oranı (expense ratio) bu sürümde yer almıyor.
          Bilgilendirme amaçlıdır; yatırım tavsiyesi değildir.
        </p>
      </div>
    </div>
  )
}
