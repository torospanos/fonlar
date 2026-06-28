"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, Sparkles, RefreshCw, Wallet, Shield, TrendingUp, Zap, AlertTriangle } from "lucide-react"
import { FonAnaliz, FonTipi } from "@/lib/types"
import { YatirimciProfili, enIyiFonlar } from "@/lib/recommendation"
import { abdFonuFonAnaliz } from "@/lib/us-map"

const PROFILLER: { id: YatirimciProfili; label: string; aciklama: string; icon: any; renk: string; aktifRenk: string }[] = [
  { id: "muhafazakar", label: "Muhafazakâr", aciklama: "Düşük risk, sermaye koruma", icon: Shield, renk: "border-gray-700 hover:border-blue-700", aktifRenk: "border-blue-600 bg-blue-900/20" },
  { id: "dengeli", label: "Dengeli", aciklama: "Orta risk, dengeli getiri", icon: TrendingUp, renk: "border-gray-700 hover:border-yellow-700", aktifRenk: "border-yellow-600 bg-yellow-900/20" },
  { id: "agresif", label: "Agresif", aciklama: "Yüksek risk, maksimum getiri", icon: Zap, renk: "border-gray-700 hover:border-red-700", aktifRenk: "border-red-600 bg-red-900/20" },
]

const SURELER = ["3 ay", "6 ay", "1 yıl", "3 yıl", "5+ yıl"]
const HIZLI_BUTCE = [10000, 25000, 50000, 100000, 250000, 500000]

function formatPara(v: number, abd = false) {
  return new Intl.NumberFormat(abd ? "en-US" : "tr-TR", { style: "currency", currency: abd ? "USD" : "TRY", maximumFractionDigits: 0 }).format(v)
}

/** Yanıtı güvenle JSON'a çevirir; hata durumunda gerçek mesajı/durum kodunu fırlatır. */
async function jsonVeyaHata(res: Response) {
  if (!res.ok) {
    let mesaj = `Sunucu hatası (HTTP ${res.status})`
    try {
      const j = await res.json()
      if (j?.error) mesaj = j.error
    } catch {
      // gövde JSON değil (örn. ağ geçidi zaman aşımı) — durum kodu mesajı kalsın
    }
    throw new Error(mesaj)
  }
  return res.json()
}

function PortfoyMetni({ metin }: { metin: string }) {
  const satirlar = metin.split("\n")
  return (
    <div className="space-y-1">
      {satirlar.map((satir, i) => {
        if (satir.startsWith("**") && satir.endsWith("**")) {
          return <h3 key={i} className="text-white font-bold mt-4 mb-1 first:mt-0">{satir.replace(/\*\*/g, "")}</h3>
        }
        if (satir.startsWith("🔹")) {
          return <p key={i} className="text-blue-300 font-semibold mt-3">{satir}</p>
        }
        if (satir.startsWith("   - ") || satir.startsWith("- ")) {
          return <p key={i} className="text-gray-300 text-sm ml-4">{satir.replace(/^(\s*- )/, "• ")}</p>
        }
        if (satir.startsWith("⚠️")) {
          return <p key={i} className="text-yellow-400 text-xs mt-3 italic">{satir}</p>
        }
        if (satir.trim() === "") return <div key={i} className="h-1" />
        return <p key={i} className="text-gray-300 text-sm">{satir}</p>
      })}
    </div>
  )
}

export default function PortfoyOlustur() {
  const [butce, setButce] = useState("50000")
  const [profil, setProfil] = useState<YatirimciProfili | null>(null)
  const [sure, setSure] = useState("1 yıl")
  const [fontip] = useState<FonTipi>("YAT")
  const [pazar, setPazar] = useState<"TEFAS" | "ABD">("TEFAS")
  const abd = pazar === "ABD"
  const [sonuc, setSonuc] = useState<string | null>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [adim, setAdim] = useState<"veri" | "ai">("veri")
  const [riskRaporu, setRiskRaporu] = useState<string | null>(null)
  const [riskYukleniyor, setRiskYukleniyor] = useState(false)

  const riskRaporuOlustur = async (portfoyMetni: string) => {
    setRiskYukleniyor(true)
    setRiskRaporu(null)
    try {
      const json = await jsonVeyaHata(await fetch("/api/ai/risk-raporu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portfoyMetni, butce: parseFloat(butce), profil, sure, pazar }),
      }))
      setRiskRaporu(json.rapor)
    } catch (e: any) {
      setRiskRaporu(`Hata: ${e.message}`)
    } finally {
      setRiskYukleniyor(false)
    }
  }

  const portfoyOlustur = async () => {
    if (!profil || !butce) return
    setYukleniyor(true)
    setHata(null)
    setSonuc(null)

    try {
      // 1. Fon verilerini çek (TEFAS analiz ucu veya ABD evreni)
      setAdim("veri")
      let tumFonlar: FonAnaliz[]
      if (abd) {
        const usJson = await jsonVeyaHata(await fetch(`/api/us/fonlar`))
        tumFonlar = (usJson.data as Array<Record<string, unknown>>).map(abdFonuFonAnaliz)
      } else {
        const analizJson = await jsonVeyaHata(await fetch(`/api/tefas/analiz?fontip=${fontip}`))
        tumFonlar = analizJson.data
      }

      if (!tumFonlar?.length) throw new Error("Fon verisi boş döndü, lütfen tekrar deneyin")

      const enIyiler = enIyiFonlar(tumFonlar, profil, 25).map((t) => t.fon)

      // 2. AI ile portföy oluştur
      setAdim("ai")
      const portfoyJson = await jsonVeyaHata(await fetch("/api/ai/portfoy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ butce: parseFloat(butce), profil, sure, fonlar: enIyiler, pazar }),
      }))

      setSonuc(portfoyJson.portfoy)
    } catch (e: any) {
      setHata(e.message || "Portföy oluşturulamadı")
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Wallet size={22} className="text-purple-400" /> AI Portföy Oluşturucu
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Bütçenize ve risk profilinize göre Claude AI ile kişisel portföy</p>
          </div>
        </div>

        {/* Form */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-5 space-y-5">
          {/* Pazar */}
          <div>
            <label className="text-gray-400 text-xs font-medium block mb-2">PAZAR</label>
            <div className="flex bg-gray-800 rounded-lg p-1 w-fit">
              <button onClick={() => setPazar("TEFAS")} className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${!abd ? "bg-purple-600 text-white" : "text-gray-400"}`}>TEFAS (₺)</button>
              <button onClick={() => setPazar("ABD")} className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${abd ? "bg-sky-600 text-white" : "text-gray-400"}`}>ABD ($)</button>
            </div>
            {abd && <p className="text-sky-400/70 text-xs mt-2">ABD ETF ve yatırım fonları (Yahoo Finance, USD). Bütçe USD olarak değerlendirilir.</p>}
          </div>

          {/* Bütçe */}
          <div>
            <label className="text-gray-400 text-xs font-medium block mb-2">YATIRIM BÜTÇESİ ({abd ? "$" : "₺"})</label>
            <input
              type="number"
              value={butce}
              onChange={(e) => setButce(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-lg font-mono focus:outline-none focus:border-purple-500 mb-2"
              placeholder="50000"
            />
            <div className="flex flex-wrap gap-2">
              {HIZLI_BUTCE.map((b) => (
                <button
                  key={b}
                  onClick={() => setButce(b.toString())}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${butce === b.toString() ? "bg-purple-600 text-white" : "bg-gray-800 text-gray-400 hover:text-white"}`}
                >
                  {formatPara(b, abd)}
                </button>
              ))}
            </div>
          </div>

          {/* Risk Profili */}
          <div>
            <label className="text-gray-400 text-xs font-medium block mb-2">RİSK PROFİLİ</label>
            <div className="grid grid-cols-3 gap-3">
              {PROFILLER.map(({ id, label, aciklama, icon: Icon, renk, aktifRenk }) => (
                <button
                  key={id}
                  onClick={() => setProfil(id)}
                  className={`border-2 rounded-xl p-3 text-left transition-all ${profil === id ? aktifRenk : renk + " bg-gray-900"}`}
                >
                  <Icon size={18} className={`mb-1.5 ${id === "muhafazakar" ? "text-blue-400" : id === "dengeli" ? "text-yellow-400" : "text-red-400"}`} />
                  <div className="font-semibold text-sm text-white">{label}</div>
                  <div className="text-gray-500 text-xs mt-0.5">{aciklama}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Yatırım Süresi */}
          <div>
            <label className="text-gray-400 text-xs font-medium block mb-2">YATIRIM SÜRESİ</label>
            <div className="flex flex-wrap gap-2">
              {SURELER.map((s) => (
                <button
                  key={s}
                  onClick={() => setSure(s)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${sure === s ? "bg-purple-600 text-white" : "bg-gray-800 text-gray-400 hover:text-white"}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {hata && (
            <div className="bg-red-900/30 border border-red-700 rounded-lg p-3 text-red-400 text-sm">
              {hata === "API key ayarlanmamış" ? "Claude AI için .env.local dosyasına ANTHROPIC_API_KEY ekleyin." : hata}
            </div>
          )}

          <button
            onClick={portfoyOlustur}
            disabled={yukleniyor || !profil || !butce}
            className="w-full flex items-center justify-center gap-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 disabled:cursor-not-allowed py-3 rounded-xl text-sm font-semibold transition-colors"
          >
            {yukleniyor ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                {adim === "veri" ? "Fon verileri analiz ediliyor..." : "Claude AI portföy oluşturuyor..."}
              </>
            ) : (
              <>
                <Sparkles size={16} /> Portföy Oluştur
              </>
            )}
          </button>
        </div>

        {/* Sonuç */}
        {sonuc && (
          <div className="bg-gray-900 border border-purple-800 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-3 bg-purple-900/30 border-b border-purple-800">
              <Sparkles size={15} className="text-purple-400" />
              <span className="text-purple-300 text-sm font-semibold">CLAUDE AI PORTFÖY ÖNERİSİ</span>
              <span className="ml-auto text-gray-500 text-xs">{formatPara(parseFloat(butce), abd)} · {PROFILLER.find(p => p.id === profil)?.label} · {sure}</span>
            </div>
            <div className="p-5">
              <PortfoyMetni metin={sonuc} />
            </div>
            <div className="px-5 pb-5">
              {!riskRaporu && (
                <button
                  onClick={() => riskRaporuOlustur(sonuc)}
                  disabled={riskYukleniyor}
                  className="w-full flex items-center justify-center gap-2 bg-orange-900/40 hover:bg-orange-800/50 border border-orange-700 text-orange-300 rounded-xl py-2.5 text-sm font-medium transition-colors"
                >
                  {riskYukleniyor ? <RefreshCw size={14} className="animate-spin" /> : <AlertTriangle size={14} />}
                  {riskYukleniyor ? "Risk raporu hazırlanıyor..." : "Risk Raporu Oluştur"}
                </button>
              )}
              {riskRaporu && (
                <div className="bg-orange-900/20 border border-orange-800 rounded-xl p-4 mt-2">
                  <div className="flex items-center gap-2 mb-3 text-orange-300 text-xs font-semibold">
                    <AlertTriangle size={13} /> RİSK RAPORU
                  </div>
                  <PortfoyMetni metin={riskRaporu} />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
