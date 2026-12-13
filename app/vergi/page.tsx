"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, Receipt, Info, RefreshCw } from "lucide-react"

function formatPara(v: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(v)
}

type FonKategori = "hisse_yogun" | "diger_yat" | "emeklilik" | "para_piyasasi"

const KATEGORI_BILGI: Record<FonKategori, { label: string; stopaj: number; aciklama: string; renk: string }> = {
  hisse_yogun: {
    label: "Hisse Senedi Yoğun Fon (>%51 hisse)",
    stopaj: 0,
    aciklama: "Portföyünün en az %51'i BIST hisselerinden oluşan fonlar stopaj vergisinden muaftır.",
    renk: "text-green-400",
  },
  diger_yat: {
    label: "Diğer Yatırım Fonu",
    stopaj: 17.5,
    aciklama: "Hisse yoğun olmayan fonlarda kazanç üzerinden %17,5 stopaj uygulanır (09.07.2025 sonrası alınan paylar; öncesinde alınanlarda %10-15).",
    renk: "text-yellow-400",
  },
  emeklilik: {
    label: "Bireysel Emeklilik Fonu (BES)",
    stopaj: 5,
    aciklama: "BES fonlarında 10 yıl sistemde kalınıp 56 yaş sonrası ayrılmada %5 stopaj. Diğer durumlarda %15.",
    renk: "text-orange-400",
  },
  para_piyasasi: {
    label: "Para Piyasası Fonu",
    stopaj: 17.5,
    aciklama: "Para piyasası ve kısa vadeli borçlanma araçları fonlarında %17,5 stopaj uygulanır (09.07.2025 sonrası alınan paylar).",
    renk: "text-blue-400",
  },
}

export default function VergiHesaplama() {
  const [kategori, setKategori] = useState<FonKategori>("diger_yat")
  const [alimFiyat, setAlimFiyat] = useState("")
  const [satimFiyat, setSatimFiyat] = useState("")
  const [adet, setAdet] = useState("")
  const [fonKod, setFonKod] = useState("")
  const [fonYukleniyor, setFonYukleniyor] = useState(false)
  const [fonHata, setFonHata] = useState<string | null>(null)
  const [fonBilgi, setFonBilgi] = useState<{ unvan: string; fiyat: number } | null>(null)

  const fonFiyatCek = async () => {
    const kod = fonKod.trim().toUpperCase()
    if (!kod) return
    setFonYukleniyor(true)
    setFonHata(null)
    try {
      const res = await fetch(`/api/tefas/fon/${kod}?fontip=YAT&gun=7`)
      const json = await res.json()
      const son = json.veriler?.[json.veriler.length - 1]
      if (!son) throw new Error("Fon bulunamadı")
      setFonBilgi({ unvan: son.FONUNVAN, fiyat: son.FIYAT })
      setSatimFiyat(son.FIYAT.toFixed(6))
    } catch (e: any) {
      setFonHata(e.message)
    } finally {
      setFonYukleniyor(false)
    }
  }

  const sonuc = useMemo(() => {
    const al = parseFloat(alimFiyat)
    const sat = parseFloat(satimFiyat)
    const ad = parseFloat(adet)
    if (!al || !sat || !ad || al <= 0 || sat <= 0 || ad <= 0) return null

    const alimToplam = al * ad
    const satimToplam = sat * ad
    const brutKazanc = satimToplam - alimToplam
    const stopajOrani = KATEGORI_BILGI[kategori].stopaj / 100
    const stopajTutar = brutKazanc > 0 ? brutKazanc * stopajOrani : 0
    const netKazanc = brutKazanc - stopajTutar
    const netGetiriYuzde = alimToplam > 0 ? (netKazanc / alimToplam) * 100 : 0
    const brutGetiriYuzde = alimToplam > 0 ? (brutKazanc / alimToplam) * 100 : 0

    return { alimToplam, satimToplam, brutKazanc, stopajTutar, netKazanc, netGetiriYuzde, brutGetiriYuzde }
  }, [alimFiyat, satimFiyat, adet, kategori])

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-3xl mx-auto px-4 py-6">

        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white"><ArrowLeft size={20} /></Link>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Receipt size={20} className="text-amber-400" /> Vergi Hesaplama
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Fon kazancı üzerinden stopaj vergisini hesaplayın</p>
          </div>
        </div>

        {/* Fon tipi seçimi */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          <h2 className="text-white font-medium mb-3">Fon Kategorisi</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(Object.entries(KATEGORI_BILGI) as [FonKategori, typeof KATEGORI_BILGI[FonKategori]][]).map(([key, info]) => (
              <button
                key={key}
                onClick={() => setKategori(key)}
                className={`text-left px-4 py-3 rounded-xl border text-sm transition-all ${kategori === key ? "border-amber-600 bg-amber-900/20" : "border-gray-700 hover:border-gray-600"}`}
              >
                <div className={`font-medium mb-0.5 ${kategori === key ? "text-white" : "text-gray-300"}`}>{info.label}</div>
                <div className={`text-xs font-bold ${info.renk}`}>
                  {info.stopaj === 0 ? "Stopaj YOK" : `%${info.stopaj} Stopaj`}
                </div>
              </button>
            ))}
          </div>

          {/* Kategori açıklaması */}
          <div className="mt-3 flex gap-2 text-xs text-gray-500 bg-gray-800/50 rounded-lg p-3">
            <Info size={14} className="shrink-0 mt-0.5 text-gray-600" />
            <p>{KATEGORI_BILGI[kategori].aciklama}</p>
          </div>
        </div>

        {/* Giriş alanları */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          <h2 className="text-white font-medium mb-4">İşlem Bilgileri</h2>

          {/* Güncel fiyat çek */}
          <div className="flex gap-2 mb-4">
            <input
              type="text"
              value={fonKod}
              onChange={e => setFonKod(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === "Enter" && fonFiyatCek()}
              placeholder="Fon kodu ile güncel fiyat çek (örn: AAK)"
              maxLength={6}
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-amber-600 placeholder-gray-600"
            />
            <button
              onClick={fonFiyatCek}
              disabled={fonYukleniyor || !fonKod}
              className="bg-amber-700 hover:bg-amber-600 disabled:opacity-40 text-white px-4 py-2 rounded-lg text-sm transition-colors"
            >
              {fonYukleniyor ? <RefreshCw size={14} className="animate-spin" /> : "Fiyat Al"}
            </button>
          </div>
          {fonBilgi && <p className="text-amber-400 text-xs mb-4">✓ {fonBilgi.unvan.substring(0, 55)} · Güncel: ₺{fonBilgi.fiyat.toFixed(6)}</p>}
          {fonHata && <p className="text-red-400 text-xs mb-4">{fonHata}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Alım Fiyatı (₺/pay)</label>
              <input
                type="number"
                value={alimFiyat}
                onChange={e => setAlimFiyat(e.target.value)}
                placeholder="0.000000"
                step="0.000001"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-amber-600"
              />
            </div>
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Satım Fiyatı (₺/pay)</label>
              <input
                type="number"
                value={satimFiyat}
                onChange={e => setSatimFiyat(e.target.value)}
                placeholder="0.000000"
                step="0.000001"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-amber-600"
              />
            </div>
            <div>
              <label className="text-gray-500 text-xs block mb-1.5">Pay Adedi</label>
              <input
                type="number"
                value={adet}
                onChange={e => setAdet(e.target.value)}
                placeholder="1000"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-600"
              />
            </div>
          </div>
        </div>

        {/* Sonuçlar */}
        {sonuc && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
              {[
                { label: "Alım Tutarı", deger: formatPara(sonuc.alimToplam), renk: "text-white" },
                { label: "Satım Tutarı", deger: formatPara(sonuc.satimToplam), renk: "text-white" },
                { label: "Brüt Kazanç", deger: formatPara(sonuc.brutKazanc), renk: sonuc.brutKazanc >= 0 ? "text-green-400" : "text-red-400" },
                { label: `Stopaj (%${KATEGORI_BILGI[kategori].stopaj})`, deger: formatPara(sonuc.stopajTutar), renk: "text-amber-400" },
                { label: "Net Kazanç", deger: formatPara(sonuc.netKazanc), renk: sonuc.netKazanc >= 0 ? "text-green-400" : "text-red-400" },
                { label: "Net Getiri", deger: `%${sonuc.netGetiriYuzde.toFixed(2)}`, renk: sonuc.netGetiriYuzde >= 0 ? "text-green-400" : "text-red-400" },
              ].map(({ label, deger, renk }) => (
                <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                  <p className="text-gray-500 text-xs mb-1">{label}</p>
                  <p className={`text-lg font-bold ${renk}`}>{deger}</p>
                </div>
              ))}
            </div>

            {/* Görsel dağılım */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
              <h2 className="text-white font-medium mb-4">Kazanç Dağılımı</h2>

              {sonuc.brutKazanc > 0 ? (
                <>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex-1 h-8 bg-gray-800 rounded-lg overflow-hidden flex">
                      <div
                        className="h-full bg-green-500 flex items-center justify-center text-xs font-bold text-white"
                        style={{ width: `${(sonuc.netKazanc / sonuc.brutKazanc) * 100}%` }}
                      >
                        Net
                      </div>
                      {sonuc.stopajTutar > 0 && (
                        <div
                          className="h-full bg-amber-500 flex items-center justify-center text-xs font-bold text-white"
                          style={{ width: `${(sonuc.stopajTutar / sonuc.brutKazanc) * 100}%` }}
                        >
                          Stopaj
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-4 text-xs text-gray-500">
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-green-500 inline-block" /> Net kazanç: {formatPara(sonuc.netKazanc)} (%{((sonuc.netKazanc / sonuc.brutKazanc) * 100).toFixed(1)})</span>
                    {sonuc.stopajTutar > 0 && (
                      <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-500 inline-block" /> Stopaj: {formatPara(sonuc.stopajTutar)} (%{((sonuc.stopajTutar / sonuc.brutKazanc) * 100).toFixed(1)})</span>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-center py-6">
                  <p className={`text-lg font-bold ${sonuc.brutKazanc < 0 ? "text-red-400" : "text-gray-400"}`}>
                    {sonuc.brutKazanc < 0 ? "Zarar durumunda stopaj uygulanmaz." : "Kazanç yok, stopaj hesaplanamaz."}
                  </p>
                </div>
              )}

              {/* Özet satırı */}
              <div className="mt-4 pt-4 border-t border-gray-800 text-sm text-gray-400">
                <p>
                  {formatPara(sonuc.alimToplam)} alım →
                  <span className={sonuc.brutKazanc >= 0 ? " text-green-400" : " text-red-400"}> {formatPara(sonuc.brutKazanc)} brüt kazanç</span>
                  {sonuc.stopajTutar > 0 && <span className="text-amber-400"> − {formatPara(sonuc.stopajTutar)} stopaj</span>}
                  {" = "}
                  <span className={sonuc.netKazanc >= 0 ? "text-green-400 font-bold" : "text-red-400 font-bold"}>{formatPara(sonuc.netKazanc)} net kazanç</span>
                </p>
              </div>
            </div>

            {/* Yasal not */}
            <p className="text-gray-700 text-xs mt-4 text-center">
              Bu hesaplama bilgilendirme amaçlıdır. Vergi mevzuatı değişebilir; kesin bilgi için mali müşavirinize danışın.
            </p>
          </>
        )}

        {!sonuc && (alimFiyat || satimFiyat || adet) && (
          <div className="text-center py-6 text-gray-600 text-sm">Tüm alanları doldurun</div>
        )}

      </div>
    </div>
  )
}
