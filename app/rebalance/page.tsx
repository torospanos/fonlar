"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, Plus, Trash2, Sparkles, RefreshCw, Scale } from "lucide-react"
import { YatirimciProfili } from "@/lib/recommendation"

interface Pozisyon {
  kod: string
  miktar: string
}

interface PozisyonFonDetay extends Pozisyon {
  unvan: string
  guncelFiyat: number
  guncelDeger: number
  getiri1Y: number | null
  volatilite: number | null
  sharpeOrani: number | null
}

const PROFILLER: { id: YatirimciProfili; label: string }[] = [
  { id: "muhafazakar", label: "Muhafazakâr" },
  { id: "dengeli", label: "Dengeli" },
  { id: "agresif", label: "Agresif" },
]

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

export default function RebalanceSayfasi() {
  const [pozisyonlar, setPozisyonlar] = useState<Pozisyon[]>([{ kod: "", miktar: "" }])
  const [profil, setProfil] = useState<YatirimciProfili>("dengeli")
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [rapor, setRapor] = useState<string | null>(null)
  const [fontip] = useState("YAT")

  const pozisyonEkle = () => setPozisyonlar([...pozisyonlar, { kod: "", miktar: "" }])
  const pozisyonSil = (i: number) => setPozisyonlar(pozisyonlar.filter((_, idx) => idx !== i))
  const pozisyonGuncelle = (i: number, alan: keyof Pozisyon, deger: string) => {
    const yeni = [...pozisyonlar]
    yeni[i] = { ...yeni[i], [alan]: alan === "kod" ? deger.toUpperCase() : deger }
    setPozisyonlar(yeni)
  }

  const analizYap = async () => {
    const gecerliPoz = pozisyonlar.filter((p) => p.kod && p.miktar && parseFloat(p.miktar) > 0)
    if (gecerliPoz.length < 2) {
      setHata("En az 2 fon girin")
      return
    }
    setYukleniyor(true)
    setHata(null)
    setRapor(null)

    try {
      // Her fon için güncel veri çek
      const detaylar: PozisyonFonDetay[] = await Promise.all(
        gecerliPoz.map(async (poz) => {
          const res = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
          const json = await res.json()
          const tumFonlar = json.data || []
          const fonBilgi = tumFonlar.find((f: any) => f.kod === poz.kod)

          if (!fonBilgi) throw new Error(`${poz.kod} fonu bulunamadı`)

          const miktar = parseFloat(poz.miktar)
          return {
            ...poz,
            unvan: fonBilgi.unvan,
            guncelFiyat: fonBilgi.sonFiyat,
            guncelDeger: miktar,
            getiri1Y: fonBilgi.getiri1Y,
            volatilite: fonBilgi.volatilite,
            sharpeOrani: fonBilgi.sharpeOrani,
          }
        })
      )

      const res = await fetch("/api/ai/rebalance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fonlar: detaylar, profil }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setRapor(json.rapor)
    } catch (e: any) {
      setHata(e.message || "Analiz yapılamadı")
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Scale size={22} className="text-green-400" /> Portföy Rebalancing
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Mevcut portföyünüzü girin, AI yeniden dengeleme önersin</p>
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5">
          {/* Risk Profili */}
          <div className="mb-5">
            <label className="text-gray-400 text-xs font-medium block mb-2">HEDEf RİSK PROFİLİ</label>
            <div className="flex gap-2">
              {PROFILLER.map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => setProfil(id)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${profil === id ? "bg-green-800/50 border-green-600 text-white" : "border-gray-700 text-gray-400 hover:text-white"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Pozisyonlar */}
          <div className="mb-4">
            <label className="text-gray-400 text-xs font-medium block mb-2">MEVCUT POZİSYONLAR</label>
            <div className="space-y-2">
              {pozisyonlar.map((poz, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={poz.kod}
                    onChange={(e) => pozisyonGuncelle(i, "kod", e.target.value)}
                    placeholder="Fon kodu (örn: AAK)"
                    className="w-32 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-green-600"
                    maxLength={6}
                  />
                  <input
                    type="number"
                    value={poz.miktar}
                    onChange={(e) => pozisyonGuncelle(i, "miktar", e.target.value)}
                    placeholder="Tutar (₺)"
                    className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-green-600"
                  />
                  {pozisyonlar.length > 1 && (
                    <button onClick={() => pozisyonSil(i)} className="p-2 text-gray-500 hover:text-red-400 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button
              onClick={pozisyonEkle}
              className="mt-2 flex items-center gap-1.5 text-gray-400 hover:text-white text-sm transition-colors"
            >
              <Plus size={14} /> Fon ekle
            </button>
          </div>

          {hata && <p className="text-red-400 text-sm mb-3">{hata}</p>}

          <button
            onClick={analizYap}
            disabled={yukleniyor}
            className="w-full flex items-center justify-center gap-2 bg-green-700 hover:bg-green-600 disabled:opacity-50 py-3 rounded-xl text-sm font-semibold transition-colors"
          >
            {yukleniyor ? <RefreshCw size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {yukleniyor ? "Analiz yapılıyor..." : "Rebalancing Analizi Yap"}
          </button>
        </div>

        {rapor && (
          <div className="bg-gray-900 border border-green-900 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-3 bg-green-900/30 border-b border-green-900">
              <Sparkles size={14} className="text-green-400" />
              <span className="text-green-300 text-sm font-semibold">AI REBALANCİNG RAPORU</span>
            </div>
            <div className="p-5">
              <AiMetni metin={rapor} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
