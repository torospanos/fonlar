"use client"

import { useState } from "react"
import Link from "next/link"
import { Brain, TrendingUp, Shield, Zap, RefreshCw, ChevronDown, ChevronUp, Sparkles } from "lucide-react"
import { FonAnaliz, FonTipi } from "@/lib/types"
import {
  YatirimciProfili, Tavsiye, enIyiFonlar,
  DERECE_LABEL, DERECE_RENK
} from "@/lib/recommendation"

const PROFILLER: { id: YatirimciProfili; label: string; aciklama: string; icon: any; renk: string }[] = [
  {
    id: "muhafazakar",
    label: "Muhafazakâr",
    aciklama: "Düşük risk, istikrarlı getiri. Sermayemi korumak önceliğim.",
    icon: Shield,
    renk: "border-blue-600 bg-blue-900/20",
  },
  {
    id: "dengeli",
    label: "Dengeli",
    aciklama: "Orta risk ve orta getiri. Risk ile getiriyi dengede tutmak istiyorum.",
    icon: TrendingUp,
    renk: "border-yellow-600 bg-yellow-900/20",
  },
  {
    id: "agresif",
    label: "Agresif",
    aciklama: "Yüksek risk, yüksek getiri hedefi. Kayıpları kabul ediyorum.",
    icon: Zap,
    renk: "border-red-600 bg-red-900/20",
  },
]

function getiriRenk(v: number | null) {
  if (v === null) return "text-gray-400"
  return v >= 0 ? "text-green-400" : "text-red-400"
}

function DereceRozet({ derece }: { derece: Tavsiye["derece"] }) {
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${DERECE_RENK[derece]}`}>
      {DERECE_LABEL[derece]}
    </span>
  )
}

function TavsiyeKart({ tavsiye, profil }: { tavsiye: Tavsiye; profil: YatirimciProfili }) {
  const [acik, setAcik] = useState(false)
  const [aiAnaliz, setAiAnaliz] = useState<string | null>(null)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)
  const [aiHata, setAiHata] = useState<string | null>(null)

  const aiAnalizIste = async () => {
    setAiYukleniyor(true)
    setAiHata(null)
    try {
      const res = await fetch("/api/ai/analiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fon: tavsiye.fon, profil, mod: "profil_tavsiye" }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setAiAnaliz(json.analiz)
    } catch (e: any) {
      setAiHata(e.message)
    } finally {
      setAiYukleniyor(false)
    }
  }

  const fon = tavsiye.fon

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <Link href={`/fon/${fon.kod}`} className="font-mono font-bold text-blue-400 hover:underline text-lg">
                {fon.kod}
              </Link>
              <DereceRozet derece={tavsiye.derece} />
              <span className="text-xs text-gray-500">
                Profil uyumu: <span className={tavsiye.profilUyumu >= 70 ? "text-green-400" : tavsiye.profilUyumu >= 40 ? "text-yellow-400" : "text-red-400"}>{tavsiye.profilUyumu}%</span>
              </span>
            </div>
            <p className="text-gray-400 text-sm">{fon.unvan.length > 55 ? fon.unvan.substring(0, 55) + "..." : fon.unvan}</p>
          </div>
          <div className="text-right shrink-0">
            <div className={`text-2xl font-bold ${tavsiye.puan >= 65 ? "text-green-400" : tavsiye.puan >= 45 ? "text-yellow-400" : "text-red-400"}`}>
              {tavsiye.puan.toFixed(0)}
            </div>
            <div className="text-gray-500 text-xs">puan</div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mt-3 text-center">
          {[
            { label: "1A", deger: fon.getiri1A },
            { label: "3A", deger: fon.getiri3A },
            { label: "1Y", deger: fon.getiri1Y },
            { label: "Sharpe", deger: fon.sharpeOrani },
          ].map(({ label, deger }) => (
            <div key={label} className="bg-gray-800 rounded-lg py-1.5">
              <div className="text-gray-500 text-xs">{label}</div>
              <div className={`text-sm font-mono font-medium ${getiriRenk(deger)}`}>
                {deger !== null ? (label === "Sharpe" ? deger.toFixed(2) : `${deger >= 0 ? "+" : ""}${deger.toFixed(1)}%`) : "-"}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={() => setAcik(!acik)}
          className="mt-3 w-full flex items-center justify-between text-sm text-gray-400 hover:text-white transition-colors"
        >
          <span>Analiz detayı</span>
          {acik ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {acik && (
        <div className="border-t border-gray-800 p-4 space-y-3">
          {tavsiye.gerekceler.length > 0 && (
            <div>
              <p className="text-green-400 text-xs font-semibold mb-1.5">GÜÇLÜ YÖNLER</p>
              <ul className="space-y-1">
                {tavsiye.gerekceler.map((g, i) => (
                  <li key={i} className="text-gray-300 text-sm flex gap-2">
                    <span className="text-green-500 mt-0.5">✓</span> {g}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tavsiye.uyarilar.length > 0 && (
            <div>
              <p className="text-yellow-400 text-xs font-semibold mb-1.5">RİSKLER</p>
              <ul className="space-y-1">
                {tavsiye.uyarilar.map((u, i) => (
                  <li key={i} className="text-gray-300 text-sm flex gap-2">
                    <span className="text-yellow-500 mt-0.5">⚠</span> {u}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* AI Analiz */}
          {!aiAnaliz && !aiYukleniyor && (
            <button
              onClick={aiAnalizIste}
              className="w-full flex items-center justify-center gap-2 bg-purple-900/40 hover:bg-purple-800/50 border border-purple-700 text-purple-300 rounded-lg py-2 text-sm font-medium transition-colors"
            >
              <Sparkles size={14} /> Claude AI ile Detaylı Analiz
            </button>
          )}

          {aiYukleniyor && (
            <div className="flex items-center gap-2 text-purple-300 text-sm py-2">
              <RefreshCw size={14} className="animate-spin" /> Claude AI analiz yapıyor...
            </div>
          )}

          {aiHata && (
            <p className="text-red-400 text-xs">{aiHata === "API key ayarlanmamış" ? "AI analizi için .env.local dosyasına ANTHROPIC_API_KEY ekleyin." : aiHata}</p>
          )}

          {aiAnaliz && (
            <div className="bg-purple-900/20 border border-purple-800 rounded-lg p-3">
              <div className="flex items-center gap-1.5 mb-2 text-purple-300 text-xs font-semibold">
                <Sparkles size={12} /> CLAUDE AI ANALİZİ
              </div>
              <p className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{aiAnaliz}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function TavsiyeSayfasi() {
  const [seciliProfil, setSeciliProfil] = useState<YatirimciProfili | null>(null)
  const [tavsiyeler, setTavsiyeler] = useState<Tavsiye[]>([])
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [fontip] = useState<FonTipi>("YAT")

  const analizYap = async (profil: YatirimciProfili) => {
    setSeciliProfil(profil)
    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch(`/api/tefas/analiz?fontip=${fontip}`)
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      const analizler: FonAnaliz[] = json.data
      const sonuclar = enIyiFonlar(analizler, profil, 15)
      setTavsiyeler(sonuclar)
    } catch {
      setHata("Veriler yüklenemedi. Lütfen tekrar deneyin.")
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-purple-900/50 border border-purple-700 rounded-2xl mb-4">
            <Brain size={28} className="text-purple-400" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Yatırım Tavsiyesi</h1>
          <p className="text-gray-400">Profilinize göre en uygun fonları algoritmik analiz ve Claude AI ile bulun</p>
        </div>

        {/* Profil seçimi */}
        <div className="grid md:grid-cols-3 gap-4 mb-8">
          {PROFILLER.map(({ id, label, aciklama, icon: Icon, renk }) => (
            <button
              key={id}
              onClick={() => analizYap(id)}
              disabled={yukleniyor}
              className={`border-2 rounded-xl p-5 text-left transition-all hover:scale-[1.02] disabled:opacity-60 ${
                seciliProfil === id ? renk + " border-opacity-100" : "border-gray-700 bg-gray-900 hover:border-gray-500"
              }`}
            >
              <Icon size={24} className={`mb-3 ${id === "muhafazakar" ? "text-blue-400" : id === "dengeli" ? "text-yellow-400" : "text-red-400"}`} />
              <h3 className="font-bold text-white text-lg mb-1">{label}</h3>
              <p className="text-gray-400 text-sm">{aciklama}</p>
            </button>
          ))}
        </div>

        {yukleniyor && (
          <div className="text-center py-16">
            <RefreshCw size={32} className="animate-spin mx-auto text-purple-500 mb-3" />
            <p className="text-gray-400">Fonlar analiz ediliyor...</p>
          </div>
        )}

        {hata && <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 text-red-400 text-sm mb-6">{hata}</div>}

        {tavsiyeler.length > 0 && !yukleniyor && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-white">
                {PROFILLER.find(p => p.id === seciliProfil)?.label} Profili — En İyi {tavsiyeler.length} Fon
              </h2>
              <span className="text-gray-500 text-sm">Algoritmik + AI analiz</span>
            </div>

            <div className="bg-yellow-900/20 border border-yellow-800 rounded-lg p-3 mb-5 text-yellow-400 text-xs">
              ⚠ Bu analizler yatırım tavsiyesi niteliği taşımaz. Geçmiş performans gelecek getiriyi garanti etmez. Yatırım kararlarınızı kendi araştırmanıza dayandırın.
            </div>

            <div className="space-y-3">
              {tavsiyeler.map((t) => (
                <TavsiyeKart key={t.fon.kod} tavsiye={t} profil={seciliProfil!} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
