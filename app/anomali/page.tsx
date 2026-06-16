"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, AlertOctagon, Sparkles, RefreshCw } from "lucide-react"
import { FonAnaliz } from "@/lib/types"

interface AnomaliFon extends FonAnaliz {
  sapma?: number
}

function AiMetni({ metin }: { metin: string }) {
  return (
    <div className="space-y-1.5">
      {metin.split("\n").map((satir, i) => {
        if (satir.startsWith("**") && satir.endsWith("**"))
          return <h3 key={i} className="text-white font-bold mt-4 mb-1 first:mt-0">{satir.replace(/\*\*/g, "")}</h3>
        if (satir.startsWith("- "))
          return <p key={i} className="text-gray-300 text-sm ml-3">• {satir.slice(2)}</p>
        if (satir.trim() === "") return <div key={i} className="h-1" />
        return <p key={i} className="text-gray-300 text-sm leading-relaxed">{satir}</p>
      })}
    </div>
  )
}

export default function AnomaliSayfasi() {
  const [anomaliler, setAnomaliler] = useState<AnomaliFon[]>([])
  const [aiAnaliz, setAiAnaliz] = useState<string | null>(null)
  const [istatistik, setIstatistik] = useState<{ ort1A: number; std1A: number; toplamFon: number } | null>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)

  const analizYap = async () => {
    setYukleniyor(true)
    setHata(null)
    setAnomaliler([])
    setAiAnaliz(null)
    try {
      const res = await fetch("/api/tefas/analiz?fontip=YAT")
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      const fonlar: FonAnaliz[] = json.data

      const anomaliRes = await fetch("/api/ai/anomali", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fonlar }),
      })
      const anomaliJson = await anomaliRes.json()
      if (anomaliJson.error) throw new Error(anomaliJson.error)

      setAnomaliler(anomaliJson.anomaliler)
      setAiAnaliz(anomaliJson.analiz)
      setIstatistik(anomaliJson.istatistik)
    } catch (e: any) {
      setHata(e.message || "Analiz başarısız")
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <AlertOctagon size={22} className="text-red-400" /> Piyasa Anomali Tespiti
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Normalden sıradışı hareket eden fonları AI ile tespit et</p>
          </div>
        </div>

        {!aiAnaliz && !yukleniyor && (
          <div className="text-center py-16">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-red-900/40 border border-red-700 rounded-2xl mb-4">
              <AlertOctagon size={28} className="text-red-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Anomali Taraması Başlat</h2>
            <p className="text-gray-500 text-sm mb-6">Tüm TEFAS fonları taranarak istatistiksel olarak sıradışı hareket edenler tespit edilir.</p>
            <button
              onClick={analizYap}
              className="inline-flex items-center gap-2 bg-red-800 hover:bg-red-700 text-white px-6 py-3 rounded-xl text-sm font-semibold transition-colors"
            >
              <Sparkles size={16} /> Taramayı Başlat
            </button>
          </div>
        )}

        {yukleniyor && (
          <div className="text-center py-20">
            <RefreshCw size={36} className="animate-spin mx-auto text-red-500 mb-4" />
            <p className="text-gray-400 font-medium">Tüm fonlar taranıyor...</p>
            <p className="text-gray-600 text-sm mt-1">İstatistiksel anomaliler hesaplanıyor</p>
          </div>
        )}

        {hata && (
          <div className="bg-red-900/30 border border-red-700 rounded-xl p-4 text-red-400 text-sm">{hata}</div>
        )}

        {istatistik && (
          <div className="grid grid-cols-3 gap-3 mb-5">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
              <p className="text-gray-500 text-xs mb-1">Analiz Edilen</p>
              <p className="text-xl font-bold text-white">{istatistik.toplamFon}</p>
              <p className="text-gray-600 text-xs">fon</p>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
              <p className="text-gray-500 text-xs mb-1">Piyasa Ort. (1A)</p>
              <p className={`text-xl font-bold ${istatistik.ort1A >= 0 ? "text-green-400" : "text-red-400"}`}>
                {istatistik.ort1A >= 0 ? "+" : ""}%{istatistik.ort1A.toFixed(2)}
              </p>
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 text-center">
              <p className="text-gray-500 text-xs mb-1">Anomali Tespit</p>
              <p className="text-xl font-bold text-red-400">{anomaliler.length}</p>
              <p className="text-gray-600 text-xs">fon</p>
            </div>
          </div>
        )}

        {anomaliler.length > 0 && (
          <div className="mb-5">
            <h2 className="font-semibold text-white mb-3">Anomali Tespit Edilen Fonlar</h2>
            <div className="space-y-2">
              {anomaliler.map((fon) => {
                const yukselenMi = (fon.getiri1A ?? 0) > 0
                return (
                  <Link
                    key={fon.kod}
                    href={`/fon/${fon.kod}`}
                    className={`block bg-gray-900 border rounded-xl p-4 hover:border-gray-600 transition-colors ${yukselenMi ? "border-green-900" : "border-red-900"}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-mono font-bold text-blue-400">{fon.kod}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${yukselenMi ? "bg-green-900/50 text-green-400" : "bg-red-900/50 text-red-400"}`}>
                            {yukselenMi ? "Sıradışı Yükseliş" : "Sıradışı Düşüş"}
                          </span>
                        </div>
                        <p className="text-gray-400 text-xs">{fon.unvan.substring(0, 55)}</p>
                      </div>
                      <div className="text-right">
                        <div className={`text-lg font-bold ${yukselenMi ? "text-green-400" : "text-red-400"}`}>
                          {(fon.getiri1A ?? 0) >= 0 ? "+" : ""}%{fon.getiri1A?.toFixed(1) ?? "-"}
                        </div>
                        <div className="text-gray-500 text-xs">1 Ay</div>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        )}

        {aiAnaliz && (
          <div className="space-y-4">
            <div className="bg-gray-900 border border-red-900 rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3 bg-red-900/30 border-b border-red-900">
                <Sparkles size={14} className="text-red-400" />
                <span className="text-red-300 text-sm font-semibold">AI ANOMALİ ANALİZİ</span>
              </div>
              <div className="p-5">
                <AiMetni metin={aiAnaliz} />
              </div>
            </div>
            <button
              onClick={analizYap}
              className="w-full flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl py-2.5 text-sm transition-colors"
            >
              <RefreshCw size={14} /> Yenile
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
