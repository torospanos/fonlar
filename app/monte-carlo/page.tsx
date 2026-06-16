"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, Dices, RefreshCw, Sparkles } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts"

const SIMÜLASYON_SAYISI = 500
const GÖSTERILEN_ÇIZGI = 50

function monteCarloSimule(
  baslangic: number,
  yillikGetiriOrt: number,
  yillikVolatilite: number,
  gunSayisi: number
): number[] {
  const gunlukGetiri = yillikGetiriOrt / 252
  const gunlukVol = yillikVolatilite / Math.sqrt(252)
  const degerler = [baslangic]
  for (let g = 0; g < gunSayisi; g++) {
    // Box-Muller ile normal dağılım
    const u1 = Math.random()
    const u2 = Math.random()
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
    const gunlukFark = gunlukGetiri + gunlukVol * z
    degerler.push(degerler[degerler.length - 1] * (1 + gunlukFark))
  }
  return degerler
}

function percentile(arr: number[], p: number): number {
  const sorted = [...arr].sort((a, b) => a - b)
  const idx = Math.floor((p / 100) * sorted.length)
  return sorted[Math.min(idx, sorted.length - 1)]
}

function formatPara(v: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(v)
}

export default function MonteCarlo() {
  const [baslangic, setBaslangic] = useState("50000")
  const [yillikGetiri, setYillikGetiri] = useState("80")
  const [volatilite, setVolatilite] = useState("25")
  const [yil, setYil] = useState("3")
  const [fonKod, setFonKod] = useState("")
  const [veriYukleniyor, setVeriYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [hesaplandi, setHesaplandi] = useState(false)

  const fonVerisiCek = async () => {
    const kod = fonKod.trim().toUpperCase()
    if (!kod) return
    setVeriYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch("/api/tefas/analiz?fontip=YAT")
      const json = await res.json()
      const fon = (json.data || []).find((f: any) => f.kod === kod)
      if (!fon) throw new Error("Fon bulunamadı")
      if (fon.getiri1Y) setYillikGetiri(fon.getiri1Y.toFixed(1))
      if (fon.volatilite) setVolatilite(fon.volatilite.toFixed(1))
      setHata(null)
    } catch (e: any) {
      setHata(e.message)
    } finally {
      setVeriYukleniyor(false)
    }
  }

  const { grafikVeri, sonuclar } = useMemo(() => {
    if (!hesaplandi) return { grafikVeri: [], sonuclar: null }

    const gunSayisi = Math.round(parseFloat(yil) * 252)
    const basVal = parseFloat(baslangic)
    const getiriOran = parseFloat(yillikGetiri) / 100
    const volOran = parseFloat(volatilite) / 100

    const simülasyonlar: number[][] = []
    for (let s = 0; s < SIMÜLASYON_SAYISI; s++) {
      simülasyonlar.push(monteCarloSimule(basVal, getiriOran, volOran, gunSayisi))
    }

    const sonDegerler = simülasyonlar.map(s => s[s.length - 1])
    const p10 = percentile(sonDegerler, 10)
    const p25 = percentile(sonDegerler, 25)
    const p50 = percentile(sonDegerler, 50)
    const p75 = percentile(sonDegerler, 75)
    const p90 = percentile(sonDegerler, 90)
    const kazananOran = sonDegerler.filter(v => v > basVal).length / SIMÜLASYON_SAYISI * 100

    // Grafik için örnek çizgiler
    const adim = Math.floor(gunSayisi / 60) || 1
    const gosterilenSim = simülasyonlar.slice(0, GÖSTERILEN_ÇIZGI)
    const grafikNoktaları: Record<string, number>[] = []
    for (let g = 0; g <= gunSayisi; g += adim) {
      const nokta: Record<string, number> = { gun: g }
      gosterilenSim.forEach((sim, i) => { nokta[`sim${i}`] = sim[g] ?? sim[sim.length - 1] })
      grafikNoktaları.push(nokta)
    }

    return {
      grafikVeri: grafikNoktaları,
      sonuclar: { p10, p25, p50, p75, p90, kazananOran, basVal }
    }
  }, [hesaplandi, baslangic, yillikGetiri, volatilite, yil])

  const hesapla = () => {
    setHesaplandi(false)
    setTimeout(() => setHesaplandi(true), 50)
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Dices size={22} className="text-indigo-400" /> Monte Carlo Simülasyonu
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">{SIMÜLASYON_SAYISI} farklı senaryo ile olasılıksal getiri tahmini</p>
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="text-gray-400 text-xs font-medium block mb-1.5">FON KODU (opsiyonel — otomatik doldurur)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fonKod}
                  onChange={(e) => setFonKod(e.target.value.toUpperCase())}
                  placeholder="örn: AAK"
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-600"
                  maxLength={6}
                />
                <button
                  onClick={fonVerisiCek}
                  disabled={veriYukleniyor || !fonKod}
                  className="bg-indigo-700 hover:bg-indigo-600 disabled:opacity-40 text-white px-3 py-2 rounded-lg text-sm transition-colors"
                >
                  {veriYukleniyor ? <RefreshCw size={14} className="animate-spin" /> : "Getir"}
                </button>
              </div>
              {hata && <p className="text-red-400 text-xs mt-1">{hata}</p>}
            </div>
            <div>
              <label className="text-gray-400 text-xs font-medium block mb-1.5">BAŞLANGIÇ YATIRIM (₺)</label>
              <input
                type="number"
                value={baslangic}
                onChange={(e) => setBaslangic(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div>
              <label className="text-gray-400 text-xs font-medium block mb-1.5">YILLIK BEKLENTİLİ GETİRİ %</label>
              <input
                type="number"
                value={yillikGetiri}
                onChange={(e) => setYillikGetiri(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-gray-400 text-xs font-medium block mb-1.5">YILLIK VOLATİLİTE %</label>
              <input
                type="number"
                value={volatilite}
                onChange={(e) => setVolatilite(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-gray-400 text-xs font-medium block mb-1.5">SÜRE (YIL)</label>
              <input
                type="number"
                value={yil}
                onChange={(e) => setYil(e.target.value)}
                min="1" max="10"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>
          <button
            onClick={hesapla}
            className="w-full flex items-center justify-center gap-2 bg-indigo-700 hover:bg-indigo-600 py-3 rounded-xl text-sm font-semibold transition-colors"
          >
            <Dices size={16} /> {SIMÜLASYON_SAYISI} Senaryo Simüle Et
          </button>
        </div>

        {sonuclar && (
          <>
            {/* Olasılık kartları */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
              {[
                { label: "Kötümser (%10)", val: sonuclar.p10, renk: "text-red-400" },
                { label: "Düşük (%25)", val: sonuclar.p25, renk: "text-orange-400" },
                { label: "Medyan (%50)", val: sonuclar.p50, renk: "text-yellow-400" },
                { label: "İyi (%75)", val: sonuclar.p75, renk: "text-green-400" },
                { label: "İyimser (%90)", val: sonuclar.p90, renk: "text-emerald-400" },
              ].map(({ label, val, renk }) => (
                <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
                  <p className="text-gray-500 text-xs mb-1">{label}</p>
                  <p className={`font-bold text-sm ${renk}`}>{formatPara(val)}</p>
                  <p className={`text-xs mt-0.5 ${val > sonuclar.basVal ? "text-green-500" : "text-red-500"}`}>
                    {val > sonuclar.basVal ? "+" : ""}{(((val - sonuclar.basVal) / sonuclar.basVal) * 100).toFixed(0)}%
                  </p>
                </div>
              ))}
            </div>

            <div className="bg-indigo-900/20 border border-indigo-800 rounded-xl px-5 py-3 mb-5 flex items-center justify-between">
              <span className="text-gray-300 text-sm">Kar etme olasılığı ({yil} yılda)</span>
              <span className={`text-xl font-bold ${sonuclar.kazananOran >= 60 ? "text-green-400" : "text-red-400"}`}>
                %{sonuclar.kazananOran.toFixed(1)}
              </span>
            </div>

            {/* Senaryo grafiği */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-5">
              <h2 className="font-semibold text-white mb-1">Senaryo Yelpazesi ({GÖSTERILEN_ÇIZGI} örnek yol)</h2>
              <p className="text-gray-500 text-xs mb-4">Her çizgi farklı bir olası geleceği temsil eder</p>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={grafikVeri}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="gun" tick={{ fill: "#6b7280", fontSize: 10 }} tickFormatter={(v) => `${Math.round(v / 252 * 10) / 10}y`} interval={Math.floor(grafikVeri.length / 5)} />
                  <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} tickFormatter={(v) => `₺${(v / 1000).toFixed(0)}k`} width={60} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                    formatter={(v: any) => [formatPara(v as number)]}
                    labelFormatter={(v) => `${Math.round(Number(v) / 252 * 10) / 10} yıl`}
                  />
                  <ReferenceLine y={parseFloat(baslangic)} stroke="#374151" strokeDasharray="4 4" />
                  {Array.from({ length: GÖSTERILEN_ÇIZGI }, (_, i) => (
                    <Line
                      key={i}
                      type="monotone"
                      dataKey={`sim${i}`}
                      stroke={`hsl(${230 + i * 2}, 60%, ${40 + (i % 3) * 10}%)`}
                      strokeWidth={0.8}
                      dot={false}
                      opacity={0.3}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-yellow-900/20 border border-yellow-800 rounded-xl p-3 text-yellow-400 text-xs">
              ⚠ Monte Carlo simülasyonu tarihsel veriler ve varsayımlar üzerine kurulur. Gerçek piyasa koşulları çok farklı olabilir. Bu analiz yatırım tavsiyesi değildir.
            </div>
          </>
        )}
      </div>
    </div>
  )
}
