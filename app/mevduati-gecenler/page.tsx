"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, PiggyBank, RefreshCw, AlertTriangle } from "lucide-react"
import { FonAnaliz } from "@/lib/types"
import { EnflasyonDonem } from "@/lib/enflasyon"
import {
  ASGARI_GECEN_DONEM, DONEMLER, MEVDUAT_STOPAJ, MevduatKiyas, mevduatKiyasla, netGetiri,
} from "@/lib/mevduat"

type Siralama = "riskAyarli" | "fark1Y" | "gecen"
type VolSiniri = "hepsi" | "10" | "20" | "30"

interface Satir {
  fon: FonAnaliz
  kiyas: MevduatKiyas
}

function yuzde(v: number | null, isaret = false): string {
  if (v == null) return "—"
  const s = isaret && v > 0 ? "+" : ""
  return `${s}${v.toFixed(1)}%`
}

/** Serbest fonlar yalnızca nitelikli yatırımcılara açıktır (SPK). */
function serbestMi(fon: FonAnaliz): boolean {
  return fon.unvan.toLocaleUpperCase("tr-TR").includes("SERBEST")
}

function renk(v: number | null): string {
  if (v == null) return "text-gray-500"
  return v > 0 ? "text-green-400" : "text-red-400"
}

export default function MevduatiGecenler() {
  const [fonlar, setFonlar] = useState<FonAnaliz[]>([])
  const [mevduat, setMevduat] = useState<EnflasyonDonem | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [siralama, setSiralama] = useState<Siralama>("riskAyarli")
  const [volSiniri, setVolSiniri] = useState<VolSiniri>("hepsi")
  const [tumunuGoster, setTumunuGoster] = useState(false)
  const [serbestDahil, setSerbestDahil] = useState(true)

  const veriCek = async () => {
    setYukleniyor(true)
    setHata(null)
    try {
      const [fRes, mRes] = await Promise.all([
        fetch("/api/tefas/analiz?fontip=YAT"),
        fetch("/api/tefas/mevduat"),
      ])
      if (!fRes.ok || !mRes.ok) throw new Error()
      const [fJson, mJson] = await Promise.all([fRes.json(), mRes.json()])
      setFonlar(fJson.data ?? [])
      setMevduat(mJson.mevduat ?? null)
    } catch {
      setHata("TEFAS verisi alınamadı. Lütfen tekrar deneyin.")
    } finally {
      setYukleniyor(false)
    }
  }

  useEffect(() => { veriCek() }, [])

  const { satirlar, gecenSayisi, hataliSayisi } = useMemo(() => {
    if (!mevduat) return { satirlar: [] as Satir[], gecenSayisi: 0, hataliSayisi: 0 }
    const tumu = fonlar.map((fon) => ({ fon, kiyas: mevduatKiyasla(fon, mevduat) }))
    const hataliSayisi = tumu.filter((s) => s.kiyas.veriHatasi).length
    const gecenler = tumu.filter((s) => s.kiyas.gecti)

    const gorunen = (tumunuGoster
      ? tumu.filter((s) => !s.kiyas.veriHatasi && s.kiyas.donemSayisi >= ASGARI_GECEN_DONEM)
      : gecenler
    ).filter((s) =>
      (volSiniri === "hepsi" || (s.fon.volatilite != null && s.fon.volatilite <= Number(volSiniri))) &&
      (serbestDahil || !serbestMi(s.fon))
    )

    const anahtar = (s: Satir): number => {
      if (siralama === "fark1Y") return s.kiyas.fark["1Y"] ?? -Infinity
      if (siralama === "gecen") return s.kiyas.gecenDonem * 1000 + (s.kiyas.fark["1Y"] ?? 0)
      return s.kiyas.riskAyarli ?? -Infinity
    }
    gorunen.sort((a, b) => anahtar(b) - anahtar(a))
    return { satirlar: gorunen, gecenSayisi: gecenler.length, hataliSayisi }
  }, [fonlar, mevduat, siralama, volSiniri, tumunuGoster, serbestDahil])

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <PiggyBank size={22} className="text-emerald-400" /> Mevduatı Geçen Fonlar
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Vergi sonrası getirisi, 4 dönemin en az {ASGARI_GECEN_DONEM}&apos;ünde TL mevduatı geçen yatırım fonları
            </p>
          </div>
          <button onClick={veriCek} disabled={yukleniyor} className="ml-auto flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={yukleniyor ? "animate-spin" : ""} /> Yenile
          </button>
        </div>

        {hata && (
          <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 mb-4 text-red-400 text-sm">{hata}</div>
        )}

        {yukleniyor ? (
          <div className="flex items-center justify-center py-32">
            <div className="text-center">
              <RefreshCw size={32} className="animate-spin mx-auto text-emerald-500 mb-3" />
              <p className="text-gray-400">TEFAS ve mevduat verileri yükleniyor...</p>
            </div>
          </div>
        ) : mevduat && (
          <>
            {/* Mevduat referansı */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              {DONEMLER.map((d) => {
                const brut = mevduat[d]
                return (
                  <div key={d} className="bg-gray-900 border border-gray-800 rounded-xl p-3">
                    <div className="text-gray-500 text-xs">Mevduat · {d}</div>
                    <div className="text-white font-mono text-lg">{yuzde(brut == null ? null : netGetiri(brut, MEVDUAT_STOPAJ))}</div>
                    <div className="text-gray-500 text-xs">net (brüt {yuzde(brut)})</div>
                  </div>
                )
              })}
            </div>

            {/* Özet + filtreler */}
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <div className="text-sm text-gray-300">
                <span className="text-emerald-400 font-bold">{gecenSayisi}</span> / {fonlar.length} fon geçiyor
              </div>
              {hataliSayisi > 0 && (
                <div className="flex items-center gap-1 text-xs text-amber-400/80" title="Bir dönemde aşırı yüksek/düşük getiri gösteren (fiyat bölünmesi, hatalı kayıt vb.) fonlar kıyas dışı bırakıldı.">
                  <AlertTriangle size={12} /> {hataliSayisi} hatalı veri kıyas dışı
                </div>
              )}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <select value={volSiniri} onChange={(e) => setVolSiniri(e.target.value as VolSiniri)} className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-sm">
                  <option value="hepsi">Tüm risk seviyeleri</option>
                  <option value="10">Volatilite ≤ %10</option>
                  <option value="20">Volatilite ≤ %20</option>
                  <option value="30">Volatilite ≤ %30</option>
                </select>
                <select value={siralama} onChange={(e) => setSiralama(e.target.value as Siralama)} className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-sm">
                  <option value="riskAyarli">Sırala: risk ayarlı fazla getiri</option>
                  <option value="fark1Y">Sırala: 1 yıllık fazla getiri</option>
                  <option value="gecen">Sırala: geçilen dönem sayısı</option>
                </select>
                <label className="flex items-center gap-1.5 text-sm text-gray-400 cursor-pointer" title="Serbest fonlar yalnızca nitelikli yatırımcılara açıktır">
                  <input type="checkbox" checked={serbestDahil} onChange={(e) => setSerbestDahil(e.target.checked)} />
                  Serbest fonlar
                </label>
                <label className="flex items-center gap-1.5 text-sm text-gray-400 cursor-pointer">
                  <input type="checkbox" checked={tumunuGoster} onChange={(e) => setTumunuGoster(e.target.checked)} />
                  Geçemeyenleri de göster
                </label>
              </div>
            </div>

            {/* Liste */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-gray-500 text-xs border-b border-gray-800">
                    <th className="text-left px-4 py-2 font-normal">Fon</th>
                    <th className="text-center px-2 py-2 font-normal">Stopaj</th>
                    <th className="text-center px-2 py-2 font-normal" title="1A / 3A / 6A / 1Y — yeşil: mevduatı geçti">Dönemler</th>
                    <th className="text-right px-2 py-2 font-normal" title="1 yıllık net getiri − mevduat net getirisi">1Y Fazla</th>
                    <th className="text-right px-2 py-2 font-normal">Volatilite</th>
                    <th className="text-right px-2 py-2 font-normal">Maks. Düşüş</th>
                    <th className="text-right px-4 py-2 font-normal" title="1 yıllık fazla getiri ÷ volatilite">Risk Ayarlı</th>
                  </tr>
                </thead>
                <tbody>
                  {satirlar.map(({ fon, kiyas }) => (
                    <tr key={fon.kod} className="border-b border-gray-800/60 hover:bg-gray-800/40">
                      <td className="px-4 py-2.5">
                        <Link href={`/fon/${fon.kod}?fontip=YAT`} className="font-mono font-bold text-blue-400 hover:text-blue-300">{fon.kod}</Link>
                        {serbestMi(fon) && (
                          <span title="Yalnızca nitelikli yatırımcılara açık" className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-900/40 text-amber-300 align-middle">Serbest</span>
                        )}
                        <div className="text-gray-400 text-xs truncate max-w-[18rem]">{fon.unvan}</div>
                      </td>
                      <td className="text-center px-2">
                        <span className={`text-[11px] px-1.5 py-0.5 rounded ${kiyas.stopajOrani === 0 ? "bg-emerald-900/50 text-emerald-300" : "bg-gray-800 text-gray-400"}`}>
                          %{(kiyas.stopajOrani * 100).toLocaleString("tr-TR")}
                        </span>
                      </td>
                      <td className="px-2">
                        <div className="flex justify-center gap-1">
                          {DONEMLER.map((d) => {
                            const f = kiyas.fark[d]
                            return (
                              <span
                                key={d}
                                title={`${d}: ${f == null ? "veri yok" : `${f > 0 ? "+" : ""}${f.toFixed(1)} puan`}`}
                                className={`w-6 text-center text-[10px] rounded py-0.5 ${f == null ? "bg-gray-800 text-gray-600" : f > 0 ? "bg-emerald-800/70 text-emerald-200" : "bg-red-900/60 text-red-300"}`}
                              >
                                {d}
                              </span>
                            )
                          })}
                        </div>
                      </td>
                      <td className={`text-right px-2 font-mono ${renk(kiyas.fark["1Y"])}`}>{yuzde(kiyas.fark["1Y"], true)}</td>
                      <td className="text-right px-2 font-mono text-gray-300">{yuzde(fon.volatilite)}</td>
                      <td className="text-right px-2 font-mono text-red-400/80">{yuzde(fon.maxDrawdown)}</td>
                      <td className={`text-right px-4 font-mono ${renk(kiyas.riskAyarli)}`}>{kiyas.riskAyarli == null ? "—" : kiyas.riskAyarli.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {satirlar.length === 0 && (
                <div className="text-center py-16 text-gray-500 text-sm">Bu filtrelerle mevduatı geçen fon bulunamadı.</div>
              )}
            </div>

            <p className="text-gray-500 text-xs mt-4 leading-relaxed">
              Kıyas vergi sonrasıdır: mevduatta %{(MEVDUAT_STOPAJ * 100).toLocaleString("tr-TR")} stopaj (6 aya kadar vade), fonlarda hisse senedi yoğun ise %0, diğerlerinde %17,5 (09.07.2025 sonrası alınan paylar) varsayılır; fon kategorisi unvandan tahmin edilir. Mevduat getirisi TEFAS&apos;ın kıyas verisindendir.
              Serbest fonlar yalnızca nitelikli yatırımcılara açıktır.
              Geçmiş getiri gelecek getirinin garantisi değildir; fonlar mevduattan farklı olarak değer kaybedebilir ve mevduat sigortası kapsamında değildir. Yatırım tavsiyesi değildir.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
