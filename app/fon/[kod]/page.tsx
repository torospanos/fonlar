"use client"

import { useEffect, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import Link from "next/link"
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, AreaChart, Area,
  PieChart, Pie, Cell
} from "recharts"
import { ArrowLeft, Bell, Sparkles, RefreshCw, TrendingUp, Eye, Check, Award } from "lucide-react"
import { TefasVeri, FonAnaliz, Alarm, IzlemeFon } from "@/lib/types"
import { fonTavsiyelendir, DERECE_LABEL, DERECE_RENK, YatirimciProfili } from "@/lib/recommendation"
import { reelGetiri, EnflasyonDonem, Donem } from "@/lib/enflasyon"
import AiMetni from "@/components/AiMetni"
import { mevduatKiyasla, ASGARI_GECEN_DONEM } from "@/lib/mevduat"

type Periyot = "1H" | "1A" | "3A" | "6A" | "1Y"

type KiyasGetiri = { kod: string; ad: string; getiri: number; fonMu: boolean }

interface PersistansSonuc {
  donemGetirileri: number[]
  donemSayisi: number
  kazandiranDonemOrani: number
  otokorelasyon: number | null
  degiskenlikKatsayisi: number | null
  tutarlilikSkoru: number
}

const PERIYOT_GUN: Record<Periyot, number> = {
  "1H": 7, "1A": 30, "3A": 90, "6A": 180, "1Y": 365
}

// İzleme listesi ile aynı depo (bkz. app/izleme-listesi/page.tsx).
const IZLEME_ANAHTAR = "izleme_listesi_v1"

function getiriRenk(deger: number | null): string {
  if (deger === null) return "text-gray-400"
  return deger >= 0 ? "text-green-400" : "text-red-400"
}

function tarihFormat(ts: string): string {
  const d = new Date(Number(ts))
  return `${d.getDate().toString().padStart(2, "0")}.${(d.getMonth() + 1).toString().padStart(2, "0")}.${d.getFullYear()}`
}

const DAGILIM_RENKLER = [
  "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#ec4899", "#06b6d4",
  "#ef4444", "#84cc16", "#f97316", "#14b8a6", "#8b5cf6", "#eab308",
]

export default function FonDetay() {
  const params = useParams()
  const searchParams = useSearchParams()
  const kod = (params.kod as string).toUpperCase()
  const fontip = searchParams.get("fontip") || "YAT"

  const [veriler, setVeriler] = useState<TefasVeri[]>([])
  const [analiz, setAnaliz] = useState<FonAnaliz | null>(null)
  const [dagilim, setDagilim] = useState<Record<string, number>>({})
  const [kiyas, setKiyas] = useState<KiyasGetiri[]>([])
  const [enflasyon, setEnflasyon] = useState<EnflasyonDonem | null>(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [izlemede, setIzlemede] = useState(false)
  const [periyot, setPeriyot] = useState<Periyot>("3A")
  const [alarmModal, setAlarmModal] = useState(false)
  const [alarmFiyat, setAlarmFiyat] = useState("")
  const [alarmYon, setAlarmYon] = useState<"yukari" | "asagi">("yukari")
  const [aiAnaliz, setAiAnaliz] = useState<string | null>(null)
  const [aiYukleniyor, setAiYukleniyor] = useState(false)
  const [aiHata, setAiHata] = useState<string | null>(null)
  const [secilenProfil, setSecilenProfil] = useState<YatirimciProfili>("dengeli")
  const [sentiment, setSentiment] = useState<string | null>(null)
  const [sentimentYukleniyor, setSentimentYukleniyor] = useState(false)
  const [persistans, setPersistans] = useState<PersistansSonuc | null>(null)
  const [persistansYorum, setPersistansYorum] = useState<string | null>(null)
  const [persistansYukleniyor, setPersistansYukleniyor] = useState(false)
  const [persistansHata, setPersistansHata] = useState<string | null>(null)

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
        body: JSON.stringify({ kod, unvan: analiz.unvan, fontip }),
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

  const sentimentIste = async () => {
    if (!analiz) return
    setSentimentYukleniyor(true)
    try {
      const res = await fetch("/api/ai/sentiment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fon: analiz }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setSentiment(json.sentiment)
    } catch (e: any) {
      setSentiment(`Hata: ${e.message}`)
    } finally {
      setSentimentYukleniyor(false)
    }
  }

  useEffect(() => {
    const veriCek = async () => {
      setYukleniyor(true)
      try {
        const res = await fetch(`/api/tefas/fon/${kod}?fontip=${fontip}&gun=365`)
        const json = await res.json()
        setVeriler(json.veriler || [])
        setAnaliz(json.analiz)
        setDagilim(json.dagilim || {})
        setKiyas(json.kiyas || [])
      } finally {
        setYukleniyor(false)
      }
    }
    veriCek()
  }, [kod, fontip])

  // Reel getiri için TÜFE (tüm fonlar için aynı; ayrı ve bloklamayan çağrı)
  useEffect(() => {
    fetch(`/api/tefas/enflasyon?fontip=${fontip}`)
      .then((r) => r.json())
      .then((j) => { if (j.enflasyon) setEnflasyon(j.enflasyon) })
      .catch(() => {})
  }, [fontip])

  // Mevduat kıyası için mevduat getirisi (yalnızca yatırım fonlarında gösterilir)
  const [mevduat, setMevduat] = useState<EnflasyonDonem | null>(null)
  useEffect(() => {
    if (fontip === "EMK") return
    fetch("/api/tefas/mevduat")
      .then((r) => r.json())
      .then((j) => { if (j.mevduat) setMevduat(j.mevduat) })
      .catch(() => {})
  }, [fontip])
  const mevduatKiyas = analiz && mevduat && fontip !== "EMK" ? mevduatKiyasla(analiz, mevduat) : null

  // Bu fon izleme listesinde mi?
  useEffect(() => {
    const liste: IzlemeFon[] = JSON.parse(localStorage.getItem(IZLEME_ANAHTAR) || "[]")
    setIzlemede(liste.some((f) => f.kod === kod))
  }, [kod])

  const izlemeToggle = () => {
    const liste: IzlemeFon[] = JSON.parse(localStorage.getItem(IZLEME_ANAHTAR) || "[]")
    if (liste.some((f) => f.kod === kod)) {
      localStorage.setItem(IZLEME_ANAHTAR, JSON.stringify(liste.filter((f) => f.kod !== kod)))
      setIzlemede(false)
    } else {
      const yeni: IzlemeFon = {
        kod,
        fontip: fontip === "EMK" ? "EMK" : "YAT",
        not: "",
        eklemeTarihi: new Date().toISOString(),
        piyasa: "TR",
      }
      localStorage.setItem(IZLEME_ANAHTAR, JSON.stringify([...liste, yeni]))
      setIzlemede(true)
    }
  }

  const filtreliVeriler = veriler
    .filter((v) => {
      const gun = PERIYOT_GUN[periyot]
      const sinir = Date.now() - gun * 24 * 60 * 60 * 1000
      return Number(v.TARIH) >= sinir
    })
    .sort((a, b) => Number(a.TARIH) - Number(b.TARIH))

  const grafikVeri = filtreliVeriler.map((v) => ({
    tarih: tarihFormat(v.TARIH),
    fiyat: v.FIYAT,
    ts: Number(v.TARIH),
  }))

  const ilkFiyat = grafikVeri[0]?.fiyat
  const sonFiyat = grafikVeri[grafikVeri.length - 1]?.fiyat
  const getiri = ilkFiyat && sonFiyat ? ((sonFiyat - ilkFiyat) / ilkFiyat) * 100 : null

  const dagilimVeri = Object.entries(dagilim)
    .map(([ad, oran]) => ({ ad, oran }))
    .sort((a, b) => b.oran - a.oran)

  const kiyasSirali = [...kiyas].sort((a, b) => b.getiri - a.getiri)
  const kiyasMaxAbs = kiyas.reduce((m, k) => Math.max(m, Math.abs(k.getiri)), 0)

  const aiAnalizIste = async () => {
    if (!analiz) return
    setAiYukleniyor(true)
    setAiHata(null)
    setAiAnaliz(null)
    try {
      const res = await fetch("/api/ai/analiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fon: analiz, profil: secilenProfil, mod: "tek_fon" }),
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
      piyasa: "TR",
    }
    localStorage.setItem("alarmlar", JSON.stringify([...alarmlar, yeni]))
    setAlarmModal(false)
    setAlarmFiyat("")
  }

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
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-gray-400">Yükleniyor...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-white font-mono flex items-center gap-2">
              {kod}
              {mevduatKiyas && !mevduatKiyas.veriHatasi && mevduatKiyas.donemSayisi >= ASGARI_GECEN_DONEM && (
                <Link
                  href="/mevduati-gecenler"
                  title="Vergi sonrası getirinin mevduatı geçtiği dönem sayısı (1A/3A/6A/1Y)"
                  className={`font-sans text-xs font-medium px-2 py-0.5 rounded ${
                    mevduatKiyas.gecti ? "bg-emerald-900/50 text-emerald-300" : "bg-gray-800 text-gray-400"
                  }`}
                >
                  {mevduatKiyas.gecti ? "Mevduat+" : "Mevduatın altında"} · {mevduatKiyas.gecenDonem}/{mevduatKiyas.donemSayisi} dönem
                </Link>
              )}
            </h1>
            <p className="text-gray-400 text-sm">{analiz?.unvan}</p>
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
          </div>
        </div>

        {/* Metrik kartları */}
        {analiz && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <MetrikKart label="Son Fiyat" deger={`₺${analiz.sonFiyat.toFixed(6)}`} />
            <MetrikKart
              label="1 Yıl Getiri"
              deger={analiz.getiri1Y !== null ? `${analiz.getiri1Y >= 0 ? "+" : ""}${analiz.getiri1Y.toFixed(2)}%` : "-"}
              renk={analiz.getiri1Y !== null ? (analiz.getiri1Y >= 0 ? "text-green-400" : "text-red-400") : undefined}
            />
            <MetrikKart
              label="Sharpe Oranı"
              deger={analiz.sharpeOrani !== null ? analiz.sharpeOrani.toFixed(2) : "-"}
              renk={analiz.sharpeOrani !== null ? (analiz.sharpeOrani > 0 ? "text-green-400" : "text-red-400") : undefined}
              alt="Risk ayarlı getiri"
            />
            <MetrikKart
              label="Max Drawdown"
              deger={analiz.maxDrawdown !== null ? `${analiz.maxDrawdown.toFixed(2)}%` : "-"}
              renk="text-red-400"
              alt="En büyük düşüş"
            />
            <MetrikKart
              label="Volatilite"
              deger={analiz.volatilite !== null ? `${analiz.volatilite.toFixed(1)}%` : "-"}
              alt="Yıllıklaştırılmış"
            />
            <MetrikKart
              label="Portföy Büyüklüğü"
              deger={`₺${(analiz.portfoyBuyukluk / 1_000_000).toFixed(1)}M`}
            />
            <MetrikKart label="Yatırımcı Sayısı" deger={analiz.kisiSayisi.toLocaleString("tr-TR")} />
            <MetrikKart
              label="3 Ay Getiri"
              deger={analiz.getiri3A !== null ? `${analiz.getiri3A >= 0 ? "+" : ""}${analiz.getiri3A.toFixed(2)}%` : "-"}
              renk={analiz.getiri3A !== null ? (analiz.getiri3A >= 0 ? "text-green-400" : "text-red-400") : undefined}
            />
          </div>
        )}

        {/* Grafik */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-semibold text-white">Fiyat Grafiği</h2>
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
                  className={`px-3 py-1 rounded text-xs font-medium transition-colors ${periyot === p ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={grafikVeri}>
              <defs>
                <linearGradient id="fiyatGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis dataKey="tarih" tick={{ fill: "#6b7280", fontSize: 11 }} interval="preserveStartEnd" />
              <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} domain={["auto", "auto"]} tickFormatter={(v) => v.toFixed(4)} width={80} />
              <Tooltip
                contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                labelStyle={{ color: "#9ca3af" }}
                formatter={(v: any) => [`₺${(v as number).toFixed(6)}`, "Fiyat"]}
              />
              {ilkFiyat && <ReferenceLine y={ilkFiyat} stroke="#374151" strokeDasharray="4 4" />}
              <Area
                type="monotone"
                dataKey="fiyat"
                stroke={getiri !== null && getiri >= 0 ? "#22c55e" : "#ef4444"}
                strokeWidth={2}
                fill="url(#fiyatGradient)"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Dönemsel getiriler */}
        {analiz && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="font-semibold text-white">Dönemsel Getiriler</h2>
              {enflasyon?.["1Y"] != null && (
                <span className="text-gray-500 text-xs">
                  reel = enflasyondan arındırılmış · yıllık TÜFE %{enflasyon["1Y"].toFixed(1)}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {([
                { label: "1 Hafta", deger: analiz.getiri1H, donem: null },
                { label: "1 Ay", deger: analiz.getiri1A, donem: "1A" },
                { label: "3 Ay", deger: analiz.getiri3A, donem: "3A" },
                { label: "6 Ay", deger: analiz.getiri6A, donem: "6A" },
                { label: "1 Yıl", deger: analiz.getiri1Y, donem: "1Y" },
              ] as { label: string; deger: number | null; donem: Donem | null }[]).map(({ label, deger, donem }) => {
                const reel = reelGetiri(deger, donem && enflasyon ? enflasyon[donem] : null)
                return (
                  <div key={label} className="text-center p-3 bg-gray-800 rounded-lg">
                    <p className="text-gray-500 text-xs mb-1">{label}</p>
                    <p className={`font-bold text-lg ${getiriRenk(deger)}`}>
                      {deger !== null ? `${deger >= 0 ? "+" : ""}${deger.toFixed(2)}%` : "-"}
                    </p>
                    {reel !== null && (
                      <p className={`text-[11px] mt-0.5 ${reel >= 0 ? "text-green-500/80" : "text-red-500/80"}`}>
                        reel {reel >= 0 ? "+" : ""}{reel.toFixed(1)}%
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Getiri Karşılaştırması */}
        {kiyasSirali.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mt-4">
            <h2 className="font-semibold text-white mb-1">Getiri Karşılaştırması</h2>
            <p className="text-gray-500 text-xs mb-4">
              Son 1 yıl — fon, kıyas ölçütleri (altın, BIST, döviz, mevduat, TÜFE) ve kendi kategorisi
            </p>
            <div className="space-y-2">
              {kiyasSirali.map((k) => {
                const genislik = kiyasMaxAbs ? Math.max(2, (Math.abs(k.getiri) / kiyasMaxAbs) * 100) : 0
                return (
                  <div key={k.kod} className={`flex items-center gap-3 ${k.fonMu ? "font-semibold" : ""}`}>
                    <span
                      className={`w-28 sm:w-44 truncate text-sm ${k.fonMu ? "text-blue-300" : "text-gray-300"}`}
                      title={k.ad}
                    >
                      {k.fonMu ? `★ ${k.ad}` : k.ad}
                    </span>
                    <div className="flex-1 bg-gray-800 rounded h-5 overflow-hidden">
                      <div
                        className={`h-full rounded ${k.fonMu ? "bg-blue-500" : k.getiri >= 0 ? "bg-green-600/70" : "bg-red-600/70"}`}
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

        {/* Varlık Dağılımı */}
        {dagilimVeri.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mt-4">
            <h2 className="font-semibold text-white mb-4">Varlık Dağılımı</h2>
            <div className="grid md:grid-cols-2 gap-4 items-center">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={dagilimVeri}
                    dataKey="oran"
                    nameKey="ad"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={2}
                  >
                    {dagilimVeri.map((_, i) => (
                      <Cell key={i} fill={DAGILIM_RENKLER[i % DAGILIM_RENKLER.length]} stroke="#0a0a0a" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111827", border: "1px solid #374151", borderRadius: "8px" }}
                    formatter={(v: any) => [`%${(v as number).toFixed(2)}`, ""]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2">
                {dagilimVeri.map((d, i) => (
                  <div key={d.ad} className="flex items-center gap-2 text-sm">
                    <span
                      className="w-3 h-3 rounded-sm flex-shrink-0"
                      style={{ backgroundColor: DAGILIM_RENKLER[i % DAGILIM_RENKLER.length] }}
                    />
                    <span className="text-gray-300 flex-1 truncate" title={d.ad}>{d.ad}</span>
                    <span className="text-white font-medium font-mono">%{d.oran.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Algoritmik + AI Analiz */}
        {analiz && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mt-4">
            <h2 className="font-semibold text-white mb-4 flex items-center gap-2">
              <Sparkles size={16} className="text-purple-400" /> Yatırım Analizi
            </h2>

            {/* Profil seçimi */}
            <div className="flex gap-2 mb-4">
              {(["muhafazakar", "dengeli", "agresif"] as YatirimciProfili[]).map((p) => {
                const tavsiye = fonTavsiyelendir(analiz, p)
                return (
                  <button
                    key={p}
                    onClick={() => { setSecilenProfil(p); setAiAnaliz(null) }}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors border ${secilenProfil === p ? "bg-purple-800/50 border-purple-600 text-white" : "border-gray-700 text-gray-400 hover:text-white"}`}
                  >
                    <div className="capitalize mb-1">{p === "muhafazakar" ? "Muhafazakâr" : p === "dengeli" ? "Dengeli" : "Agresif"}</div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${DERECE_RENK[tavsiye.derece]}`}>
                      {DERECE_LABEL[tavsiye.derece]}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Algoritmik sonuç */}
            {(() => {
              const tavsiye = fonTavsiyelendir(analiz, secilenProfil)
              return (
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
              )
            })()}

            {/* Claude AI */}
            {!aiAnaliz && !aiYukleniyor && (
              <button
                onClick={aiAnalizIste}
                className="w-full flex items-center justify-center gap-2 bg-purple-900/40 hover:bg-purple-800/50 border border-purple-700 text-purple-300 rounded-lg py-2.5 text-sm font-medium transition-colors"
              >
                <Sparkles size={14} /> Claude AI ile Detaylı Analiz Yaptır
              </button>
            )}

            {aiYukleniyor && (
              <div className="flex items-center gap-2 justify-center text-purple-300 text-sm py-3">
                <RefreshCw size={14} className="animate-spin" /> Claude AI analiz yapıyor...
              </div>
            )}

            {aiHata && (
              <p className="text-red-400 text-xs mt-2">
                {aiHata === "API key ayarlanmamış"
                  ? "AI analizi için .env.local dosyasına ANTHROPIC_API_KEY ekleyin."
                  : aiHata}
              </p>
            )}

            {aiAnaliz && (
              <div className="bg-purple-900/20 border border-purple-800 rounded-xl p-4 mt-2">
                <div className="flex items-center gap-1.5 mb-3 text-purple-300 text-xs font-semibold">
                  <Sparkles size={12} /> CLAUDE AI ANALİZİ
                </div>
                <AiMetni metin={aiAnaliz} />
              </div>
            )}
          </div>
        )}

        {/* Sentiment Analizi */}
        {analiz && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mt-4">
            <h2 className="font-semibold text-white mb-3 flex items-center gap-2">
              <TrendingUp size={16} className="text-cyan-400" /> Piyasa Sentiment Analizi
            </h2>
            {!sentiment && !sentimentYukleniyor && (
              <button
                onClick={sentimentIste}
                className="w-full flex items-center justify-center gap-2 bg-cyan-900/40 hover:bg-cyan-800/50 border border-cyan-700 text-cyan-300 rounded-lg py-2.5 text-sm font-medium transition-colors"
              >
                <TrendingUp size={14} /> Bu Fon Kategorisinin Piyasa Havasını Analiz Et
              </button>
            )}
            {sentimentYukleniyor && (
              <div className="flex items-center gap-2 justify-center text-cyan-300 text-sm py-3">
                <RefreshCw size={14} className="animate-spin" /> Piyasa analiz ediliyor...
              </div>
            )}
            {sentiment && (
              <div className="bg-cyan-900/20 border border-cyan-800 rounded-xl p-4">
                <AiMetni metin={sentiment} />
              </div>
            )}
          </div>
        )}

        {/* Performans Tutarlılığı (Persistence) */}
        {analiz && (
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
              <p className="text-red-400 text-xs mt-2">
                {persistansHata === "API key ayarlanmamış"
                  ? "Bu analiz için .env.local dosyasına GROQ_API_KEY ekleyin."
                  : persistansHata}
              </p>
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
                    <AiMetni metin={persistansYorum} />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Alarm Modal */}
      {alarmModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-6 w-full max-w-sm">
            <h3 className="font-bold text-white text-lg mb-4">Fiyat Alarmı — {kod}</h3>
            <div className="mb-4">
              <label className="text-gray-400 text-sm block mb-2">Hedef Fiyat (₺)</label>
              <input
                type="number"
                value={alarmFiyat}
                onChange={(e) => setAlarmFiyat(e.target.value)}
                placeholder={analiz?.sonFiyat.toFixed(4)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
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
              <button onClick={alarmKaydet} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg text-sm font-medium transition-colors">Kaydet</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
