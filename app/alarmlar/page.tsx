"use client"

import { useEffect, useState, useCallback } from "react"
import Link from "next/link"
import { ArrowLeft, Bell, BellOff, Trash2, CheckCircle, Sparkles, RefreshCw, ChevronDown, ChevronUp } from "lucide-react"
import { Alarm } from "@/lib/types"
import AiMetni from "@/components/AiMetni"

function AlarmAiYorum({ alarm, guncelFiyat }: { alarm: Alarm; guncelFiyat: number }) {
  const [analiz, setAnaliz] = useState<string | null>(null)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [acik, setAcik] = useState(false)

  const analizIste = async () => {
    setYukleniyor(true)
    try {
      const res = await fetch("/api/ai/alarm-analiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fonKod: alarm.fonKod,
          fonUnvan: alarm.fonUnvan,
          hedefFiyat: alarm.hedefFiyat,
          guncelFiyat,
          yon: alarm.yon,
          piyasa: alarm.piyasa || "TR",
        }),
      })
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setAnaliz(json.analiz)
      setAcik(true)
    } catch (e: any) {
      setAnaliz(`Hata: ${e.message}`)
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div className="mt-2">
      {!analiz && (
        <button
          onClick={analizIste}
          disabled={yukleniyor}
          className="flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 transition-colors"
        >
          {yukleniyor ? <RefreshCw size={11} className="animate-spin" /> : <Sparkles size={11} />}
          {yukleniyor ? "AI analiz yapıyor..." : "AI ile açıkla"}
        </button>
      )}
      {analiz && (
        <div>
          <button
            onClick={() => setAcik(!acik)}
            className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors mb-1"
          >
            <Sparkles size={11} />
            AI Yorumu
            {acik ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
          </button>
          {acik && (
            <div className="bg-purple-900/20 border border-purple-800 rounded-lg p-2.5">
              <AiMetni metin={analiz} kucuk />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function Alarmlar() {
  const [alarmlar, setAlarmlar] = useState<Alarm[]>([])
  const [guncelFiyatlar, setGuncelFiyatlar] = useState<Record<string, number>>({})
  const [kontrol, setKontrol] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const kayitli = localStorage.getItem("alarmlar")
    if (kayitli) setAlarmlar(JSON.parse(kayitli))
  }, [])

  const fiyatGuncelle = useCallback(async () => {
    const aktifAlarmlar = alarmlar.filter((a) => a.aktif)
    if (!aktifAlarmlar.length) return

    // Aynı kod TR ve US tarafında teorik olarak çakışabileceğinden piyasa+kod ile anahtarla.
    const takipler = new Map<string, { kod: string; piyasa: "TR" | "US" }>()
    for (const a of aktifAlarmlar) {
      const piyasa = a.piyasa === "US" ? "US" : "TR"
      takipler.set(`${piyasa}:${a.fonKod}`, { kod: a.fonKod, piyasa })
    }
    const yeniFiyatlar: Record<string, number> = {}
    const yeniKontrol: Record<string, boolean> = {}

    await Promise.all(
      [...takipler.entries()].map(async ([anahtar, { kod, piyasa }]) => {
        try {
          if (piyasa === "US") {
            const res = await fetch(`/api/us/fon/${kod}`)
            const json = await res.json()
            if (json.analiz?.sonFiyat) yeniFiyatlar[anahtar] = json.analiz.sonFiyat
          } else {
            const res = await fetch(`/api/tefas/fon/${kod}?gun=7`)
            const json = await res.json()
            if (json.veriler?.length) {
              const sirali = [...json.veriler].sort((a: any, b: any) => Number(b.TARIH) - Number(a.TARIH))
              yeniFiyatlar[anahtar] = sirali[0].FIYAT
            }
          }
        } catch {}
      })
    )

    // Alarm kontrolü
    const guncelAlarmlar = alarmlar.map((alarm) => {
      if (!alarm.aktif) return alarm
      const fiyat = yeniFiyatlar[`${alarm.piyasa === "US" ? "US" : "TR"}:${alarm.fonKod}`]
      if (!fiyat) return alarm

      const tetiklendi =
        (alarm.yon === "yukari" && fiyat >= alarm.hedefFiyat) ||
        (alarm.yon === "asagi" && fiyat <= alarm.hedefFiyat)

      if (tetiklendi) {
        yeniKontrol[alarm.id] = true
        // Browser bildirimi
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          new Notification(`Fon Alarmı: ${alarm.fonKod}`, {
            body: `${alarm.fonKod} fiyatı ${fiyat.toFixed(4)} oldu! Hedef: ${alarm.hedefFiyat}`,
          })
        }
        return { ...alarm, aktif: false }
      }
      return alarm
    })

    setGuncelFiyatlar(yeniFiyatlar)
    setKontrol(yeniKontrol)
    setAlarmlar(guncelAlarmlar)
    localStorage.setItem("alarmlar", JSON.stringify(guncelAlarmlar))
  }, [alarmlar])

  useEffect(() => {
    fiyatGuncelle()
    const interval = setInterval(fiyatGuncelle, 60000) // Her dakika kontrol
    return () => clearInterval(interval)
  }, [alarmlar.length])

  const bildirimIzniAl = async () => {
    if ("Notification" in window) {
      await Notification.requestPermission()
    }
  }

  const alarmSil = (id: string) => {
    const yeni = alarmlar.filter((a) => a.id !== id)
    setAlarmlar(yeni)
    localStorage.setItem("alarmlar", JSON.stringify(yeni))
  }

  const alarmToggle = (id: string) => {
    const yeni = alarmlar.map((a) => (a.id === id ? { ...a, aktif: !a.aktif } : a))
    setAlarmlar(yeni)
    localStorage.setItem("alarmlar", JSON.stringify(yeni))
  }

  const bildirimDurumu =
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported"

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-3xl mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <h1 className="text-2xl font-bold">Fiyat Alarmları</h1>
        </div>

        {bildirimDurumu !== "granted" && (
          <div className="bg-yellow-900/30 border border-yellow-700 rounded-xl p-4 mb-6">
            <p className="text-yellow-400 text-sm mb-2">Browser bildirimleri kapalı. Alarmları sesli almak için izin verin.</p>
            <button
              onClick={bildirimIzniAl}
              className="bg-yellow-600 hover:bg-yellow-500 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
            >
              Bildirim İzni Ver
            </button>
          </div>
        )}

        {alarmlar.length === 0 ? (
          <div className="text-center py-24 text-gray-600">
            <Bell size={40} className="mx-auto mb-3 opacity-30" />
            <p className="text-lg mb-2">Henüz alarm yok</p>
            <p className="text-sm">Fon detay sayfasından alarm kurabilirsiniz</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alarmlar.map((alarm) => {
              const abd = alarm.piyasa === "US"
              const paraSembolu = abd ? "$" : "₺"
              const guncelFiyat = guncelFiyatlar[`${abd ? "US" : "TR"}:${alarm.fonKod}`]
              const tetiklendi = kontrol[alarm.id]
              const farkYuzde = guncelFiyat
                ? ((guncelFiyat - alarm.hedefFiyat) / alarm.hedefFiyat) * 100
                : null

              return (
                <div
                  key={alarm.id}
                  className={`bg-gray-900 border rounded-xl p-4 flex items-center gap-4 ${
                    tetiklendi
                      ? "border-green-600 bg-green-900/20"
                      : alarm.aktif
                      ? "border-gray-700"
                      : "border-gray-800 opacity-60"
                  }`}
                >
                  <div className={`p-2 rounded-full ${alarm.yon === "yukari" ? "bg-green-900/50" : "bg-red-900/50"}`}>
                    <Bell size={16} className={alarm.yon === "yukari" ? "text-green-400" : "text-red-400"} />
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-mono font-bold text-blue-400">{alarm.fonKod}</span>
                      {abd && <span className="text-[10px] bg-sky-900/50 text-sky-300 px-1.5 py-0.5 rounded">ABD</span>}
                      {tetiklendi && <span className="text-green-400 text-xs flex items-center gap-1"><CheckCircle size={12} /> Tetiklendi!</span>}
                    </div>
                    <p className="text-gray-400 text-xs">{alarm.fonUnvan?.substring(0, 50)}</p>
                    <div className="flex gap-4 mt-1.5 text-sm">
                      <span className="text-gray-400">
                        {alarm.yon === "yukari" ? "↑ Yukarı:" : "↓ Aşağı:"} <span className="text-white font-mono">{paraSembolu}{alarm.hedefFiyat}</span>
                      </span>
                      {guncelFiyat && (
                        <span className="text-gray-400">
                          Şu an: <span className="text-white font-mono">{paraSembolu}{guncelFiyat.toFixed(abd ? 2 : 6)}</span>
                          {farkYuzde !== null && (
                            <span className={`ml-1 ${Math.abs(farkYuzde) < 2 ? "text-yellow-400" : "text-gray-500"}`}>
                              ({farkYuzde >= 0 ? "+" : ""}{farkYuzde.toFixed(2)}% uzakta)
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                    {tetiklendi && guncelFiyat && (
                      <AlarmAiYorum alarm={alarm} guncelFiyat={guncelFiyat} />
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => alarmToggle(alarm.id)}
                      className={`p-2 rounded-lg transition-colors ${alarm.aktif ? "bg-gray-700 hover:bg-gray-600 text-white" : "bg-gray-800 text-gray-600 hover:text-gray-400"}`}
                      title={alarm.aktif ? "Alarmı duraklat" : "Alarmı etkinleştir"}
                    >
                      {alarm.aktif ? <Bell size={14} /> : <BellOff size={14} />}
                    </button>
                    <button
                      onClick={() => alarmSil(alarm.id)}
                      className="p-2 rounded-lg bg-gray-800 hover:bg-red-900/50 text-gray-600 hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="mt-6 text-center">
          <p className="text-gray-600 text-xs">Alarmlar her dakika kontrol edilir. Uygulama açık kaldığı sürece çalışır.</p>
        </div>
      </div>
    </div>
  )
}
