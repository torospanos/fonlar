"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, TrendingDown, RefreshCw, Sparkles } from "lucide-react"
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from "recharts"
import { TefasVeri } from "@/lib/types"

interface DrawdownNokta {
  tarih: string
  drawdown: number
  fiyat: number
  zirve: number
}

interface DrawdownPeriod {
  baslangic: string
  dip: string
  bitis: string | null
  maxDusus: number
  toparlanmaGun: number | null
}

function tarihFormat(ts: string | number) {
  const d = new Date(Number(ts))
  return `${d.getDate().toString().padStart(2, "0")}.${(d.getMonth() + 1).toString().padStart(2, "0")}.${d.getFullYear()}`
}

export default function DrawdownAnaliz() {
  const [fonKod, setFonKod] = useState("")
  const [fontip, setFontip] = useState("YAT")
  const [veriler, setVeriler] = useState<TefasVeri[]>([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [fonUnvan, setFonUnvan] = useState("")
  const [aiAnaliz, setAiAnaliz] = useState<string | null>(null)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)
  const [esik, setEsik] = useState(5)

  const analizYap = async () => {
    const kod = fonKod.trim().toUpperCase()
    if (!kod) return
    setYukleniyor(true)
    setHata(null)
    setVeriler([])
    setAiAnaliz(null)
    try {
      const res = await fetch(`/api/tefas/fon/${kod}?fontip=${fontip}&gun=730`)
      if (!res.ok) throw new Error("Fon bulunamadı")
      const json = await res.json()
      if (!json.veriler?.length) throw new Error("Veri bulunamadı")
      setVeriler(json.veriler)
      setFonUnvan(json.veriler[0]?.FONUNVAN || kod)
    } catch (e: any) {
      setHata(e.message)
    } finally {
      setYukleniyor(false)
    }
  }

  const { drawdownSeri, istatistik, periyotlar } = useMemo(() => {
    if (!veriler.length) return { drawdownSeri: [], istatistik: null, periyotlar: [] }

    const sirali = [...veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))
    let zirve = sirali[0].FIYAT
    const seri: DrawdownNokta[] = []

    for (const v of sirali) {
      if (v.FIYAT > zirve) zirve = v.FIYAT
      const dd = ((v.FIYAT - zirve) / zirve) * 100
      seri.push({
        tarih: tarihFormat(v.TARIH),
        drawdown: parseFloat(dd.toFixed(2)),
        fiyat: v.FIYAT,
        zirve,
      })
    }

    // İstatistikler
    const degerler = seri.map(s => s.drawdown)
    const maxDD = Math.min(...degerler)
    const ortDD = degerler.reduce((a, b) => a + b, 0) / degerler.length
    const negatifGun = degerler.filter(d => d < 0).length
    const zirveGun = degerler.filter(d => d === 0).length

    // %X'den fazla düşen periyotlar
    const periyotlar: DrawdownPeriod[] = []
    let periyotBasladi = false
    let periyot: Partial<DrawdownPeriod> = {}
    let minDD = 0

    for (let i = 0; i < seri.length; i++) {
      const dd = seri[i].drawdown
      if (!periyotBasladi && dd < -esik) {
        periyotBasladi = true
        periyot = { baslangic: seri[i].tarih, maxDusus: dd }
        minDD = dd
      } else if (periyotBasladi) {
        if (dd < minDD) {
          minDD = dd
          periyot.dip = seri[i].tarih
          periyot.maxDusus = dd
        }
        if (dd === 0 || i === seri.length - 1) {
          periyot.bitis = dd === 0 ? seri[i].tarih : null
          if (!periyot.dip) periyot.dip = seri[i].tarih
          // Toparlanma süresi
          if (periyot.bitis && periyot.dip) {
            const dipIdx = seri.findIndex(s => s.tarih === periyot.dip)
            const bitisIdx = seri.findIndex(s => s.tarih === periyot.bitis)
            periyot.toparlanmaGun = bitisIdx - dipIdx
          } else {
            periyot.toparlanmaGun = null
          }
          if ((periyot.maxDusus ?? 0) < -esik) {
            periyotlar.push(periyot as DrawdownPeriod)
          }
          periyotBasladi = false
          periyot = {}
          minDD = 0
        }
      }
    }

    return {
      drawdownSeri: seri,
      istatistik: { maxDD, ortDD, negatifGun, zirveGun, toplamGun: seri.length },
      periyotlar: periyotlar.sort((a, b) => a.maxDusus - b.maxDusus).slice(0, 10),
    }
  }, [veriler, esik])

  const aiAnalizIste = async () => {
    if (!istatistik) return
    setAiYukleniyor(true)
    setAiAnaliz(null)
    try {
      const res = await fetch("/api/ai/analiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mod: "drawdown",
          drawdown: {
            fonKod: fonKod.toUpperCase(),
            fonUnvan,
            maxDD: istatistik.maxDD,
            ortDD: istatistik.ortDD,
            negatifGun: istatistik.negatifGun,
            toplamGun: istatistik.toplamGun,
            buyukPeriyotlar: periyotlar.slice(0, 3),
          }
        }),
      })
      const json = await res.json()
      setAiAnaliz(json.analiz || json.error)
    } catch {
      setAiAnaliz("AI yorumu alınamadı.")
    } finally {
      setAiYukleniyor(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-5xl mx-auto px-4 py-6">

        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white"><ArrowLeft size={20} /></Link>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <TrendingDown size={20} className="text-red-400" /> Drawdown Analizi
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Fonun tarihsel düşüş dönemlerini derinlemesine inceleyin</p>
          </div>
        </div>

        {/* Arama */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-5">
          <div className="flex flex-wrap gap-3">
            <div className="flex bg-gray-800 rounded-lg p-1 shrink-0">
              <button onClick={() => setFontip("YAT")} className={`px-3 py-1 rounded text-sm transition-colors ${fontip === "YAT" ? "bg-red-700 text-white" : "text-gray-400"}`}>YAT</button>
              <button onClick={() => setFontip("EMK")} className={`px-3 py-1 rounded text-sm transition-colors ${fontip === "EMK" ? "bg-red-700 text-white" : "text-gray-400"}`}>EMK</button>
            </div>
            <input
              type="text"
              value={fonKod}
              onChange={e => setFonKod(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === "Enter" && analizYap()}
              placeholder="Fon kodu girin (örn: AAK)"
              maxLength={6}
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-red-600 placeholder-gray-600"
            />
            <button
              onClick={analizYap}
              disabled={yukleniyor || !fonKod}
              className="flex items-center gap-2 bg-red-700 hover:bg-red-600 disabled:opacity-40 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              {yukleniyor ? <RefreshCw size={14} className="animate-spin" /> : <TrendingDown size={14} />}
              {yukleniyor ? "Yükleniyor..." : "Analiz Et"}
            </button>
          </div>
          {hata && <p className="text-red-400 text-sm mt-2">{hata}</p>}
          {fonUnvan && veriler.length > 0 && (
            <p className="text-gray-400 text-xs mt-2">✓ {fonKod.toUpperCase()} — {fonUnvan.substring(0, 60)} · {veriler.length} günlük veri</p>
          )}
        </div>

        {istatistik && (
          <>
            {/* İstatistik kartları */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {[
                { label: "Maksimum Drawdown", deger: `${istatistik.maxDD.toFixed(2)}%`, renk: "text-red-400" },
                { label: "Ortalama Drawdown", deger: `${istatistik.ortDD.toFixed(2)}%`, renk: "text-orange-400" },
                { label: "Negatif Gün", deger: `${istatistik.negatifGun} gün`, renk: "text-yellow-400" },
                { label: "Zirve Günü", deger: `${((istatistik.zirveGun / istatistik.toplamGun) * 100).toFixed(0)}%`, renk: "text-green-400" },
              ].map(({ label, deger, renk }) => (
                <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                  <p className="text-gray-500 text-xs mb-1">{label}</p>
                  <p className={`text-xl font-bold ${renk}`}>{deger}</p>
                </div>
              ))}
            </div>

            {/* Drawdown grafiği */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
              <h2 className="text-white font-medium mb-4">Drawdown Grafiği (2 Yıl)</h2>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={drawdownSeri}>
                  <defs>
                    <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="tarih" tick={{ fill: "#6b7280", fontSize: 10 }} interval={Math.floor(drawdownSeri.length / 8)} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} tickFormatter={v => `${v}%`} domain={[Math.min(...drawdownSeri.map(d => d.drawdown)) * 1.1, 0]} width={60} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                    formatter={(v: any) => [`${(v as number).toFixed(2)}%`, "Drawdown"]}
                  />
                  <ReferenceLine y={0} stroke="#374151" />
                  <ReferenceLine y={-10} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: "-10%", fill: "#f59e0b", fontSize: 10 }} />
                  <ReferenceLine y={-20} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "-20%", fill: "#ef4444", fontSize: 10 }} />
                  <Area type="monotone" dataKey="drawdown" stroke="#ef4444" strokeWidth={1.5} fill="url(#ddGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Eşik seçimi + periyot tablosu */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-white font-medium">Büyük Düşüş Dönemleri</h2>
                <div className="flex items-center gap-2">
                  <span className="text-gray-500 text-xs">Eşik:</span>
                  {[3, 5, 10, 15].map(v => (
                    <button key={v} onClick={() => setEsik(v)}
                      className={`px-2 py-1 rounded text-xs transition-colors ${esik === v ? "bg-red-700 text-white" : "bg-gray-800 text-gray-400 hover:text-white"}`}>
                      -%{v}
                    </button>
                  ))}
                </div>
              </div>

              {periyotlar.length === 0 ? (
                <p className="text-gray-600 text-sm text-center py-6">-%{esik}'den fazla düşüş dönemi bulunamadı</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-gray-500 text-xs">
                      <tr>
                        <th className="text-left pb-2 pr-4">#</th>
                        <th className="text-left pb-2 pr-4">Düşüş Başlangıcı</th>
                        <th className="text-left pb-2 pr-4">Dip Tarihi</th>
                        <th className="text-right pb-2 pr-4">Maks. Düşüş</th>
                        <th className="text-left pb-2 pr-4">Bitiş</th>
                        <th className="text-right pb-2">Toparlanma</th>
                      </tr>
                    </thead>
                    <tbody>
                      {periyotlar.map((p, i) => (
                        <tr key={i} className="border-t border-gray-800">
                          <td className="py-2.5 pr-4 text-gray-600">{i + 1}</td>
                          <td className="py-2.5 pr-4 text-gray-300 font-mono text-xs">{p.baslangic}</td>
                          <td className="py-2.5 pr-4 text-gray-300 font-mono text-xs">{p.dip}</td>
                          <td className="py-2.5 pr-4 text-right">
                            <span className={`font-bold font-mono ${p.maxDusus < -20 ? "text-red-400" : p.maxDusus < -10 ? "text-orange-400" : "text-yellow-400"}`}>
                              {p.maxDusus.toFixed(2)}%
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 text-gray-400 text-xs">{p.bitis || <span className="text-red-400">Devam ediyor</span>}</td>
                          <td className="py-2.5 text-right text-gray-400 text-xs">
                            {p.toparlanmaGun !== null ? `${p.toparlanmaGun} gün` : <span className="text-red-400">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* AI Analiz */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={15} className="text-purple-400" />
                <h2 className="text-white font-medium">AI Drawdown Yorumu</h2>
              </div>
              {!aiAnaliz && !aiYukleniyor && (
                <button onClick={aiAnalizIste}
                  className="w-full flex items-center justify-center gap-2 bg-purple-900/30 hover:bg-purple-800/40 border border-purple-800 text-purple-300 py-2.5 rounded-lg text-sm font-medium transition-colors">
                  <Sparkles size={14} /> Bu fonun risk profilini AI ile değerlendir
                </button>
              )}
              {aiYukleniyor && (
                <div className="flex items-center gap-2 justify-center text-purple-300 text-sm py-3">
                  <RefreshCw size={14} className="animate-spin" /> AI analiz yapıyor...
                </div>
              )}
              {aiAnaliz && (
                <div className="bg-purple-900/20 border border-purple-800 rounded-lg p-3">
                  <p className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{aiAnaliz}</p>
                </div>
              )}
            </div>
          </>
        )}

        {!istatistik && !yukleniyor && (
          <div className="text-center py-20 text-gray-600">
            <TrendingDown size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-lg mb-1">Fon kodu girin</p>
            <p className="text-sm">2 yıllık drawdown geçmişi analiz edilecek</p>
          </div>
        )}
      </div>
    </div>
  )
}
