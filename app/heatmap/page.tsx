"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, RefreshCw } from "lucide-react"
import { FonTipi } from "@/lib/types"

interface HeatmapFon {
  kod: string
  unvan: string
  getiri: number
  portfoyBuyukluk: number
  kisiSayisi: number
}

function getiriRenk(getiri: number): string {
  if (getiri > 5) return "bg-green-500"
  if (getiri > 3) return "bg-green-600"
  if (getiri > 1) return "bg-green-700"
  if (getiri > 0) return "bg-green-800"
  if (getiri === 0) return "bg-gray-700"
  if (getiri > -1) return "bg-red-800"
  if (getiri > -3) return "bg-red-700"
  if (getiri > -5) return "bg-red-600"
  return "bg-red-500"
}

function metin(getiri: number): string {
  return `${getiri >= 0 ? "+" : ""}${getiri.toFixed(2)}%`
}

// TEFAS yeni API'si hazır dönem getirileri veriyor (haftalık toplu veri yok)
const PERIYOTLAR = [
  { label: "1 Ay", key: "getiri1A" },
  { label: "3 Ay", key: "getiri3A" },
  { label: "6 Ay", key: "getiri6A" },
  { label: "1 Yıl", key: "getiri1Y" },
] as const

export default function Heatmap() {
  const router = useRouter()
  const [veriler, setVeriler] = useState<HeatmapFon[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [fontip, setFontip] = useState<FonTipi>("YAT")
  const [seciliPeriyot, setSeciliPeriyot] = useState(0) // index

  const veriCek = async (getiriKey: string) => {
    setYukleniyor(true)
    setHata(null)
    try {
      // Tek çağrı: tüm fonların hazır dönem getirileri
      const res = await fetch(`/api/tefas/fonlar?fontip=${fontip}`)
      if (!res.ok) throw new Error("Veri alınamadı")
      const json = await res.json()
      const fonlar: Array<Record<string, unknown>> = json.data || []

      const hesaplananlar: HeatmapFon[] = []
      for (const fon of fonlar) {
        const getiri = fon[getiriKey]
        if (typeof getiri !== "number") continue
        hesaplananlar.push({
          kod: String(fon.fonKodu),
          unvan: String(fon.fonUnvan),
          getiri,
          portfoyBuyukluk: 0,
          kisiSayisi: 0,
        })
      }

      hesaplananlar.sort((a, b) => b.getiri - a.getiri)
      setVeriler(hesaplananlar)
    } catch (e) {
      setHata("Veri yüklenemedi")
    } finally {
      setYukleniyor(false)
    }
  }

  useEffect(() => {
    veriCek(PERIYOTLAR[seciliPeriyot].key)
  }, [fontip, seciliPeriyot])

  const istatistikler = useMemo(() => {
    if (!veriler.length) return null
    const pozitif = veriler.filter((v) => v.getiri > 0).length
    const negatif = veriler.filter((v) => v.getiri < 0).length
    const ortGetiri = veriler.reduce((s, v) => s + v.getiri, 0) / veriler.length
    const enIyi = veriler[0]
    const enKotu = veriler[veriler.length - 1]
    return { pozitif, negatif, ortGetiri, enIyi, enKotu }
  }, [veriler])

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-2xl font-bold">Isı Haritası</h1>
        </div>

        <div className="flex flex-wrap gap-2 mb-6 items-center">
          <div className="flex bg-gray-800 rounded-lg p-1">
            <button onClick={() => setFontip("YAT")} className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${fontip === "YAT" ? "bg-blue-600 text-white" : "text-gray-400"}`}>Yatırım</button>
            <button onClick={() => setFontip("EMK")} className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${fontip === "EMK" ? "bg-blue-600 text-white" : "text-gray-400"}`}>Emeklilik</button>
          </div>
          <div className="flex bg-gray-800 rounded-lg p-1">
            {PERIYOTLAR.map((p, i) => (
              <button
                key={i}
                onClick={() => setSeciliPeriyot(i)}
                className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${seciliPeriyot === i ? "bg-blue-600 text-white" : "text-gray-400"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => veriCek(PERIYOTLAR[seciliPeriyot].key)}
            disabled={yukleniyor}
            className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-50"
          >
            <RefreshCw size={14} className={yukleniyor ? "animate-spin" : ""} />
          </button>
        </div>

        {/* İstatistikler */}
        {istatistikler && !yukleniyor && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
              <p className="text-gray-500 text-xs">Toplam Fon</p>
              <p className="text-xl font-bold text-white">{veriler.length}</p>
            </div>
            <div className="bg-gray-900 border border-green-900 rounded-xl p-3 text-center">
              <p className="text-gray-500 text-xs">Yükselen</p>
              <p className="text-xl font-bold text-green-400">{istatistikler.pozitif}</p>
            </div>
            <div className="bg-gray-900 border border-red-900 rounded-xl p-3 text-center">
              <p className="text-gray-500 text-xs">Düşen</p>
              <p className="text-xl font-bold text-red-400">{istatistikler.negatif}</p>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
              <p className="text-gray-500 text-xs">En İyi</p>
              <p className="text-green-400 font-bold text-sm font-mono">{istatistikler.enIyi.kod}</p>
              <p className="text-green-400 text-sm">+{istatistikler.enIyi.getiri.toFixed(2)}%</p>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-3 text-center">
              <p className="text-gray-500 text-xs">En Kötü</p>
              <p className="text-red-400 font-bold text-sm font-mono">{istatistikler.enKotu.kod}</p>
              <p className="text-red-400 text-sm">{istatistikler.enKotu.getiri.toFixed(2)}%</p>
            </div>
          </div>
        )}

        {hata && <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 mb-4 text-red-400 text-sm">{hata}</div>}

        {yukleniyor ? (
          <div className="flex items-center justify-center py-32">
            <div className="text-center">
              <RefreshCw size={32} className="animate-spin mx-auto text-blue-500 mb-3" />
              <p className="text-gray-400">Yükleniyor...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Renk skalası */}
            <div className="flex items-center gap-2 mb-4 text-xs text-gray-400">
              <span>Düşük</span>
              {["bg-red-500", "bg-red-700", "bg-red-800", "bg-gray-700", "bg-green-800", "bg-green-700", "bg-green-500"].map((c) => (
                <div key={c} className={`w-6 h-4 rounded ${c}`}></div>
              ))}
              <span>Yüksek</span>
            </div>

            {/* Isı haritası grid */}
            <div className="flex flex-wrap gap-1">
              {veriler.map((fon) => {
                const boyut = Math.max(60, Math.min(140, Math.sqrt(fon.portfoyBuyukluk / 1_000_000) * 2))
                return (
                  <button
                    key={fon.kod}
                    onClick={() => router.push(`/fon/${fon.kod}?fontip=${fontip}`)}
                    className={`${getiriRenk(fon.getiri)} rounded-lg flex flex-col items-center justify-center transition-opacity hover:opacity-80 cursor-pointer p-1`}
                    style={{ width: boyut, height: boyut }}
                    title={`${fon.kod}: ${metin(fon.getiri)}\n${fon.unvan}`}
                  >
                    <span className="font-mono font-bold text-white text-xs leading-tight">{fon.kod}</span>
                    <span className="text-white text-xs leading-tight">{metin(fon.getiri)}</span>
                  </button>
                )
              })}
            </div>

            {/* Liste görünümü */}
            <div className="mt-8 bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-gray-800 text-xs text-gray-400 uppercase">Sıralı Liste</div>
              <div className="max-h-96 overflow-y-auto">
                {veriler.map((fon, i) => (
                  <div
                    key={fon.kod}
                    className="flex items-center gap-3 px-4 py-2.5 border-t border-gray-800 hover:bg-gray-800/50 cursor-pointer"
                    onClick={() => router.push(`/fon/${fon.kod}?fontip=${fontip}`)}
                  >
                    <span className="text-gray-600 text-xs w-6 text-right">{i + 1}</span>
                    <span className="font-mono font-bold text-blue-400 w-12">{fon.kod}</span>
                    <span className="text-gray-400 text-xs flex-1 truncate">{fon.unvan}</span>
                    <span className={`font-mono text-sm font-medium w-20 text-right ${fon.getiri >= 0 ? "text-green-400" : "text-red-400"}`}>
                      {metin(fon.getiri)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
