"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { ArrowLeft, Plus, Trash2, Wallet, RefreshCw, TrendingUp, TrendingDown } from "lucide-react"

interface Pozisyon {
  id: string
  kod: string
  unvan: string
  adet: number
  maliyetFiyat: number
  alimTarihi: string
}

interface PozisyonDetay extends Pozisyon {
  guncelFiyat: number | null
  guncelDeger: number | null
  karZarar: number | null
  karZararYuzde: number | null
}

function formatPara(v: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(v)
}

const DEPO_ANAHTAR = "portfoy_takip_v1"

export default function PortfoyTakip() {
  const [pozisyonlar, setPozisyonlar] = useState<Pozisyon[]>([])
  const [detaylar, setDetaylar] = useState<Record<string, PozisyonDetay>>({})
  const [yukleniyor, setYukleniyor] = useState(false)
  const [form, setForm] = useState({ kod: "", adet: "", maliyet: "", tarih: "" })
  const [formAcik, setFormAcik] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [fontip] = useState("YAT")

  useEffect(() => {
    const kayitli = localStorage.getItem(DEPO_ANAHTAR)
    if (kayitli) setPozisyonlar(JSON.parse(kayitli))
  }, [])

  const kaydet = (yeniPoz: Pozisyon[]) => {
    setPozisyonlar(yeniPoz)
    localStorage.setItem(DEPO_ANAHTAR, JSON.stringify(yeniPoz))
  }

  const pozisyonEkle = async () => {
    const kod = form.kod.trim().toUpperCase()
    if (!kod || !form.adet || !form.maliyet) { setHata("Tüm alanları doldurun"); return }
    setHata(null)

    // Fon adını çek
    let unvan = kod
    try {
      const res = await fetch(`/api/tefas/fon/${kod}?fontip=${fontip}&gun=7`)
      const json = await res.json()
      if (json.veriler?.[0]) unvan = json.veriler[0].FONUNVAN
    } catch {}

    const yeni: Pozisyon = {
      id: Date.now().toString(),
      kod,
      unvan,
      adet: parseFloat(form.adet),
      maliyetFiyat: parseFloat(form.maliyet),
      alimTarihi: form.tarih || new Date().toISOString().split("T")[0],
    }
    kaydet([...pozisyonlar, yeni])
    setForm({ kod: "", adet: "", maliyet: "", tarih: "" })
    setFormAcik(false)
  }

  const pozisyonSil = (id: string) => kaydet(pozisyonlar.filter(p => p.id !== id))

  const guncelFiyatlariCek = async () => {
    if (!pozisyonlar.length) return
    setYukleniyor(true)
    try {
      const res = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
      const json = await res.json()
      const tumFonlar: any[] = json.data || []
      const yeniDetaylar: Record<string, PozisyonDetay> = {}
      for (const poz of pozisyonlar) {
        const fon = tumFonlar.find(f => f.kod === poz.kod)
        const guncelFiyat = fon?.sonFiyat ?? null
        const guncelDeger = guncelFiyat !== null ? guncelFiyat * poz.adet : null
        const maliyet = poz.maliyetFiyat * poz.adet
        const karZarar = guncelDeger !== null ? guncelDeger - maliyet : null
        const karZararYuzde = karZarar !== null ? (karZarar / maliyet) * 100 : null
        yeniDetaylar[poz.id] = { ...poz, guncelFiyat, guncelDeger, karZarar, karZararYuzde }
      }
      setDetaylar(yeniDetaylar)
    } catch (e: any) {
      setHata(e.message)
    } finally {
      setYukleniyor(false)
    }
  }

  useEffect(() => {
    if (pozisyonlar.length > 0) guncelFiyatlariCek()
  }, [pozisyonlar.length])

  const ozet = Object.values(detaylar).reduce(
    (acc, d) => ({
      toplamMaliyet: acc.toplamMaliyet + d.maliyetFiyat * d.adet,
      toplamDeger: acc.toplamDeger + (d.guncelDeger ?? d.maliyetFiyat * d.adet),
    }),
    { toplamMaliyet: 0, toplamDeger: 0 }
  )
  const toplamKarZarar = ozet.toplamDeger - ozet.toplamMaliyet
  const toplamKarZararYuzde = ozet.toplamMaliyet > 0 ? (toplamKarZarar / ozet.toplamMaliyet) * 100 : 0

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Wallet size={20} className="text-emerald-400 shrink-0" /> Portföy Takibi
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Gerçek alımlarınızı takip edin, kar/zarar hesaplayın</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={guncelFiyatlariCek}
              disabled={yukleniyor || !pozisyonlar.length}
              className="flex items-center gap-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 text-gray-300 px-3 py-2 rounded-lg text-sm transition-colors"
            >
              <RefreshCw size={13} className={yukleniyor ? "animate-spin" : ""} /> Güncelle
            </button>
            <button
              onClick={() => setFormAcik(!formAcik)}
              className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              <Plus size={14} /> Pozisyon Ekle
            </button>
          </div>
        </div>

        {/* Özet kartları */}
        {pozisyonlar.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-500 text-xs mb-1">Toplam Maliyet</p>
              <p className="text-xl font-bold text-white">{formatPara(ozet.toplamMaliyet)}</p>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <p className="text-gray-500 text-xs mb-1">Güncel Değer</p>
              <p className="text-xl font-bold text-white">{formatPara(ozet.toplamDeger)}</p>
            </div>
            <div className={`bg-gray-900 border rounded-xl p-4 ${toplamKarZarar >= 0 ? "border-green-800" : "border-red-800"}`}>
              <p className="text-gray-500 text-xs mb-1">Toplam K/Z</p>
              <p className={`text-xl font-bold ${toplamKarZarar >= 0 ? "text-green-400" : "text-red-400"}`}>
                {toplamKarZarar >= 0 ? "+" : ""}{formatPara(toplamKarZarar)}
              </p>
              <p className={`text-sm ${toplamKarZarar >= 0 ? "text-green-500" : "text-red-500"}`}>
                {toplamKarZararYuzde >= 0 ? "+" : ""}{toplamKarZararYuzde.toFixed(2)}%
              </p>
            </div>
          </div>
        )}

        {/* Form */}
        {formAcik && (
          <div className="bg-gray-900 border border-emerald-800 rounded-xl p-4 mb-4">
            <h3 className="text-white font-medium mb-3">Yeni Pozisyon</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
              <div>
                <label className="text-gray-500 text-xs block mb-1">Fon Kodu</label>
                <input type="text" value={form.kod} onChange={e => setForm(f => ({ ...f, kod: e.target.value.toUpperCase() }))}
                  placeholder="AAK" maxLength={6}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-emerald-600" />
              </div>
              <div>
                <label className="text-gray-500 text-xs block mb-1">Pay Adedi</label>
                <input type="number" value={form.adet} onChange={e => setForm(f => ({ ...f, adet: e.target.value }))}
                  placeholder="1000"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600" />
              </div>
              <div>
                <label className="text-gray-500 text-xs block mb-1">Alım Fiyatı (₺)</label>
                <input type="number" value={form.maliyet} onChange={e => setForm(f => ({ ...f, maliyet: e.target.value }))}
                  placeholder="0.123456"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600" />
              </div>
              <div>
                <label className="text-gray-500 text-xs block mb-1">Alım Tarihi</label>
                <input type="date" value={form.tarih} onChange={e => setForm(f => ({ ...f, tarih: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600" />
              </div>
            </div>
            {hata && <p className="text-red-400 text-xs mb-2">{hata}</p>}
            <div className="flex gap-2">
              <button onClick={pozisyonEkle} className="bg-emerald-700 hover:bg-emerald-600 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors">Ekle</button>
              <button onClick={() => setFormAcik(false)} className="bg-gray-700 hover:bg-gray-600 text-gray-300 px-4 py-2 rounded-lg text-sm transition-colors">İptal</button>
            </div>
          </div>
        )}

        {/* Pozisyon listesi */}
        {pozisyonlar.length === 0 ? (
          <div className="text-center py-20 text-gray-600">
            <Wallet size={40} className="mx-auto mb-3 opacity-30" />
            <p className="text-lg mb-1">Portföy boş</p>
            <p className="text-sm">Yukarıdan fon alımlarınızı ekleyin</p>
          </div>
        ) : (
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-800 text-gray-400 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Fon</th>
                  <th className="px-4 py-3 text-right">Adet</th>
                  <th className="px-4 py-3 text-right">Maliyet</th>
                  <th className="px-4 py-3 text-right">Güncel</th>
                  <th className="px-4 py-3 text-right">K/Z</th>
                  <th className="px-4 py-3 text-right">K/Z %</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {pozisyonlar.map(poz => {
                  const d = detaylar[poz.id]
                  const kz = d?.karZarar ?? null
                  const kzPct = d?.karZararYuzde ?? null
                  return (
                    <tr key={poz.id} className="border-t border-gray-800">
                      <td className="px-4 py-3">
                        <Link href={`/fon/${poz.kod}`} className="font-mono font-bold text-blue-400 hover:underline">{poz.kod}</Link>
                        <span className="text-gray-500 text-xs ml-2 block">{poz.unvan.substring(0, 35)}</span>
                        <span className="text-gray-600 text-xs">{poz.alimTarihi}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-gray-300">{poz.adet.toLocaleString("tr-TR")}</td>
                      <td className="px-4 py-3 text-right font-mono text-gray-300 text-xs">
                        <div>{formatPara(poz.maliyetFiyat)}</div>
                        <div className="text-gray-500">{formatPara(poz.maliyetFiyat * poz.adet)}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs">
                        {d?.guncelFiyat ? (
                          <>
                            <div className="text-white">{formatPara(d.guncelFiyat)}</div>
                            <div className="text-gray-400">{formatPara(d.guncelDeger!)}</div>
                          </>
                        ) : <span className="text-gray-600">—</span>}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono text-xs ${kz !== null ? (kz >= 0 ? "text-green-400" : "text-red-400") : "text-gray-600"}`}>
                        {kz !== null ? `${kz >= 0 ? "+" : ""}${formatPara(kz)}` : "—"}
                      </td>
                      <td className={`px-4 py-3 text-right font-bold text-sm ${kzPct !== null ? (kzPct >= 0 ? "text-green-400" : "text-red-400") : "text-gray-600"}`}>
                        {kzPct !== null ? (
                          <span className="flex items-center justify-end gap-1">
                            {kzPct >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {kzPct >= 0 ? "+" : ""}{kzPct.toFixed(2)}%
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => pozisyonSil(poz.id)} className="text-gray-600 hover:text-red-400 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            </div>
          </div>
        )}
        <p className="text-gray-700 text-xs text-center mt-4">Veriler tarayıcınızda saklanır, sunucuya gönderilmez.</p>
      </div>
    </div>
  )
}
