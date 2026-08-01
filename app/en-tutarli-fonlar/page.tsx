"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, Trophy, RefreshCw } from "lucide-react"
import { FonAnaliz, FonTipi } from "@/lib/types"

function getiriRenk(deger: number | null): string {
  if (deger === null) return "text-gray-400"
  return deger >= 0 ? "text-green-400" : "text-red-400"
}

function getiriGoster(deger: number | null): string {
  if (deger === null) return "-"
  return `${deger >= 0 ? "+" : ""}${deger.toFixed(2)}%`
}

function skorRenk(skor: number): string {
  if (skor >= 65) return "text-green-400"
  if (skor >= 40) return "text-yellow-400"
  return "text-red-400"
}

const MADALYA = ["🥇", "🥈", "🥉"]

export default function EnTutarliFonlar() {
  const [veriler, setVeriler] = useState<FonAnaliz[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [fontip, setFontip] = useState<FonTipi>("YAT")

  const veriCek = async () => {
    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
      if (!res.ok) throw new Error("Veri alınamadı")
      const json = await res.json()
      setVeriler(json.data ?? [])
    } catch {
      setHata("TEFAS verisi alınamadı. Lütfen tekrar deneyin.")
    } finally {
      setYukleniyor(false)
    }
  }

  useEffect(() => { veriCek() }, [fontip])

  const top10 = useMemo(() => {
    return veriler
      .filter((f): f is FonAnaliz & { tutarlilikSkoru: number } => typeof f.tutarlilikSkoru === "number")
      .sort((a, b) => b.tutarlilikSkoru - a.tutarlilikSkoru)
      .slice(0, 10)
  }, [veriler])

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Trophy size={22} className="text-amber-400" /> En Tutarlı Fonlar
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Son ~1 yılın çeyreklik dönemlerine göre en istikrarlı performans gösteren 10 fon
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex bg-gray-800 rounded-lg p-1">
              <button onClick={() => setFontip("YAT")} className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${fontip === "YAT" ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"}`}>Yatırım</button>
              <button onClick={() => setFontip("EMK")} className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${fontip === "EMK" ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"}`}>Emeklilik</button>
            </div>
            <button onClick={veriCek} disabled={yukleniyor} className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-50">
              <RefreshCw size={14} className={yukleniyor ? "animate-spin" : ""} /> Yenile
            </button>
          </div>
        </div>

        <p className="text-gray-500 text-xs mb-4">
          Tutarlılık Skoru: çeyreklik dönemlerin kaçının kazandırdığı, dönemler arası otokorelasyon ve getiri değişkenliğinden türetilen 0-100 arası bir istikrar göstergesidir — tek dönemlik şansı uzun vadeli istikrardan ayırmayı amaçlar. Yüksek getiriyi değil, düzenliliği ölçer; yatırım tavsiyesi değildir.
        </p>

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
          <div className="space-y-2">
            {top10.map((fon, i) => (
              <Link
                key={fon.kod}
                href={`/fon/${fon.kod}?fontip=${fontip}`}
                className="flex items-center gap-4 bg-gray-900 border border-gray-800 hover:border-gray-700 rounded-xl px-4 py-3 transition-colors"
              >
                <span className="w-8 text-center text-lg shrink-0">
                  {MADALYA[i] ?? <span className="text-gray-500 text-sm">{i + 1}</span>}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-bold text-blue-400">{fon.kod}</div>
                  <div className="text-gray-400 text-xs truncate">{fon.unvan}</div>
                </div>
                <div className="text-right shrink-0 hidden sm:block">
                  <div className="text-gray-500 text-xs">1 Yıl</div>
                  <div className={`font-mono text-sm ${getiriRenk(fon.getiri1Y)}`}>{getiriGoster(fon.getiri1Y)}</div>
                </div>
                <div className="text-right shrink-0 hidden sm:block">
                  <div className="text-gray-500 text-xs">Sharpe</div>
                  <div className={`font-mono text-sm ${fon.sharpeOrani !== null ? (fon.sharpeOrani > 0 ? "text-green-400" : "text-red-400") : "text-gray-400"}`}>
                    {fon.sharpeOrani !== null ? fon.sharpeOrani.toFixed(2) : "-"}
                  </div>
                </div>
                <div className="text-right shrink-0 w-20">
                  <div className="text-gray-500 text-xs">Tutarlılık</div>
                  <div className={`font-bold ${skorRenk(fon.tutarlilikSkoru!)}`}>
                    {fon.tutarlilikSkoru!.toFixed(0)} / 100
                  </div>
                </div>
              </Link>
            ))}

            {top10.length === 0 && (
              <div className="text-center py-16 text-gray-500">Yeterli geçmiş veriye sahip fon bulunamadı</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
