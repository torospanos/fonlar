"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, SlidersHorizontal, RefreshCw, X } from "lucide-react"
import { FonAnaliz } from "@/lib/types"

interface Filtre {
  minGetiri1Y: number | ""
  maxGetiri1Y: number | ""
  minGetiri1A: number | ""
  maxGetiri1A: number | ""
  minSharpe: number | ""
  maxVolatilite: number | ""
  minPortfoy: number | ""
  maxDrawdown: number | ""
}

const VARSAYILAN_FILTRE: Filtre = {
  minGetiri1Y: "", maxGetiri1Y: "",
  minGetiri1A: "", maxGetiri1A: "",
  minSharpe: "", maxVolatilite: "",
  minPortfoy: "", maxDrawdown: "",
}

const HIZLI_FILTRELER = [
  { label: "Düşük Riskli", filtre: { maxVolatilite: 15, minSharpe: 0 } },
  { label: "Yüksek Getiri", filtre: { minGetiri1Y: 80 } },
  { label: "İyi Sharpe", filtre: { minSharpe: 1.0 } },
  { label: "Büyük Fon", filtre: { minPortfoy: 1000000000 } },
  { label: "Momentum", filtre: { minGetiri1A: 5, minGetiri1Y: 20 } },
  { label: "Güvenli Liman", filtre: { maxVolatilite: 10, maxDrawdown: -5, minGetiri1Y: 30 } },
]

function getiriRenk(v: number | null) {
  if (v === null) return "text-gray-500"
  return v >= 0 ? "text-green-400" : "text-red-400"
}

function filtrele(fonlar: FonAnaliz[], filtre: Filtre): FonAnaliz[] {
  return fonlar.filter((f) => {
    if (filtre.minGetiri1Y !== "" && (f.getiri1Y === null || f.getiri1Y < Number(filtre.minGetiri1Y))) return false
    if (filtre.maxGetiri1Y !== "" && (f.getiri1Y === null || f.getiri1Y > Number(filtre.maxGetiri1Y))) return false
    if (filtre.minGetiri1A !== "" && (f.getiri1A === null || f.getiri1A < Number(filtre.minGetiri1A))) return false
    if (filtre.maxGetiri1A !== "" && (f.getiri1A === null || f.getiri1A > Number(filtre.maxGetiri1A))) return false
    if (filtre.minSharpe !== "" && (f.sharpeOrani === null || f.sharpeOrani < Number(filtre.minSharpe))) return false
    if (filtre.maxVolatilite !== "" && (f.volatilite === null || f.volatilite > Number(filtre.maxVolatilite))) return false
    if (filtre.minPortfoy !== "" && f.portfoyBuyukluk < Number(filtre.minPortfoy)) return false
    if (filtre.maxDrawdown !== "" && (f.maxDrawdown === null || f.maxDrawdown < Number(filtre.maxDrawdown))) return false
    return true
  })
}

type SiralamaAlani = "getiri1Y" | "getiri1A" | "sharpeOrani" | "volatilite" | "portfoyBuyukluk"

export default function Screener() {
  const [fonlar, setFonlar] = useState<FonAnaliz[]>([])
  const [filtre, setFiltre] = useState<Filtre>(VARSAYILAN_FILTRE)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [siralama, setSiralama] = useState<SiralamaAlani>("getiri1Y")
  const [siralamaYon, setSiralamaYon] = useState<"desc" | "asc">("desc")
  const [fontip, setFontip] = useState("YAT")
  const [pazar, setPazar] = useState<"TEFAS" | "ABD">("TEFAS")
  const [yuklenenPazar, setYuklenenPazar] = useState<"TEFAS" | "ABD">("TEFAS")

  const fonlariYukle = async () => {
    setYukleniyor(true)
    setHata(null)
    try {
      if (pazar === "ABD") {
        const res = await fetch(`/api/us/fonlar`)
        const json = await res.json()
        if (json.error) throw new Error(json.error)
        const mapped: FonAnaliz[] = (json.data as Array<Record<string, unknown>>).map((f) => ({
          kod: f.kod as string,
          unvan: f.unvan as string,
          sonFiyat: f.sonFiyat as number,
          portfoyBuyukluk: 0,
          kisiSayisi: 0,
          getiri1H: f.getiri1H as number | null,
          getiri1A: f.getiri1A as number | null,
          getiri3A: f.getiri3A as number | null,
          getiri6A: f.getiri6A as number | null,
          getiri1Y: f.getiri1Y as number | null,
          volatilite: f.volatilite as number | null,
          sharpeOrani: f.sharpeOrani as number | null,
          maxDrawdown: f.maxDrawdown as number | null,
          fonTipi: "YAT",
        }))
        setFonlar(mapped)
        setYuklenenPazar("ABD")
      } else {
        const res = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
        const json = await res.json()
        if (json.error) throw new Error(json.error)
        setFonlar(json.data)
        setYuklenenPazar("TEFAS")
      }
    } catch (e: any) {
      setHata(e.message)
    } finally {
      setYukleniyor(false)
    }
  }

  const filtrelenmis = useMemo(() => {
    const sonuc = filtrele(fonlar, filtre)
    return sonuc.sort((a, b) => {
      const av = a[siralama] ?? -Infinity
      const bv = b[siralama] ?? -Infinity
      return siralamaYon === "desc" ? (bv as number) - (av as number) : (av as number) - (bv as number)
    })
  }, [fonlar, filtre, siralama, siralamaYon])

  const filtreGuncelle = (alan: keyof Filtre, deger: string) => {
    setFiltre(prev => ({ ...prev, [alan]: deger === "" ? "" : parseFloat(deger) }))
  }

  const hizliFiltre = (ekstra: Partial<Filtre>) => {
    setFiltre({ ...VARSAYILAN_FILTRE, ...ekstra })
  }

  const siralamaDegistir = (alan: SiralamaAlani) => {
    if (siralama === alan) setSiralamaYon(y => y === "desc" ? "asc" : "desc")
    else { setSiralama(alan); setSiralamaYon("desc") }
  }

  const ok = (alan: SiralamaAlani) => siralama === alan ? (siralamaYon === "desc" ? " ↓" : " ↑") : ""

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <SlidersHorizontal size={22} className="text-teal-400" /> Fon Screener
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Gelişmiş filtrelerle fon tarayın</p>
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-4">
          {/* Hızlı filtreler */}
          <div className="flex flex-wrap gap-2 mb-4">
            {HIZLI_FILTRELER.map(({ label, filtre: f }) => (
              <button
                key={label}
                onClick={() => hizliFiltre(f as Partial<Filtre>)}
                className="px-3 py-1.5 text-xs bg-gray-800 hover:bg-teal-900/40 border border-gray-700 hover:border-teal-700 text-gray-400 hover:text-teal-300 rounded-full transition-colors"
              >
                {label}
              </button>
            ))}
            <button
              onClick={() => setFiltre(VARSAYILAN_FILTRE)}
              className="px-3 py-1.5 text-xs bg-gray-800 border border-gray-700 text-gray-500 hover:text-white rounded-full flex items-center gap-1 transition-colors"
            >
              <X size={10} /> Temizle
            </button>
          </div>

          {/* Filtre alanları */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            {[
              { label: "Min 1Y Getiri %", alan: "minGetiri1Y" as keyof Filtre },
              { label: "Max 1Y Getiri %", alan: "maxGetiri1Y" as keyof Filtre },
              { label: "Min 1A Getiri %", alan: "minGetiri1A" as keyof Filtre },
              { label: "Max 1A Getiri %", alan: "maxGetiri1A" as keyof Filtre },
              { label: "Min Sharpe", alan: "minSharpe" as keyof Filtre },
              { label: "Max Volatilite %", alan: "maxVolatilite" as keyof Filtre },
              { label: "Min Portföy (₺)", alan: "minPortfoy" as keyof Filtre },
              { label: "Max Drawdown %", alan: "maxDrawdown" as keyof Filtre },
            ].map(({ label, alan }) => (
              <div key={alan}>
                <label className="text-gray-500 text-xs block mb-1">{label}</label>
                <input
                  type="number"
                  value={filtre[alan]}
                  onChange={(e) => filtreGuncelle(alan, e.target.value)}
                  placeholder="—"
                  className="w-full bg-gray-800 border border-gray-700 focus:border-teal-600 rounded-lg px-3 py-2 text-sm outline-none"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="flex bg-gray-800 rounded-lg p-1 mr-2">
              <button onClick={() => setPazar("TEFAS")} className={`px-3 py-1 rounded text-sm transition-colors ${pazar === "TEFAS" ? "bg-teal-600 text-white" : "text-gray-400"}`}>TEFAS</button>
              <button onClick={() => setPazar("ABD")} className={`px-3 py-1 rounded text-sm transition-colors ${pazar === "ABD" ? "bg-sky-600 text-white" : "text-gray-400"}`}>ABD</button>
            </div>
            {pazar === "TEFAS" && (
              <div className="flex bg-gray-800 rounded-lg p-1 mr-2">
                <button onClick={() => setFontip("YAT")} className={`px-3 py-1 rounded text-sm transition-colors ${fontip === "YAT" ? "bg-teal-600 text-white" : "text-gray-400"}`}>YAT</button>
                <button onClick={() => setFontip("EMK")} className={`px-3 py-1 rounded text-sm transition-colors ${fontip === "EMK" ? "bg-teal-600 text-white" : "text-gray-400"}`}>EMK</button>
              </div>
            )}
            <button
              onClick={fonlariYukle}
              disabled={yukleniyor}
              className="flex items-center gap-2 bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              {yukleniyor ? <RefreshCw size={14} className="animate-spin" /> : <SlidersHorizontal size={14} />}
              {fonlar.length > 0 ? "Yenile" : "Fonları Yükle"}
            </button>
            {fonlar.length > 0 && (
              <span className="flex items-center text-gray-400 text-sm ml-2">
                {filtrelenmis.length} / {fonlar.length} fon
              </span>
            )}
          </div>
          {hata && <p className="text-red-400 text-sm mt-2">{hata}</p>}
          {pazar === "ABD" && <p className="text-sky-400/70 text-xs mt-2">ABD modunda portföy büyüklüğü/kişi sayısı verisi yoktur; &quot;Min Portföy&quot; filtresi ve &quot;Büyük Fon&quot; ön ayarı ABD fonlarını eler.</p>}
        </div>

        {filtrelenmis.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-800 text-gray-400 text-xs">
                  <tr>
                    <th className="px-4 py-3 text-left">Fon</th>
                    <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => siralamaDegistir("getiri1Y")}>1Y Getiri{ok("getiri1Y")}</th>
                    <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => siralamaDegistir("getiri1A")}>1A Getiri{ok("getiri1A")}</th>
                    <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => siralamaDegistir("sharpeOrani")}>Sharpe{ok("sharpeOrani")}</th>
                    <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => siralamaDegistir("volatilite")}>Volatilite{ok("volatilite")}</th>
                    <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => siralamaDegistir("portfoyBuyukluk")}>Portföy{ok("portfoyBuyukluk")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrelenmis.slice(0, 100).map((fon) => (
                    <tr key={fon.kod} className="border-t border-gray-800 hover:bg-gray-800/50 transition-colors">
                      <td className="px-4 py-3">
                        {yuklenenPazar === "ABD" ? (
                          <a href={`https://finance.yahoo.com/quote/${fon.kod}`} target="_blank" rel="noopener noreferrer" className="font-mono font-bold text-sky-400 hover:underline">{fon.kod}</a>
                        ) : (
                          <Link href={`/fon/${fon.kod}`} className="font-mono font-bold text-blue-400 hover:underline">{fon.kod}</Link>
                        )}
                        <span className="text-gray-500 text-xs ml-2">{fon.unvan.substring(0, 38)}</span>
                      </td>
                      <td className={`px-4 py-3 text-right font-mono text-xs ${getiriRenk(fon.getiri1Y)}`}>
                        {fon.getiri1Y !== null ? `${fon.getiri1Y >= 0 ? "+" : ""}${fon.getiri1Y.toFixed(1)}%` : "-"}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono text-xs ${getiriRenk(fon.getiri1A)}`}>
                        {fon.getiri1A !== null ? `${fon.getiri1A >= 0 ? "+" : ""}${fon.getiri1A.toFixed(1)}%` : "-"}
                      </td>
                      <td className={`px-4 py-3 text-right font-mono text-xs ${fon.sharpeOrani !== null ? (fon.sharpeOrani > 0 ? "text-green-400" : "text-red-400") : "text-gray-500"}`}>
                        {fon.sharpeOrani !== null ? fon.sharpeOrani.toFixed(2) : "-"}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-gray-300">
                        {fon.volatilite !== null ? `%${fon.volatilite.toFixed(1)}` : "-"}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-gray-400">
                        {yuklenenPazar === "ABD" ? "—" : `₺${(fon.portfoyBuyukluk / 1e6).toFixed(0)}M`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtrelenmis.length > 100 && (
              <p className="text-center text-gray-600 text-xs py-3">İlk 100 sonuç gösteriliyor ({filtrelenmis.length} toplam)</p>
            )}
          </div>
        )}

        {fonlar.length > 0 && filtrelenmis.length === 0 && (
          <div className="text-center py-16 text-gray-500">
            <p>Bu kriterlere uyan fon bulunamadı. Filtreleri gevşetin.</p>
          </div>
        )}
      </div>
    </div>
  )
}
