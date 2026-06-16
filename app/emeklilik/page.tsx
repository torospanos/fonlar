"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, Sunset, Calculator, RefreshCw } from "lucide-react"
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine
} from "recharts"

function formatPara(v: number) {
  if (v >= 1_000_000_000) return `₺${(v / 1_000_000_000).toFixed(2)}B`
  if (v >= 1_000_000) return `₺${(v / 1_000_000).toFixed(2)}M`
  if (v >= 1_000) return `₺${(v / 1_000).toFixed(1)}K`
  return `₺${v.toFixed(0)}`
}

type Mod = "hedef" | "gelir"

export default function EmeklilikPlanlayici() {
  const [mod, setMod] = useState<Mod>("hedef")
  const [mevcutYas, setMevcutYas] = useState("30")
  const [emeklilikYasi, setEmeklilikYasi] = useState("65")
  const [mevcutBirikim, setMevcutBirikim] = useState("0")
  const [yillikGetiri, setYillikGetiri] = useState("50")

  // Mod: hedef
  const [hedefTutar, setHedefTutar] = useState("5000000")

  // Mod: gelir
  const [aylikGelir, setAylikGelir] = useState("30000")
  const [emeklilikSuresi, setEmeklilikSuresi] = useState("25")

  const sonuc = useMemo(() => {
    const yas = parseInt(mevcutYas) || 30
    const emYas = parseInt(emeklilikYasi) || 65
    const birikim = parseFloat(mevcutBirikim) || 0
    const getiri = parseFloat(yillikGetiri) / 100
    const yil = Math.max(emYas - yas, 1)
    const aylikOran = Math.pow(1 + getiri, 1 / 12) - 1
    const toplamAy = yil * 12

    let hedef: number
    if (mod === "hedef") {
      hedef = parseFloat(hedefTutar) || 5_000_000
    } else {
      // Emeklilik döneminde aylık gelir sağlayacak sermaye (basit faiz yaklaşımı)
      const sure = parseInt(emeklilikSuresi) || 25
      const gelir = parseFloat(aylikGelir) || 30_000
      // Çekilecek tutar için gerekli sermaye (PMT formülünün tersi)
      const aylikEmekGetiri = aylikOran * 0.5 // emeklilikte daha muhafazakar
      hedef = aylikEmekGetiri > 0
        ? gelir * ((1 - Math.pow(1 + aylikEmekGetiri, -sure * 12)) / aylikEmekGetiri)
        : gelir * sure * 12
    }

    // Birikimin son değeri (aylık yatırım olmadan)
    const birikimSonDeger = birikim * Math.pow(1 + getiri, yil)

    // Gereken aylık yatırım
    // FV = PMT * ((1+r)^n - 1) / r  →  PMT = (FV - birikimSonDeger) * r / ((1+r)^n - 1)
    const kalan = hedef - birikimSonDeger
    const aylikYatirim = kalan > 0
      ? (kalan * aylikOran) / (Math.pow(1 + aylikOran, toplamAy) - 1)
      : 0

    // Grafik verisi
    const grafik = []
    let deger = birikim
    let toplamYatirilan = birikim
    for (let a = 0; a <= toplamAy; a++) {
      if (a > 0) {
        deger = deger * (1 + aylikOran) + aylikYatirim
        toplamYatirilan += aylikYatirim
      }
      if (a % 12 === 0) {
        grafik.push({
          yas: yas + a / 12,
          yatirilan: Math.round(toplamYatirilan),
          deger: Math.round(deger),
        })
      }
    }

    const toplamYatirilan2 = aylikYatirim * toplamAy + birikim
    const toplamFaiz = hedef - toplamYatirilan2

    return { aylikYatirim, hedef, toplamYatirilan: toplamYatirilan2, toplamFaiz, yil, grafik }
  }, [mod, mevcutYas, emeklilikYasi, mevcutBirikim, yillikGetiri, hedefTutar, aylikGelir, emeklilikSuresi])

  // 3 senaryo
  const senaryolar = useMemo(() => {
    const yas = parseInt(mevcutYas) || 30
    const emYas = parseInt(emeklilikYasi) || 65
    const birikim = parseFloat(mevcutBirikim) || 0
    const yil = Math.max(emYas - yas, 1)
    const aylikAy = yil * 12

    return [
      { label: "Muhafazakâr", getiri: 30, renk: "text-blue-400", border: "border-blue-800" },
      { label: "Dengeli", getiri: 50, renk: "text-yellow-400", border: "border-yellow-800" },
      { label: "Agresif", getiri: 80, renk: "text-red-400", border: "border-red-800" },
    ].map(s => {
      const r = s.getiri / 100
      const aylikR = Math.pow(1 + r, 1 / 12) - 1
      const hedef = mod === "hedef"
        ? parseFloat(hedefTutar) || 5_000_000
        : (() => {
          const sure = parseInt(emeklilikSuresi) || 25
          const gelir = parseFloat(aylikGelir) || 30_000
          const em = aylikR * 0.5
          return em > 0 ? gelir * ((1 - Math.pow(1 + em, -sure * 12)) / em) : gelir * sure * 12
        })()
      const birikimSon = birikim * Math.pow(1 + r, yil)
      const kalan = hedef - birikimSon
      const aylik = kalan > 0
        ? (kalan * aylikR) / (Math.pow(1 + aylikR, aylikAy) - 1)
        : 0
      return { ...s, aylik, hedef }
    })
  }, [mod, mevcutYas, emeklilikYasi, mevcutBirikim, hedefTutar, aylikGelir, emeklilikSuresi])

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-6">

        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white"><ArrowLeft size={20} /></Link>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Sunset size={20} className="text-orange-400" /> Emeklilik Planlayıcı
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Hedefinize ulaşmak için gereken aylık yatırımı hesaplayın</p>
          </div>
        </div>

        {/* Mod seçimi */}
        <div className="flex bg-gray-900 border border-gray-800 rounded-xl p-1 mb-5">
          <button
            onClick={() => setMod("hedef")}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${mod === "hedef" ? "bg-orange-600 text-white" : "text-gray-400 hover:text-white"}`}
          >
            🎯 Hedef Tutar Belirle
          </button>
          <button
            onClick={() => setMod("gelir")}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${mod === "gelir" ? "bg-orange-600 text-white" : "text-gray-400 hover:text-white"}`}
          >
            💰 Aylık Gelir Hedefle
          </button>
        </div>

        {/* Parametreler */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          <h2 className="text-white font-medium mb-4">Bilgileriniz</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Mevcut Yaşınız</label>
              <input type="number" value={mevcutYas} onChange={e => setMevcutYas(e.target.value)} min={18} max={80}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600" />
            </div>
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Emeklilik Yaşı</label>
              <input type="number" value={emeklilikYasi} onChange={e => setEmeklilikYasi(e.target.value)} min={40} max={90}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600" />
            </div>
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Mevcut Birikim (₺)</label>
              <input type="number" value={mevcutBirikim} onChange={e => setMevcutBirikim(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600" />
            </div>
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Beklenen Yıllık Getiri %</label>
              <input type="number" value={yillikGetiri} onChange={e => setYillikGetiri(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600" />
            </div>
          </div>

          {mod === "hedef" ? (
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Hedef Birikim (₺)</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {[1_000_000, 5_000_000, 10_000_000, 50_000_000].map(v => (
                  <button key={v} onClick={() => setHedefTutar(v.toString())}
                    className={`px-3 py-1 rounded-full text-xs transition-colors ${hedefTutar === v.toString() ? "bg-orange-600 text-white" : "bg-gray-800 text-gray-400 hover:text-white"}`}>
                    {formatPara(v)}
                  </button>
                ))}
              </div>
              <input type="number" value={hedefTutar} onChange={e => setHedefTutar(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600" />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-gray-500 text-xs block mb-1.5">İstenen Aylık Gelir (₺)</label>
                <input type="number" value={aylikGelir} onChange={e => setAylikGelir(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600" />
              </div>
              <div>
                <label className="text-gray-500 text-xs block mb-1.5">Emeklilik Süresi (Yıl)</label>
                <input type="number" value={emeklilikSuresi} onChange={e => setEmeklilikSuresi(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-600" />
              </div>
            </div>
          )}
        </div>

        {/* Ana sonuç */}
        <div className="bg-gradient-to-r from-orange-900/30 to-amber-900/20 border border-orange-800 rounded-xl p-5 mb-5">
          <p className="text-orange-300 text-sm mb-1">Gereken Aylık Yatırım</p>
          <p className="text-4xl font-bold text-white mb-1">{formatPara(sonuc.aylikYatirim)}</p>
          <p className="text-gray-400 text-sm">
            {sonuc.yil} yılda {formatPara(sonuc.hedef)} biriktirebilirsiniz
          </p>
          {sonuc.aylikYatirim <= 0 && (
            <p className="text-green-400 text-sm mt-1">🎉 Mevcut birikimiz hedefe ulaşmaya yeterli!</p>
          )}
        </div>

        {/* Özet kartlar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {[
            { label: "Hedef Tutar", deger: formatPara(sonuc.hedef), renk: "text-orange-400" },
            { label: "Süre", deger: `${sonuc.yil} yıl`, renk: "text-white" },
            { label: "Toplam Yatırılan", deger: formatPara(sonuc.toplamYatirilan), renk: "text-blue-400" },
            { label: "Faiz Kazancı", deger: formatPara(Math.max(0, sonuc.toplamFaiz)), renk: "text-green-400" },
          ].map(({ label, deger, renk }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-500 text-xs mb-1">{label}</p>
              <p className={`text-lg font-bold ${renk}`}>{deger}</p>
            </div>
          ))}
        </div>

        {/* Büyüme grafiği */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          <h2 className="text-white font-medium mb-4">Birikim Büyüme Grafiği</h2>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={sonuc.grafik}>
              <defs>
                <linearGradient id="degerGradEm" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="yatiGradEm" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="yas" tick={{ fill: "#6b7280", fontSize: 11 }} tickFormatter={v => `${v} yaş`} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} tickFormatter={v => formatPara(v)} width={80} />
              <Tooltip
                contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                formatter={(v: any, name?: string | number) => [formatPara(v), name === "deger" ? "Birikim Değeri" : "Yatırılan"]}
                labelFormatter={v => `${v} yaş`}
              />
              <Legend formatter={v => v === "deger" ? "Birikim Değeri" : "Yatırılan"} />
              <ReferenceLine x={parseInt(emeklilikYasi) || 65} stroke="#f97316" strokeDasharray="4 4" label={{ value: "Emeklilik", fill: "#f97316", fontSize: 11 }} />
              <Area type="monotone" dataKey="yatirilan" stroke="#3b82f6" strokeWidth={2} fill="url(#yatiGradEm)" dot={false} />
              <Area type="monotone" dataKey="deger" stroke="#f97316" strokeWidth={2} fill="url(#degerGradEm)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* 3 Senaryo */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
          <h2 className="text-white font-medium mb-4">Getiri Senaryoları</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {senaryolar.map(s => (
              <div key={s.label} className={`bg-gray-800/50 border ${s.border} rounded-xl p-4`}>
                <p className={`font-semibold mb-1 ${s.renk}`}>{s.label}</p>
                <p className="text-gray-500 text-xs mb-2">Yıllık %{s.getiri} getiri</p>
                <p className="text-gray-400 text-xs mb-0.5">Aylık Yatırım</p>
                <p className="text-white font-bold text-lg">{formatPara(s.aylik)}</p>
                <p className="text-gray-500 text-xs mt-1">Hedef: {formatPara(s.hedef)}</p>
              </div>
            ))}
          </div>
          <p className="text-gray-700 text-xs mt-4 text-center">Bilgilendirme amaçlıdır. Gerçek getiriler farklılık gösterebilir.</p>
        </div>
      </div>
    </div>
  )
}
