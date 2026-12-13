"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, AreaChart, Area,
} from "recharts"
import { ArrowLeft, ExternalLink, Globe, Sparkles, RefreshCw, Bell, Eye, Check, Award } from "lucide-react"
import { TefasVeri, Alarm, IzlemeFon, KiyasGetiri } from "@/lib/types"
import { fonTavsiyelendir, DERECE_LABEL, DERECE_RENK, YatirimciProfili } from "@/lib/recommendation"
import { abdFonuFonAnaliz } from "@/lib/us-map"

interface UsFonAnaliz {
  kod: string
  unvan: string
  tip: "ETF" | "MUTUALFUND"
  paraBirimi: string
  sonFiyat: number
  getiri1H: number | null
  getiri1A: number | null
  getiri3A: number | null
  getiri6A: number | null
  getiri1Y: number | null
  volatilite: number | null
  sharpeOrani: number | null
  maxDrawdown: number | null
}

interface PersistansSonuc {
  donemGetirileri: number[]
  donemSayisi: number
  kazandiranDonemOrani: number
  otokorelasyon: number | null
  degiskenlikKatsayisi: number | null
  tutarlilikSkoru: number
}

type Periyot = "1H" | "1A" | "3A" | "6A" | "1Y"
const PERIYOT_GUN: Record<Periyot, number> = { "1H": 7, "1A": 30, "3A": 90, "6A": 180, "1Y": 365 }

// İzleme listesi ile aynı depo (bkz. app/izleme-listesi/page.tsx).
const IZLEME_ANAHTAR = "izleme_listesi_v1"

const usd = (v: number) => `$${v.toFixed(2)}`
function getiriRenk(v: number | null) {
  if (v === null) return "text-gray-400"
  return v >= 0 ? "text-green-400" : "text-red-400"
}
function tarihFormat(ts: string): string {
  const d = new Date(Number(ts))
  return `${d.getDate().toString().padStart(2, "0")}.${(d.getMonth() + 1).toString().padStart(2, "0")}.${d.getFullYear()}`
}

export default function AbdFonDetay() {
  const params = useParams()
  const kod = (params.kod as string).toUpperCase()

  const [veriler, setVeriler] = useState<TefasVeri[]>([])
  const [analiz, setAnaliz] = useState<UsFonAnaliz | null>(null)
  const [kiyas, setKiyas] = useState<KiyasGetiri[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [periyot, setPeriyot] = useState<Periyot>("1Y")
  const [secilenProfil, setSecilenProfil] = useState<YatirimciProfili>("dengeli")
  const [aiAnaliz, setAiAnaliz] = useState<string | null>(null)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)
  const [aiHata, setAiHata] = useState<string | null>(null)
  const [izlemede, setIzlemede] = useState(false)
  const [alarmModal, setAlarmModal] = useState(false)
  const [alarmFiyat, setAlarmFiyat] = useState("")
  const [alarmYon, setAlarmYon] = useState<"yukari" | "asagi">("yukari")
  const [persistans, setPersistans] = useState<PersistansSonuc | null>(null)
  const [persistansYorum, setPersistansYorum] = useState<string | null>(null)
  const [persistansYukleniyor, setPersistansYukleniyor] = useState(false)
  const [persistansHata, setPersistansHata] = useState<string | null>(null)

  useEffect(() => {
    const veriCek = async () => {
      setYukleniyor(true)
      setHata(null)
      try {
        const res = await fetch(`/api/us/fon/${kod}`)
        if (!res.ok) {
          let m = `Sunucu hatası (HTTP ${res.status})`
          try { const j = await res.json(); if (j.error) m = j.error } catch {}
          throw new Error(m)
        }
        const json = await res.json()
        setVeriler(json.veriler || [])
        setAnaliz(json.analiz)
        setKiyas(json.kiyas || [])
      } catch (e) {
        setHata(e instanceof Error ? e.message : "Veri alınamadı")
      } finally {
        setYukleniyor(false)
      }
    }
    veriCek()
  }, [kod])

  // Bu fon izleme listesinde mi?
  useEffect(() => {
    const liste: IzlemeFon[] = JSON.parse(localStorage.getItem(IZLEME_ANAHTAR) || "[]")
    setIzlemede(liste.some((f) => f.kod === kod && f.piyasa === "US"))
  }, [kod])

  const izlemeToggle = () => {
    const liste: IzlemeFon[] = JSON.parse(localStorage.getItem(IZLEME_ANAHTAR) || "[]")
    if (liste.some((f) => f.kod === kod && f.piyasa === "US")) {
      localStorage.setItem(IZLEME_ANAHTAR, JSON.stringify(liste.filter((f) => !(f.kod === kod && f.piyasa === "US"))))
      setIzlemede(false)
    } else {
      const yeni: IzlemeFon = {
        kod,
        fontip: "YAT",
        not: "",
        eklemeTarihi: new Date().toISOString(),
        piyasa: "US",
      }
      localStorage.setItem(IZLEME_ANAHTAR, JSON.stringify([...liste, yeni]))
      setIzlemede(true)
    }
  }

  const alarmKaydet = () => {
    if (!alarmFiyat || !analiz) return
    const alarmlar: Alarm[] = JSON.parse(localStorage.getItem("alarmlar") || "[]")
    const yeni: Alarm = {
      id: Date.now().toString(),
      fonKod: kod,
      fonUnvan: analiz.unvan,
      hedefFiyat: parseFloat(alarmFiyat),
      yon: alarmYon,
      aktif: true,
      olusturmaTarihi: new Date().toISOString(),
      piyasa: "US",
    }
    localStorage.setItem("alarmlar", JSON.stringify([...alarmlar, yeni]))
    setAlarmModal(false)
    setAlarmFiyat("")
  }

  const persistansIste = async () => {
    if (!analiz) return
    setPersistansYukleniyor(true)
    setPersistansHata(null)
    setPersistans(null)
    setPersistansYorum(null)
    try {
      const res = await fetch("/api/ai/persistans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kod, unvan: analiz.unvan, piyasa: "US" }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setPersistans(json.sonuc)
      setPersistansYorum(json.yorum)
    } catch (e: unknown) {
      setPersistansHata(e instanceof Error ? e.message : "Tutarlılık analizi alınamadı")
    } finally {
      setPersistansYukleniyor(false)
    }
  }

  const aiAnalizIste = async () => {
    if (!analiz) return
    setAiYukleniyor(true)
    setAiHata(null)
    setAiAnaliz(null)
    try {
      const res = await fetch("/api/ai/analiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fon: abdFonuFonAnaliz(analiz as unknown as Record<string, unknown>),
          profil: secilenProfil,
          mod: "tek_fon",
          pazar: "ABD",
        }),
      })
      if (!res.ok) {
        let m = `Sunucu hatası (HTTP ${res.status})`
        try { const j = await res.json(); if (j.error) m = j.error } catch {}
        throw new Error(m)
      }
      const json = await res.json()
      setAiAnaliz(json.analiz)
    } catch (e) {
      setAiHata(e instanceof Error ? e.message : "AI analizi yapılamadı")
    } finally {
      setAiYukleniyor(false)
    }
  }

  const filtreliVeriler = veriler
    .filter((v) => Number(v.TARIH) >= Date.now() - PERIYOT_GUN[periyot] * 86400000)
    .sort((a, b) => Number(a.TARIH) - Number(b.TARIH))

  const grafikVeri = filtreliVeriler.map((v) => ({ tarih: tarihFormat(v.TARIH), fiyat: v.FIYAT }))
  const ilkFiyat = grafikVeri[0]?.fiyat
  const sonFiyat = grafikVeri[grafikVeri.length - 1]?.fiyat
  const getiri = ilkFiyat && sonFiyat ? ((sonFiyat - ilkFiyat) / ilkFiyat) * 100 : null

  const kiyasSirali = [...kiyas].sort((a, b) => b.getiri - a.getiri)
  const kiyasMaxAbs = kiyas.reduce((m, k) => Math.max(m, Math.abs(k.getiri)), 0)

  const fonAnalizRec = analiz ? abdFonuFonAnaliz(analiz as unknown as Record<string, unknown>) : null
  const tavsiye = fonAnalizRec ? fonTavsiyelendir(fonAnalizRec, secilenProfil, "US") : null

  const MetrikKart = ({ label, deger, renk, alt }: { label: string; deger: string; renk?: string; alt?: string }) => (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <p className="text-gray-500 text-xs mb-1">{label}</p>
      <p className={`text-xl font-bold ${renk || "text-white"}`}>{deger}</p>
      {alt && <p className="text-gray-500 text-xs mt-1">{alt}</p>}
    </div>
  )

  if (yukleniyor) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-400">Yükleniyor…</p>
        </div>
      </div>
    )
  }

  if (hata || !analiz) {
    return (
      <div className="min-h-screen bg-gray-950 text-gray-100">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <Link href="/abd-fonlar" className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-6">
            <ArrowLeft size={18} /> ABD Fonları
          </Link>
          <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 text-red-400 text-sm">
            {hata || "Fon bulunamadı"} — sembolü kontrol edin (örn. SPY, QQQ, VFIAX).
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/abd-fonlar" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white font-mono flex items-center gap-2">
              <Globe size={18} className="text-sky-400" /> {kod}
              <span className={`text-[10px] px-1.5 py-0.5 rounded ${analiz.tip === "ETF" ? "bg-blue-900/50 text-blue-300" : "bg-purple-900/50 text-purple-300"}`}>
                {analiz.tip === "ETF" ? "ETF" : "FON"}
              </span>
            </h1>
            <p className="text-gray-400 text-sm">{analiz.unvan}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={izlemeToggle}
              title={izlemede ? "İzleme listesinden çıkar" : "İzleme listesine ekle"}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors border ${
                izlemede
                  ? "bg-sky-700 hover:bg-sky-600 border-sky-600 text-white"
                  : "bg-sky-900/40 hover:bg-sky-800/50 border-sky-700 text-sky-300"
              }`}
            >
              {izlemede ? <Check size={14} /> : <Eye size={14} />}
              {izlemede ? "İzlemede" : "İzlemeye Al"}
            </button>
            <button
              onClick={() => setAlarmModal(true)}
              className="flex items-center gap-2 bg-yellow-600 hover:bg-yellow-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              <Bell size={14} /> Alarm Kur
            </button>
            <a
              href={`https://finance.yahoo.com/quote/${kod}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              Yahoo&apos;da aç <ExternalLink size={14} />
            </a>
          </div>
        </div>

        {/* Metrik kartları */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
          <MetrikKart label="Son Fiyat" deger={usd(analiz.sonFiyat)} alt={analiz.paraBirimi} />
          <MetrikKart
            label="1 Yıl Getiri"
            deger={analiz.getiri1Y !== null ? `${analiz.getiri1Y >= 0 ? "+" : ""}${analiz.getiri1Y.toFixed(2)}%` : "-"}
            renk={getiriRenk(analiz.getiri1Y)}
          />
          <MetrikKart
            label="3 Ay Getiri"
            deger={analiz.getiri3A !== null ? `${analiz.getiri3A >= 0 ? "+" : ""}${analiz.getiri3A.toFixed(2)}%` : "-"}
            renk={getiriRenk(analiz.getiri3A)}
          />
          <MetrikKart
            label="Sharpe Oranı"
            deger={analiz.sharpeOrani !== null ? analiz.sharpeOrani.toFixed(2) : "-"}
            renk={analiz.sharpeOrani !== null ? (analiz.sharpeOrani > 0 ? "text-green-400" : "text-red-400") : undefined}
            alt="Risk ayarlı getiri (rf ~%4)"
          />
          <MetrikKart
            label="Volatilite"
            deger={analiz.volatilite !== null ? `${analiz.volatilite.toFixed(1)}%` : "-"}
            alt="Yıllıklaştırılmış"
          />
          <MetrikKart
            label="Max Drawdown"
            deger={analiz.maxDrawdown !== null ? `${analiz.maxDrawdown.toFixed(2)}%` : "-"}
            renk="text-red-400"
            alt="En büyük düşüş"
          />
        </div>

        {/* Grafik */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-white">Fiyat Grafiği (USD)</h2>
              {getiri !== null && (
                <span className={`text-sm font-medium ${getiri >= 0 ? "text-green-400" : "text-red-400"}`}>
                  {getiri >= 0 ? "+" : ""}{getiri.toFixed(2)}% ({periyot})
                </span>
              )}
            </div>
            <div className="flex gap-1">
              {(["1H", "1A", "3A", "6A", "1Y"] as Periyot[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriyot(p)}
                  className={`px-3 py-1 rounded text-xs font-medium transition-colors ${periyot === p ? "bg-sky-600 text-white" : "text-gray-400 hover:text-white"}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={grafikVeri}>
              <defs>
                <linearGradient id="abdFiyatGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="tarih" tick={{ fill: "#6b7280", fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} domain={["auto", "auto"]} tickFormatter={(v) => `$${v.toFixed(0)}`} width={60} />
              <Tooltip
                contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                labelStyle={{ color: "#9ca3af" }}
                formatter={(v) => [usd(Number(v)), "Fiyat"]}
              />
              {ilkFiyat && <ReferenceLine y={ilkFiyat} stroke="#374151" strokeDasharray="4 4" />}
              <Area
                type="monotone"
                dataKey="fiyat"
                stroke={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"}
                strokeWidth={2}
                fill="url(#abdFiyatGradient)"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Dönemsel getiriler */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
          <h2 className="font-semibold text-white mb-4">Dönemsel Getiriler</h2>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {([
              { label: "1 Hafta", deger: analiz.getiri1H },
              { label: "1 Ay", deger: analiz.getiri1A },
              { label: "3 Ay", deger: analiz.getiri3A },
              { label: "6 Ay", deger: analiz.getiri6A },
              { label: "1 Yıl", deger: analiz.getiri1Y },
            ] as { label: string; deger: number | null }[]).map(({ label, deger }) => (
              <div key={label} className="text-center p-3 bg-gray-800 rounded-lg">
                <p className="text-gray-500 text-xs mb-1">{label}</p>
                <p className={`font-bold text-lg ${getiriRenk(deger)}`}>
                  {deger !== null ? `${deger >= 0 ? "+" : ""}${deger.toFixed(2)}%` : "-"}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Getiri Karşılaştırması */}
        {kiyasSirali.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
            <h2 className="font-semibold text-white mb-1">Getiri Karşılaştırması</h2>
            <p className="text-gray-500 text-xs mb-4">
              Son 1 yıl — fon, kıyas ölçütleri (S&P 500, Nasdaq 100, Dow Jones, Altın, Uzun Vadeli Tahvil)
            </p>
            <div className="space-y-2">
              {kiyasSirali.map((k) => {
                const genislik = kiyasMaxAbs ? Math.max(2, (Math.abs(k.getiri) / kiyasMaxAbs) * 100) : 0
                return (
                  <div key={k.kod} className={`flex items-center gap-3 ${k.fonMu ? "font-semibold" : ""}`}>
                    <span
                      className={`w-28 sm:w-44 truncate text-sm ${k.fonMu ? "text-sky-300" : "text-gray-300"}`}
                      title={k.ad}
                    >
                      {k.fonMu ? `★ ${k.ad}` : k.ad}
                    </span>
                    <div className="flex-1 bg-gray-800 rounded h-5 overflow-hidden">
                      <div
                        className={`h-full rounded ${k.fonMu ? "bg-sky-500" : k.getiri >= 0 ? "bg-green-600/70" : "bg-red-600/70"}`}
                        style={{ width: `${genislik}%` }}
                      />
                    </div>
                    <span className={`w-20 text-right text-sm font-mono ${getiriRenk(k.getiri)}`}>
                      {k.getiri >= 0 ? "+" : ""}{k.getiri.toFixed(2)}%
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* AI Analiz */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
            <Sparkles size={16} className="text-purple-400" /> AI Yatırım Analizi
          </h2>

          <div className="flex gap-2 mb-4">
            {(["muhafazakar", "dengeli", "agresif"] as YatirimciProfili[]).map((p) => (
              <button
                key={p}
                onClick={() => { setSecilenProfil(p); setAiAnaliz(null) }}
                className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors border capitalize ${secilenProfil === p ? "bg-purple-800/50 border-purple-600 text-white" : "border-gray-700 text-gray-400 hover:text-white"}`}
              >
                {p === "muhafazakar" ? "Muhafazakâr" : p === "dengeli" ? "Dengeli" : "Agresif"}
              </button>
            ))}
          </div>

          {/* Algoritmik sonuç */}
          {tavsiye && (
            <div className="mb-4 space-y-2">
              <div className="flex items-center justify-between bg-gray-800 rounded-lg px-4 py-3">
                <span className="text-gray-400 text-sm">Algoritmik Puan</span>
                <span className={`text-xl font-bold ${tavsiye.puan >= 65 ? "text-green-400" : tavsiye.puan >= 45 ? "text-yellow-400" : "text-red-400"}`}>
                  {tavsiye.puan.toFixed(0)} / 100
                </span>
              </div>
              <div className="flex items-center justify-between bg-gray-800 rounded-lg px-4 py-3">
                <span className="text-gray-400 text-sm">Profil Uyumu</span>
                <span className={`font-bold ${tavsiye.profilUyumu >= 70 ? "text-green-400" : tavsiye.profilUyumu >= 40 ? "text-yellow-400" : "text-red-400"}`}>
                  %{tavsiye.profilUyumu}
                </span>
              </div>
              <div className="flex items-center justify-between bg-gray-800 rounded-lg px-4 py-3">
                <span className="text-gray-400 text-sm">Derece</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${DERECE_RENK[tavsiye.derece]}`}>
                  {DERECE_LABEL[tavsiye.derece]}
                </span>
              </div>

              {tavsiye.gerekceler.length > 0 && (
                <div className="bg-green-900/20 border border-green-900 rounded-lg p-3">
                  <p className="text-green-400 text-xs font-semibold mb-2">GÜÇLÜ YÖNLER</p>
                  {tavsiye.gerekceler.map((g, i) => (
                    <p key={i} className="text-gray-300 text-sm">✓ {g}</p>
                  ))}
                </div>
              )}
              {tavsiye.uyarilar.length > 0 && (
                <div className="bg-yellow-900/20 border border-yellow-900 rounded-lg p-3">
                  <p className="text-yellow-400 text-xs font-semibold mb-2">RİSKLER</p>
                  {tavsiye.uyarilar.map((u, i) => (
                    <p key={i} className="text-gray-300 text-sm">⚠ {u}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {!aiAnaliz && !aiYukleniyor && (
            <button
              onClick={aiAnalizIste}
              className="w-full flex items-center justify-center gap-2 bg-purple-900/40 hover:bg-purple-800/50 border border-purple-700 text-purple-300 rounded-lg py-2.5 text-sm font-medium transition-colors"
            >
              <Sparkles size={14} /> AI ile Detaylı Analiz Yaptır
            </button>
          )}
          {aiYukleniyor && (
            <div className="flex items-center gap-2 justify-center text-purple-300 text-sm py-3">
              <RefreshCw size={14} className="animate-spin" /> AI analiz yapıyor…
            </div>
          )}
          {aiHata && <p className="text-red-400 text-xs mt-2">{aiHata}</p>}
          {aiAnaliz && (
            <div className="bg-purple-900/20 border border-purple-800 rounded-xl p-4 mt-2">
              <div className="flex items-center gap-1.5 mb-3 text-purple-300 text-xs font-semibold">
                <Sparkles size={12} /> AI ANALİZİ
              </div>
              <div className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{aiAnaliz}</div>
            </div>
          )}
        </div>

        {/* Performans Tutarlılığı (Persistence) */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mt-4">
          <h2 className="font-semibold text-white mb-1 flex items-center gap-2">
            <Award size={16} className="text-amber-400" /> Performans Tutarlılığı
          </h2>
          <p className="text-gray-500 text-xs mb-4">
            Fonun ~90 günlük dönemlere bölünmüş getiri geçmişinden türetilen tutarlılık skoru — tek dönemlik şansı, uzun vadeli istikrardan ayırmayı amaçlar.
          </p>

          {!persistans && !persistansYukleniyor && (
            <button
              onClick={persistansIste}
              className="w-full flex items-center justify-center gap-2 bg-amber-900/40 hover:bg-amber-800/50 border border-amber-700 text-amber-300 rounded-lg py-2.5 text-sm font-medium transition-colors"
            >
              <Award size={14} /> Tutarlılık Skorunu Hesapla
            </button>
          )}

          {persistansYukleniyor && (
            <div className="flex items-center gap-2 justify-center text-amber-300 text-sm py-3">
              <RefreshCw size={14} className="animate-spin" /> Geçmiş dönemler analiz ediliyor...
            </div>
          )}

          {persistansHata && (
            <p className="text-red-400 text-xs mt-2">{persistansHata}</p>
          )}

          {persistans && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-gray-800 rounded-lg px-3 py-3 text-center">
                  <p className="text-gray-500 text-xs mb-1">Tutarlılık Skoru</p>
                  <p className={`text-xl font-bold ${persistans.tutarlilikSkoru >= 65 ? "text-green-400" : persistans.tutarlilikSkoru >= 40 ? "text-yellow-400" : "text-red-400"}`}>
                    {persistans.tutarlilikSkoru.toFixed(0)} / 100
                  </p>
                </div>
                <div className="bg-gray-800 rounded-lg px-3 py-3 text-center">
                  <p className="text-gray-500 text-xs mb-1">Kazandıran Dönem</p>
                  <p className="text-xl font-bold text-white">%{persistans.kazandiranDonemOrani.toFixed(0)}</p>
                </div>
                <div className="bg-gray-800 rounded-lg px-3 py-3 text-center">
                  <p className="text-gray-500 text-xs mb-1">Otokorelasyon</p>
                  <p className="text-xl font-bold text-white">
                    {persistans.otokorelasyon !== null ? persistans.otokorelasyon.toFixed(2) : "-"}
                  </p>
                </div>
                <div className="bg-gray-800 rounded-lg px-3 py-3 text-center">
                  <p className="text-gray-500 text-xs mb-1">Dönem Sayısı</p>
                  <p className="text-xl font-bold text-white">{persistans.donemSayisi}</p>
                </div>
              </div>

              <div className="flex items-end gap-1 h-16">
                {persistans.donemGetirileri.map((g, i) => {
                  const maxAbs = Math.max(...persistans.donemGetirileri.map((v) => Math.abs(v)), 1)
                  const yukseklik = Math.max(4, (Math.abs(g) / maxAbs) * 100)
                  return (
                    <div key={i} className="flex-1 flex flex-col justify-end h-full" title={`Çeyrek ${i + 1}: ${g >= 0 ? "+" : ""}${g.toFixed(2)}%`}>
                      <div
                        className={`rounded-sm ${g >= 0 ? "bg-green-600/70" : "bg-red-600/70"}`}
                        style={{ height: `${yukseklik}%` }}
                      />
                    </div>
                  )
                })}
              </div>

              {persistansYorum && (
                <div className="bg-amber-900/20 border border-amber-800 rounded-xl p-4">
                  <div className="flex items-center gap-1.5 mb-3 text-amber-300 text-xs font-semibold">
                    <Sparkles size={12} /> AI YORUMU
                  </div>
                  <div className="text-gray-300 text-sm whitespace-pre-wrap leading-relaxed">{persistansYorum}</div>
                </div>
              )}
            </div>
          )}
        </div>

        <p className="text-gray-700 text-xs mt-6 text-center">
          Veriler Yahoo Finance&apos;ten alınır, USD cinsindendir. Sharpe oranı ABD risksiz faizine (~%4) göre hesaplanır.
          Bilgilendirme amaçlıdır; yatırım tavsiyesi değildir.
        </p>
      </div>

      {/* Alarm Modal */}
      {alarmModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-6 w-full max-w-sm">
            <h3 className="font-bold text-white text-lg mb-4">Fiyat Alarmı — {kod}</h3>
            <div className="mb-4">
              <label className="text-gray-400 text-sm block mb-2">Hedef Fiyat ($)</label>
              <input
                type="number"
                value={alarmFiyat}
                onChange={(e) => setAlarmFiyat(e.target.value)}
                placeholder={analiz.sonFiyat.toFixed(2)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="mb-6">
              <label className="text-gray-400 text-sm block mb-2">Yön</label>
              <div className="flex gap-2">
                <button onClick={() => setAlarmYon("yukari")} className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${alarmYon === "yukari" ? "bg-green-600 text-white" : "bg-gray-800 text-gray-400"}`}>
                  ↑ Yukarı geçince
                </button>
                <button onClick={() => setAlarmYon("asagi")} className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${alarmYon === "asagi" ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
                  ↓ Aşağı geçince
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setAlarmModal(false)} className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 py-2 rounded-lg text-sm transition-colors">İptal</button>
              <button onClick={alarmKaydet} className="flex-1 bg-sky-600 hover:bg-sky-500 text-white py-2 rounded-lg text-sm font-medium transition-colors">Kaydet</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
