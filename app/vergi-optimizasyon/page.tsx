"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, RefreshCw, Receipt, Lightbulb, TrendingDown, TrendingUp, Wallet } from "lucide-react"
import {
  VergiKategori,
  VergiPozisyon,
  KATEGORI_LABEL,
  kategoriTahmin,
  pozisyonVergiHesapla,
  mahsupHesapla,
} from "@/lib/vergi"

interface Pozisyon {
  id: string
  kod: string
  unvan: string
  adet: number
  maliyetFiyat: number
  alimTarihi: string
}

// Portföy Takip sayfasıyla aynı yerel depo — kullanıcının gerçek alımları.
const DEPO_ANAHTAR = "portfoy_takip_v1"

function formatPara(v: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(v)
}

const KATEGORILER: VergiKategori[] = ["hisse_yogun", "diger", "para_piyasasi"]

export default function VergiOptimizasyon() {
  const [pozisyonlar, setPozisyonlar] = useState<Pozisyon[]>([])
  const [fiyatlar, setFiyatlar] = useState<Record<string, number>>({})
  const [kategoriSecim, setKategoriSecim] = useState<Record<string, VergiKategori>>({})
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [yuklendi, setYuklendi] = useState(false)

  useEffect(() => {
    const kayitli = localStorage.getItem(DEPO_ANAHTAR)
    const liste: Pozisyon[] = kayitli ? JSON.parse(kayitli) : []
    setPozisyonlar(liste)
    // Her pozisyon için ünvandan kategori tahmini (kullanıcı sonra değiştirebilir).
    setKategoriSecim(Object.fromEntries(liste.map((p) => [p.id, kategoriTahmin(p.unvan)])))
    setYuklendi(true)
  }, [])

  const fiyatlariCek = async () => {
    if (!pozisyonlar.length) return
    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch("/api/tefas/analiz?fontip=YAT")
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      const harita: Record<string, number> = {}
      for (const f of json.data as { kod: string; sonFiyat: number }[]) {
        harita[f.kod] = f.sonFiyat
      }
      setFiyatlar(harita)
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Güncel fiyatlar alınamadı")
    } finally {
      setYukleniyor(false)
    }
  }

  useEffect(() => {
    if (pozisyonlar.length > 0) fiyatlariCek()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pozisyonlar.length])

  const { hesaplar, mahsup, fiyatsiz } = useMemo(() => {
    const fiyatsiz: Pozisyon[] = []
    const girdiler: VergiPozisyon[] = []
    for (const p of pozisyonlar) {
      const guncelFiyat = fiyatlar[p.kod]
      if (guncelFiyat == null) {
        fiyatsiz.push(p)
        continue
      }
      girdiler.push({
        id: p.id,
        kod: p.kod,
        unvan: p.unvan,
        adet: p.adet,
        maliyetFiyat: p.maliyetFiyat,
        guncelFiyat,
        kategori: kategoriSecim[p.id] ?? kategoriTahmin(p.unvan),
      })
    }
    const hesaplar = girdiler.map(pozisyonVergiHesapla)
    return { hesaplar, mahsup: mahsupHesapla(hesaplar), fiyatsiz }
  }, [pozisyonlar, fiyatlar, kategoriSecim])

  const toplam = useMemo(() => {
    const brutKZ = hesaplar.reduce((s, h) => s + h.karZarar, 0)
    const stopaj = hesaplar.reduce((s, h) => s + h.satistaStopaj, 0)
    const netKZ = hesaplar.reduce((s, h) => s + h.netKarZarar, 0)
    return { brutKZ, stopaj, netKZ }
  }, [hesaplar])

  // ─── Boş durumlar ────────────────────────────────────────────────
  if (yuklendi && pozisyonlar.length === 0) {
    return (
      <div className="min-h-screen bg-gray-950 text-gray-100">
        <div className="max-w-3xl mx-auto px-4 py-8">
          <BaslikSatiri yukleniyor={false} fiyatlariCek={fiyatlariCek} gizleYenile />
          <div className="text-center py-20 text-gray-600">
            <Wallet size={40} className="mx-auto mb-3 opacity-30" />
            <p className="text-lg mb-1">Portföyünüz boş</p>
            <p className="text-sm mb-5">Vergi optimizasyonu için önce gerçek alımlarınızı ekleyin.</p>
            <Link href="/portfoy-takip" className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              <Wallet size={14} /> Portföy Takibe Git
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <BaslikSatiri yukleniyor={yukleniyor} fiyatlariCek={fiyatlariCek} />

        {hata && (
          <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 text-red-400 text-sm mb-4">{hata}</div>
        )}

        {/* Manşet aksiyon: zarar mahsubu fırsatı */}
        {mahsup.tasarruf > 0.5 && (
          <div className="bg-gradient-to-br from-emerald-900/40 to-gray-900 border border-emerald-700 rounded-xl p-5 mb-5">
            <div className="flex items-start gap-3">
              <Lightbulb size={22} className="text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h2 className="text-white font-bold text-lg">
                  Zarar mahsubuyla ~{formatPara(mahsup.tasarruf)} stopaj kurtarabilirsin
                </h2>
                <p className="text-gray-300 text-sm mt-1">
                  Zarardaki fonlardan <span className="text-red-300 font-medium">{formatPara(mahsup.mahsupTutari)}</span> zararı realize edip,
                  vergiye tabi <span className="text-green-300 font-medium">{formatPara(mahsup.vergiyeTabiKazanc)}</span> kazancınla
                  aynı yıl içinde mahsup edersen ödeyeceğin stopaj
                  {" "}<span className="text-gray-400 line-through">{formatPara(mahsup.mahsupsuzStopaj)}</span>{" "}
                  yerine <span className="text-emerald-300 font-bold">{formatPara(mahsup.mahsupluStopaj)}</span> olur.
                </p>

                <div className="grid sm:grid-cols-2 gap-3 mt-4">
                  <div>
                    <p className="text-red-400 text-xs font-semibold mb-1.5 flex items-center gap-1"><TrendingDown size={12} /> Satılabilecek zararlılar</p>
                    <div className="space-y-1">
                      {mahsup.zararlilar.map((z) => (
                        <div key={z.id} className="flex justify-between text-sm bg-gray-900/60 rounded px-2.5 py-1.5">
                          <span className="font-mono font-bold text-blue-400">{z.kod}</span>
                          <span className="text-red-400 font-mono">{formatPara(z.karZarar)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-green-400 text-xs font-semibold mb-1.5 flex items-center gap-1"><TrendingUp size={12} /> Mahsup edilecek kazançlılar</p>
                    <div className="space-y-1">
                      {mahsup.kazandiranlar.map((k) => (
                        <div key={k.id} className="flex justify-between text-sm bg-gray-900/60 rounded px-2.5 py-1.5">
                          <span className="font-mono font-bold text-blue-400">{k.kod}</span>
                          <span className="text-green-400 font-mono">+{formatPara(k.karZarar)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Özet kartları */}
        {hesaplar.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <Kart label="Toplam Brüt K/Z" deger={formatPara(toplam.brutKZ)} renk={toplam.brutKZ >= 0 ? "text-green-400" : "text-red-400"} />
            <Kart label="Bugün Satışta Stopaj" deger={formatPara(toplam.stopaj)} renk="text-amber-400" />
            <Kart label="Mahsupla Tasarruf" deger={formatPara(mahsup.tasarruf)} renk="text-emerald-400" vurgu />
            <Kart label="Net K/Z (stopaj sonrası)" deger={formatPara(toplam.netKZ)} renk={toplam.netKZ >= 0 ? "text-green-400" : "text-red-400"} />
          </div>
        )}

        {/* Pozisyon tablosu */}
        {hesaplar.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-800 text-gray-400 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 text-left">Fon</th>
                    <th className="px-4 py-3 text-left">Vergi Kategorisi</th>
                    <th className="px-4 py-3 text-right">Güncel Değer</th>
                    <th className="px-4 py-3 text-right">Brüt K/Z</th>
                    <th className="px-4 py-3 text-right">Satışta Stopaj</th>
                    <th className="px-4 py-3 text-right">Net K/Z</th>
                  </tr>
                </thead>
                <tbody>
                  {hesaplar.map((h) => (
                    <tr key={h.id} className="border-t border-gray-800">
                      <td className="px-4 py-3">
                        <Link href={`/fon/${h.kod}`} className="font-mono font-bold text-blue-400 hover:underline">{h.kod}</Link>
                        <span className="text-gray-500 text-xs block">{h.unvan.substring(0, 32)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={h.kategori}
                          onChange={(e) => setKategoriSecim((s) => ({ ...s, [h.id]: e.target.value as VergiKategori }))}
                          className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-amber-600"
                        >
                          {KATEGORILER.map((k) => (
                            <option key={k} value={k}>{KATEGORI_LABEL[k]}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-gray-300 text-xs">{formatPara(h.guncelDeger)}</td>
                      <td className={`px-4 py-3 text-right font-mono text-xs ${h.karZarar >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {h.karZarar >= 0 ? "+" : ""}{formatPara(h.karZarar)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-amber-400">
                        {h.satistaStopaj > 0 ? `−${formatPara(h.satistaStopaj)}` : "—"}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono text-xs font-bold ${h.netKarZarar >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {h.netKarZarar >= 0 ? "+" : ""}{formatPara(h.netKarZarar)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {fiyatsiz.length > 0 && (
          <p className="text-gray-600 text-xs mt-3">
            Güncel fiyatı bulunamayan {fiyatsiz.length} pozisyon hesaba katılmadı: {fiyatsiz.map((p) => p.kod).join(", ")}
          </p>
        )}

        <p className="text-gray-700 text-xs mt-4 text-center">
          Kategori tahmini fon ünvanından yapılır; doğruluğu için gerektiğinde elle düzeltin. Mahsup, aynı yıl içinde
          vergiye tabi fon zararının yine vergiye tabi fon kazancından düşülebildiği varsayımıyla hesaplanır.
          Bilgilendirme amaçlıdır; kesin bilgi için mali müşavirinize danışın.
        </p>
      </div>
    </div>
  )
}

function BaslikSatiri({ yukleniyor, fiyatlariCek, gizleYenile }: { yukleniyor: boolean; fiyatlariCek: () => void; gizleYenile?: boolean }) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-3">
        <Link href="/" className="text-gray-400 hover:text-white transition-colors"><ArrowLeft size={20} /></Link>
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Receipt size={20} className="text-amber-400" /> Vergi Optimizasyonu
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Gerçek portföyünüzde stopaj yükü ve zarar mahsubu fırsatı</p>
        </div>
      </div>
      {!gizleYenile && (
        <button
          onClick={fiyatlariCek}
          disabled={yukleniyor}
          className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
        >
          <RefreshCw size={14} className={yukleniyor ? "animate-spin" : ""} /> Yenile
        </button>
      )}
    </div>
  )
}

function Kart({ label, deger, renk, vurgu }: { label: string; deger: string; renk: string; vurgu?: boolean }) {
  return (
    <div className={`bg-gray-900 border rounded-xl p-4 ${vurgu ? "border-emerald-700" : "border-gray-800"}`}>
      <p className="text-gray-500 text-xs mb-1">{label}</p>
      <p className={`text-lg font-bold ${renk}`}>{deger}</p>
    </div>
  )
}
