"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { Search, RefreshCw, Star } from "lucide-react"
import { FonAnaliz, FonTipi } from "@/lib/types"
import { puanHesapla } from "@/lib/analysis"
import { reelGetiri, EnflasyonDonem } from "@/lib/enflasyon"
import { mevduatKiyasla } from "@/lib/mevduat"

type SiralamaKolonu = "puan" | "getiri1H" | "getiri1A" | "getiri3A" | "getiri6A" | "getiri1Y" | "sharpeOrani" | "volatilite"

function getiriRenk(deger: number | null): string {
  if (deger === null) return "text-gray-400"
  if (deger > 0) return "text-green-400"
  return "text-red-400"
}

function getiriGoster(deger: number | null): string {
  if (deger === null) return "-"
  return `${deger >= 0 ? "+" : ""}${deger.toFixed(2)}%`
}

function buyuklukGoster(deger: number): string {
  if (deger >= 1_000_000_000) return `${(deger / 1_000_000_000).toFixed(1)}B`
  if (deger >= 1_000_000) return `${(deger / 1_000_000).toFixed(1)}M`
  if (deger >= 1_000) return `${(deger / 1_000).toFixed(1)}K`
  return deger.toFixed(0)
}

export default function AnaSayfa() {
  const [veriler, setVeriler] = useState<(FonAnaliz & { puan: number })[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [arama, setArama] = useState("")
  const [siralama, setSiralama] = useState<SiralamaKolonu>("puan")
  const [siralamaYon, setSiralamaYon] = useState<"asc" | "desc">("desc")
  const [fontip, setFontip] = useState<FonTipi>("YAT")
  const [favoriler, setFavoriler] = useState<string[]>([])
  const [sadeceFavoriler, setSadeceFavoriler] = useState(false)
  const [enflasyon, setEnflasyon] = useState<EnflasyonDonem | null>(null)
  const [mevduat, setMevduat] = useState<EnflasyonDonem | null>(null)

  useEffect(() => {
    const kayitliF = localStorage.getItem("favoriler")
    if (kayitliF) setFavoriler(JSON.parse(kayitliF))
  }, [])

  const veriCek = async () => {
    setYukleniyor(true)
    setHata(null)
    try {
      // Tüm fonların hazır dönem getirileri (TEFAS yeni API'si)
      const res = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
      if (!res.ok) throw new Error("Veri alınamadı")
      const json = await res.json()
      const tumAnalizler: FonAnaliz[] = json.data ?? []

      const analizler: (FonAnaliz & { puan: number })[] = tumAnalizler.map(
        (analiz) => ({ ...analiz, puan: puanHesapla(analiz) })
      )

      setVeriler(analizler)
    } catch (e) {
      setHata("TEFAS verisi alınamadı. Lütfen tekrar deneyin.")
    } finally {
      setYukleniyor(false)
    }
  }

  useEffect(() => { veriCek() }, [fontip])

  // Reel getiri için TÜFE (tüm fonlar için aynı; bloklamayan ayrı çağrı)
  useEffect(() => {
    fetch(`/api/tefas/enflasyon?fontip=${fontip}`)
      .then((r) => r.json())
      .then((j) => { if (j.enflasyon) setEnflasyon(j.enflasyon) })
      .catch(() => {})
  }, [fontip])

  // "Mevduat+" rozeti için mevduat getirisi (fon tipinden bağımsız; bir kez çekilir)
  useEffect(() => {
    fetch("/api/tefas/mevduat")
      .then((r) => r.json())
      .then((j) => { if (j.mevduat) setMevduat(j.mevduat) })
      .catch(() => {})
  }, [])

  // Vergi sonrası 4 dönemin en az 3'ünde mevduatı geçen fonlar (yalnızca yatırım fonları)
  const mevduatGecenler = useMemo(() => {
    if (!mevduat || fontip !== "YAT") return new Set<string>()
    return new Set(veriler.filter((f) => mevduatKiyasla(f, mevduat).gecti).map((f) => f.kod))
  }, [veriler, mevduat, fontip])

  const filtreliSirali = useMemo(() => {
    let liste = [...veriler]
    if (sadeceFavoriler) liste = liste.filter((f) => favoriler.includes(f.kod))
    if (arama) {
      const q = arama.toLowerCase()
      liste = liste.filter(
        (f) => f.kod.toLowerCase().includes(q) || f.unvan.toLowerCase().includes(q)
      )
    }
    liste.sort((a, b) => {
      const av = a[siralama] ?? -Infinity
      const bv = b[siralama] ?? -Infinity
      return siralamaYon === "desc" ? (bv as number) - (av as number) : (av as number) - (bv as number)
    })
    return liste
  }, [veriler, arama, siralama, siralamaYon, sadeceFavoriler, favoriler])

  const kolonTikla = (kolon: SiralamaKolonu) => {
    if (siralama === kolon) setSiralamaYon(siralamaYon === "desc" ? "asc" : "desc")
    else { setSiralama(kolon); setSiralamaYon("desc") }
  }

  const favoriFarklilaştır = (kod: string) => {
    const yeni = favoriler.includes(kod) ? favoriler.filter((f) => f !== kod) : [...favoriler, kod]
    setFavoriler(yeni)
    localStorage.setItem("favoriler", JSON.stringify(yeni))
  }

  const mobilGizli: SiralamaKolonu[] = ["getiri3A", "getiri6A", "sharpeOrani", "volatilite"]

  const KolonBaslik = ({ kolon, label }: { kolon: SiralamaKolonu; label: string }) => (
    <th
      className={`px-3 py-3 text-right cursor-pointer hover:text-blue-400 select-none whitespace-nowrap ${mobilGizli.includes(kolon) ? "hidden sm:table-cell" : ""}`}
      onClick={() => kolonTikla(kolon)}
    >
      {label} {siralama === kolon ? (siralamaYon === "desc" ? "↓" : "↑") : ""}
    </th>
  )

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-screen-2xl mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Fon Analiz</h1>
            <p className="text-gray-400 text-sm mt-1">{veriler.length} fon listeleniyor</p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex bg-gray-800 rounded-lg p-1">
              <button onClick={() => setFontip("YAT")} className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${fontip === "YAT" ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"}`}>Yatırım</button>
              <button onClick={() => setFontip("EMK")} className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${fontip === "EMK" ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"}`}>Emeklilik</button>
            </div>
            <button onClick={() => setSadeceFavoriler(!sadeceFavoriler)} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${sadeceFavoriler ? "bg-yellow-600 text-white" : "bg-gray-800 text-gray-400 hover:text-white"}`}>
              <Star size={14} /> Favoriler
            </button>
            <button onClick={veriCek} disabled={yukleniyor} className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-50">
              <RefreshCw size={14} className={yukleniyor ? "animate-spin" : ""} /> Yenile
            </button>
          </div>
        </div>

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
          <input
            type="text"
            placeholder="Fon kodu veya adı ara..."
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-blue-500 placeholder-gray-500"
          />
        </div>

        {hata && (
          <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 mb-4 text-red-400 text-sm">{hata}</div>
        )}

        {yukleniyor ? (
          <div className="flex items-center justify-center py-32">
            <div className="text-center">
              <RefreshCw size={32} className="animate-spin mx-auto text-blue-500 mb-3" />
              <p className="text-gray-400">TEFAS verileri yükleniyor...</p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-800">
            <table className="w-full text-sm">
              <thead className="bg-gray-900 text-gray-400 text-xs uppercase">
                <tr>
                  <th className="w-8 px-3 py-3"></th>
                  <th className="px-3 py-3 text-left hidden sm:table-cell">#</th>
                  <th className="px-3 py-3 text-left">Fon</th>
                  <th className="px-3 py-3 text-right hidden sm:table-cell">Fiyat</th>
                  <KolonBaslik kolon="getiri1H" label="1H" />
                  <KolonBaslik kolon="getiri1A" label="1A" />
                  <KolonBaslik kolon="getiri3A" label="3A" />
                  <KolonBaslik kolon="getiri6A" label="6A" />
                  <KolonBaslik kolon="getiri1Y" label="1Y" />
                  <KolonBaslik kolon="sharpeOrani" label="Sharpe" />
                  <KolonBaslik kolon="volatilite" label="Volatilite" />
                  <th className="px-3 py-3 text-right hidden md:table-cell">Büyüklük</th>
                  <KolonBaslik kolon="puan" label="Puan" />
                </tr>
              </thead>
              <tbody>
                {filtreliSirali.map((fon, i) => (
                  <tr key={fon.kod} className="border-t border-gray-800 hover:bg-gray-900/50 transition-colors">
                    <td className="px-3 py-3">
                      <button onClick={() => favoriFarklilaştır(fon.kod)} className={favoriler.includes(fon.kod) ? "text-yellow-400" : "text-gray-700 hover:text-gray-500"}>
                        <Star size={14} fill={favoriler.includes(fon.kod) ? "currentColor" : "none"} />
                      </button>
                    </td>
                    <td className="px-3 py-3 text-gray-500 hidden sm:table-cell">{i + 1}</td>
                    <td className="px-3 py-3">
                      <Link href={`/fon/${fon.kod}?fontip=${fontip}`} className="hover:text-blue-400 transition-colors">
                        <span className="font-mono font-bold text-blue-400">{fon.kod}</span>
                        {mevduatGecenler.has(fon.kod) && (
                          <span title="Vergi sonrası getirisi 4 dönemin en az 3'ünde mevduatı geçti" className="ml-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-900/50 text-emerald-300 align-middle">Mevduat+</span>
                        )}
                        <span className="text-gray-400 ml-2 text-xs hidden md:inline">{fon.unvan.length > 40 ? fon.unvan.substring(0, 40) + "..." : fon.unvan}</span>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right font-mono hidden sm:table-cell">{fon.sonFiyat.toFixed(6)}</td>
                    <td className={`px-3 py-3 text-right font-mono ${getiriRenk(fon.getiri1H)}`}>{getiriGoster(fon.getiri1H)}</td>
                    <td className={`px-3 py-3 text-right font-mono ${getiriRenk(fon.getiri1A)}`}>{getiriGoster(fon.getiri1A)}</td>
                    <td className={`px-3 py-3 text-right font-mono hidden sm:table-cell ${getiriRenk(fon.getiri3A)}`}>{getiriGoster(fon.getiri3A)}</td>
                    <td className={`px-3 py-3 text-right font-mono hidden sm:table-cell ${getiriRenk(fon.getiri6A)}`}>{getiriGoster(fon.getiri6A)}</td>
                    <td className={`px-3 py-3 text-right font-mono ${getiriRenk(fon.getiri1Y)}`}>
                      <div>{getiriGoster(fon.getiri1Y)}</div>
                      {(() => {
                        const reel = reelGetiri(fon.getiri1Y, enflasyon?.["1Y"] ?? null)
                        return reel !== null ? (
                          <div className={`text-[10px] font-normal ${reel >= 0 ? "text-green-500/70" : "text-red-500/70"}`}>
                            reel {reel >= 0 ? "+" : ""}{reel.toFixed(1)}%
                          </div>
                        ) : null
                      })()}
                    </td>
                    <td className={`px-3 py-3 text-right font-mono hidden sm:table-cell ${fon.sharpeOrani !== null ? (fon.sharpeOrani > 0 ? "text-green-400" : "text-red-400") : "text-gray-400"}`}>
                      {fon.sharpeOrani !== null ? fon.sharpeOrani.toFixed(2) : "-"}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-gray-300 hidden sm:table-cell">
                      {fon.volatilite !== null ? `${fon.volatilite.toFixed(1)}%` : "-"}
                    </td>
                    <td className="px-3 py-3 text-right text-gray-300 hidden md:table-cell">₺{buyuklukGoster(fon.portfoyBuyukluk)}</td>
                    <td className="px-3 py-3 text-right">
                      <span className={`font-bold ${fon.puan > 50 ? "text-green-400" : fon.puan > 0 ? "text-yellow-400" : "text-red-400"}`}>
                        {fon.puan.toFixed(1)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtreliSirali.length === 0 && !yukleniyor && (
              <div className="text-center py-16 text-gray-500">Sonuç bulunamadı</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
