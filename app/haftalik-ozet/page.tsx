"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, Newspaper, RefreshCw, Sparkles, Calendar } from "lucide-react"
import { FonAnaliz, FonTipi } from "@/lib/types"

function OzetMetni({ metin }: { metin: string }) {
  return (
    <div className="space-y-1.5">
      {metin.split("\n").map((satir, i) => {
        if (satir.startsWith("**") && satir.endsWith("**")) {
          return <h3 key={i} className="text-white font-bold mt-5 mb-1 first:mt-0 text-base">{satir.replace(/\*\*/g, "")}</h3>
        }
        if (satir.startsWith("- ")) {
          return <p key={i} className="text-gray-300 text-sm ml-3">• {satir.slice(2)}</p>
        }
        if (satir.trim() === "") return <div key={i} className="h-0.5" />
        return <p key={i} className="text-gray-300 text-sm leading-relaxed">{satir}</p>
      })}
    </div>
  )
}

export default function HaftalikOzet() {
  const [ozet, setOzet] = useState<string | null>(null)
  const [tarih, setTarih] = useState<string | null>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [fontip] = useState<FonTipi>("YAT")

  const ozetOlustur = async () => {
    setYukleniyor(true)
    setHata(null)
    setOzet(null)
    try {
      const res = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      const fonlar: FonAnaliz[] = json.data

      const ozRes = await fetch("/api/ai/haftalik-ozet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fonlar }),
      })
      const ozJson = await ozRes.json()
      if (ozJson.error) throw new Error(ozJson.error)
      setOzet(ozJson.ozet)
      setTarih(ozJson.olusturmaTarihi)
    } catch (e: any) {
      setHata(e.message || "Özet oluşturulamadı")
    } finally {
      setYukleniyor(false)
    }
  }

  const formatTarih = (iso: string) =>
    new Date(iso).toLocaleString("tr-TR", {
      day: "2-digit", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    })

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Newspaper size={22} className="text-blue-400" /> Haftalık Piyasa Özeti
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Tüm TEFAS fonlarının AI tarafından analiz edilmiş haftalık özeti</p>
          </div>
        </div>

        {!ozet && !yukleniyor && (
          <div className="text-center py-16">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-900/40 border border-blue-700 rounded-2xl mb-4">
              <Sparkles size={28} className="text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Piyasa Özeti Oluştur</h2>
            <p className="text-gray-500 text-sm mb-6">
              Tüm TEFAS fonları analiz edilerek AI tarafından kapsamlı bir piyasa özeti hazırlanır.
            </p>
            <button
              onClick={ozetOlustur}
              className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-600 text-white px-6 py-3 rounded-xl text-sm font-semibold transition-colors"
            >
              <Sparkles size={16} /> Özeti Oluştur
            </button>
          </div>
        )}

        {yukleniyor && (
          <div className="text-center py-20">
            <RefreshCw size={36} className="animate-spin mx-auto text-blue-500 mb-4" />
            <p className="text-gray-400 font-medium">Fon verileri analiz ediliyor...</p>
            <p className="text-gray-600 text-sm mt-1">Bu işlem birkaç saniye sürebilir</p>
          </div>
        )}

        {hata && (
          <div className="bg-red-900/30 border border-red-700 rounded-xl p-4 text-red-400 text-sm">
            {hata}
          </div>
        )}

        {ozet && (
          <div className="space-y-4">
            {tarih && (
              <div className="flex items-center gap-2 text-gray-500 text-xs">
                <Calendar size={12} />
                <span>Oluşturulma: {formatTarih(tarih)}</span>
              </div>
            )}

            <div className="bg-gray-900 border border-blue-900 rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3 bg-blue-900/30 border-b border-blue-900">
                <Sparkles size={14} className="text-blue-400" />
                <span className="text-blue-300 text-sm font-semibold">AI HAFTALIK PİYASA ANALİZİ</span>
              </div>
              <div className="p-5">
                <OzetMetni metin={ozet} />
              </div>
            </div>

            <button
              onClick={ozetOlustur}
              className="w-full flex items-center justify-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl py-2.5 text-sm font-medium transition-colors"
            >
              <RefreshCw size={14} /> Yenile
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
