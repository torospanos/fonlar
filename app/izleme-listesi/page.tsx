"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { ArrowLeft, Plus, Trash2, RefreshCw, Eye, StickyNote, X, TrendingUp, TrendingDown, Minus } from "lucide-react"
import { FonAnaliz, IzlemeFon, Piyasa } from "@/lib/types"
import { abdFonuFonAnaliz } from "@/lib/us-map"

interface IzlemeFonDetay extends IzlemeFon {
  analiz: FonAnaliz | null
  yukleniyor: boolean
}

const DEPO_ANAHTAR = "izleme_listesi_v1"

function getiriRenk(v: number | null) {
  if (v === null) return "text-gray-500"
  if (v > 0) return "text-green-400"
  if (v < 0) return "text-red-400"
  return "text-gray-400"
}

// Aynı kod TR ve ABD tarafında çakışabileceğinden kalemler piyasa+kod ile anahtarlanır (alarmlar sayfasıyla aynı).
function fonAnahtari(f: { kod: string; piyasa?: Piyasa }) {
  return `${f.piyasa === "US" ? "US" : "TR"}:${f.kod}`
}

function getiriGoster(v: number | null) {
  if (v === null) return "—"
  return `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`
}

export default function IzmeListesi() {
  const [liste, setListe] = useState<IzlemeFon[]>([])
  const [detaylar, setDetaylar] = useState<Record<string, FonAnaliz | null>>({})
  const [yukleniyorlar, setYukleniyorlar] = useState<Record<string, boolean>>({})
  const [formAcik, setFormAcik] = useState(false)
  const [yeniFonKod, setYeniFonKod] = useState("")
  const [yeniPiyasa, setYeniPiyasa] = useState<Piyasa>("TR")
  const [yeniFontip, setYeniFontip] = useState<"YAT" | "EMK">("YAT")
  const [yeniNot, setYeniNot] = useState("")
  const [notDuzenle, setNotDuzenle] = useState<string | null>(null)
  const [notMetni, setNotMetni] = useState("")
  const [hata, setHata] = useState<string | null>(null)
  const [tumYukleniyor, setTumYukleniyor] = useState(false)
  const [aramaMetni, setAramaMetni] = useState("")

  useEffect(() => {
    const kayitli = localStorage.getItem(DEPO_ANAHTAR)
    if (kayitli) {
      const parsed: IzlemeFon[] = JSON.parse(kayitli)
      setListe(parsed)
    }
  }, [])

  useEffect(() => {
    if (liste.length > 0) guncelle()
  }, [liste.length])

  const kaydet = (yeniListe: IzlemeFon[]) => {
    setListe(yeniListe)
    localStorage.setItem(DEPO_ANAHTAR, JSON.stringify(yeniListe))
  }

  const guncelle = async () => {
    if (liste.length === 0) return
    setTumYukleniyor(true)

    const trKalemler = liste.filter(f => f.piyasa !== "US")
    const usKalemler = liste.filter(f => f.piyasa === "US")

    const yeniDetaylar: Record<string, FonAnaliz | null> = {}

    // TR fonları toplu uçtan çekilir; liste yalnızca ABD fonlarından oluşuyorsa TEFAS'a hiç
    // gidilmez. Yanlış tiple kaydedilmiş fonlar da bulunabilsin diye iki tip birden aranır.
    // ABD fonlarının toplu ucu olmadığı için tek tek çekilir. İki taraf paralel çalışır.
    const trIs = (async () => {
      if (trKalemler.length === 0) return
      const sonuclar = await Promise.allSettled(
        (["YAT", "EMK"] as const).map(tip => fetch(`/api/tefas/analiz?fontip=${tip}`).then(r => r.json()))
      )
      const tumTrFonlar: FonAnaliz[] = sonuclar.flatMap(r => r.status === "fulfilled" ? r.value.data || [] : [])
      for (const item of trKalemler) {
        yeniDetaylar[fonAnahtari(item)] = tumTrFonlar.find(f => f.kod === item.kod) || null
      }
    })()

    const usIs = Promise.all(usKalemler.map(async (item) => {
      try {
        const res = await fetch(`/api/us/fon/${item.kod}`)
        const json = await res.json()
        yeniDetaylar[fonAnahtari(item)] = json.analiz ? abdFonuFonAnaliz(json.analiz) : null
      } catch {
        yeniDetaylar[fonAnahtari(item)] = null
      }
    }))

    await Promise.all([trIs, usIs])

    setDetaylar(yeniDetaylar)
    setTumYukleniyor(false)
  }

  const fonEkle = async () => {
    const kod = yeniFonKod.trim().toUpperCase()
    if (!kod) return
    if (liste.find(f => fonAnahtari(f) === fonAnahtari({ kod, piyasa: yeniPiyasa }))) {
      setHata("Bu fon zaten listede")
      return
    }

    setHata(null)
    const yeni: IzlemeFon = {
      kod,
      fontip: yeniFontip,
      not: yeniNot.trim(),
      eklemeTarihi: new Date().toISOString(),
      piyasa: yeniPiyasa,
    }
    const yeniListe = [...liste, yeni]
    kaydet(yeniListe)
    setYeniFonKod("")
    setYeniNot("")
    setFormAcik(false)
  }

  const fonKaldir = (anahtar: string) => {
    kaydet(liste.filter(f => fonAnahtari(f) !== anahtar))
    setDetaylar(prev => { const k = { ...prev }; delete k[anahtar]; return k })
  }

  const notKaydet = (anahtar: string) => {
    kaydet(liste.map(f => fonAnahtari(f) === anahtar ? { ...f, not: notMetni } : f))
    setNotDuzenle(null)
  }

  const filtrelenmis = liste.filter(f =>
    !aramaMetni || f.kod.includes(aramaMetni.toUpperCase()) ||
    (detaylar[fonAnahtari(f)]?.unvan || "").toLowerCase().includes(aramaMetni.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-5xl mx-auto px-4 py-6">

        {/* Başlık */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Eye size={20} className="text-sky-400 shrink-0" /> İzleme Listesi
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Takip etmek istediğiniz fonları listeleyin</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={guncelle}
              disabled={tumYukleniyor || liste.length === 0}
              className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-40 text-gray-300 px-3 py-2 rounded-lg text-sm transition-colors"
            >
              <RefreshCw size={13} className={tumYukleniyor ? "animate-spin" : ""} />
              Güncelle
            </button>
            <button
              onClick={() => setFormAcik(!formAcik)}
              className="flex items-center gap-1.5 bg-sky-700 hover:bg-sky-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            >
              <Plus size={14} /> Fon Ekle
            </button>
          </div>
        </div>

        {/* Fon ekleme formu */}
        {formAcik && (
          <div className="bg-gray-900 border border-sky-800 rounded-xl p-4 mb-5">
            <h3 className="text-white font-medium mb-3">Yeni Fon Ekle</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-3">
              <div>
                <label className="text-gray-500 text-xs block mb-1">Piyasa</label>
                <div className="flex bg-gray-800 rounded-lg p-1 h-[38px]">
                  <button onClick={() => setYeniPiyasa("TR")} className={`flex-1 rounded text-xs font-medium transition-colors ${yeniPiyasa === "TR" ? "bg-sky-600 text-white" : "text-gray-400"}`}>TR</button>
                  <button onClick={() => setYeniPiyasa("US")} className={`flex-1 rounded text-xs font-medium transition-colors ${yeniPiyasa === "US" ? "bg-sky-600 text-white" : "text-gray-400"}`}>ABD</button>
                </div>
              </div>
              <div>
                <label className="text-gray-500 text-xs block mb-1">Fon Kodu</label>
                <input
                  type="text"
                  value={yeniFonKod}
                  onChange={e => setYeniFonKod(e.target.value.toUpperCase())}
                  onKeyDown={e => e.key === "Enter" && fonEkle()}
                  placeholder={yeniPiyasa === "US" ? "örn: SPY" : "örn: AAK"}
                  maxLength={6}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-sky-600"
                />
              </div>
              {yeniPiyasa === "TR" ? (
                <div>
                  <label className="text-gray-500 text-xs block mb-1">Fon Tipi</label>
                  <div className="flex bg-gray-800 rounded-lg p-1 h-[38px]">
                    <button onClick={() => setYeniFontip("YAT")} className={`flex-1 rounded text-xs font-medium transition-colors ${yeniFontip === "YAT" ? "bg-sky-600 text-white" : "text-gray-400"}`}>YAT</button>
                    <button onClick={() => setYeniFontip("EMK")} className={`flex-1 rounded text-xs font-medium transition-colors ${yeniFontip === "EMK" ? "bg-sky-600 text-white" : "text-gray-400"}`}>EMK</button>
                  </div>
                </div>
              ) : <div />}
              <div>
                <label className="text-gray-500 text-xs block mb-1">Not (opsiyonel)</label>
                <input
                  type="text"
                  value={yeniNot}
                  onChange={e => setYeniNot(e.target.value)}
                  placeholder="Neden takip ediyorsunuz?"
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-sky-600"
                />
              </div>
            </div>
            {hata && <p className="text-red-400 text-xs mb-2">{hata}</p>}
            <div className="flex gap-2">
              <button onClick={fonEkle} className="bg-sky-700 hover:bg-sky-600 text-white px-5 py-2 rounded-lg text-sm font-medium transition-colors">Ekle</button>
              <button onClick={() => { setFormAcik(false); setHata(null) }} className="bg-gray-700 hover:bg-gray-600 text-gray-300 px-4 py-2 rounded-lg text-sm transition-colors">İptal</button>
            </div>
          </div>
        )}

        {liste.length === 0 ? (
          <div className="text-center py-24 text-gray-600">
            <Eye size={48} className="mx-auto mb-4 opacity-20" />
            <p className="text-lg mb-1">İzleme listeniz boş</p>
            <p className="text-sm">Yukarıdan fon ekleyerek takibe başlayın</p>
          </div>
        ) : (
          <>
            {/* Arama */}
            <input
              type="text"
              value={aramaMetni}
              onChange={e => setAramaMetni(e.target.value)}
              placeholder="Fon kodu veya adı ara..."
              className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-sm mb-4 focus:outline-none focus:border-sky-600 placeholder-gray-600"
            />

            {/* Özet satırı */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              {[
                { label: "Takip Edilen", deger: liste.length.toString(), renk: "text-sky-400" },
                {
                  label: "Ortalama 1A",
                  deger: (() => {
                    const arr = liste.map(f => detaylar[fonAnahtari(f)]?.getiri1A).filter(v => v !== null && v !== undefined) as number[]
                    return arr.length ? `${(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)}%` : "—"
                  })(),
                  renk: "text-white"
                },
                {
                  label: "Ortalama 1Y",
                  deger: (() => {
                    const arr = liste.map(f => detaylar[fonAnahtari(f)]?.getiri1Y).filter(v => v !== null && v !== undefined) as number[]
                    return arr.length ? `${(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)}%` : "—"
                  })(),
                  renk: "text-white"
                },
                {
                  label: "Pozitif 1A",
                  deger: (() => {
                    const arr = liste.map(f => detaylar[fonAnahtari(f)]?.getiri1A).filter(v => v !== null && v !== undefined) as number[]
                    const poz = arr.filter(v => v > 0).length
                    return arr.length ? `${poz}/${arr.length}` : "—"
                  })(),
                  renk: "text-green-400"
                },
              ].map(({ label, deger, renk }) => (
                <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-3">
                  <p className="text-gray-500 text-xs mb-1">{label}</p>
                  <p className={`text-lg font-bold ${renk}`}>{deger}</p>
                </div>
              ))}
            </div>

            {/* Liste */}
            <div className="space-y-2">
              {filtrelenmis.map(item => {
                const analiz = detaylar[fonAnahtari(item)]
                const yukleniyor = yukleniyorlar[fonAnahtari(item)] || tumYukleniyor
                const abd = item.piyasa === "US"

                return (
                  <div key={fonAnahtari(item)} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                    <div className="flex flex-wrap items-start gap-3">

                      {/* Fon bilgisi */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <Link href={abd ? `/abd-fon/${item.kod}` : `/fon/${item.kod}?fontip=${item.fontip}`} className="font-mono font-bold text-sky-400 hover:text-sky-300 text-lg transition-colors">
                            {item.kod}
                          </Link>
                          <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">{abd ? "ABD" : item.fontip}</span>
                          {yukleniyor && <RefreshCw size={12} className="animate-spin text-gray-500" />}
                        </div>
                        {analiz ? (
                          <p className="text-gray-400 text-xs truncate">{analiz.unvan}</p>
                        ) : (
                          <p className="text-gray-600 text-xs">{yukleniyor ? "Yükleniyor..." : "Veri yok"}</p>
                        )}
                      </div>

                      {/* Metrikler */}
                      {analiz && (
                        <div className="flex gap-4 text-right">
                          <div>
                            <p className="text-gray-600 text-xs mb-0.5">Fiyat</p>
                            <p className="text-white font-mono text-sm">{abd ? "$" : "₺"}{analiz.sonFiyat.toFixed(abd ? 2 : 4)}</p>
                          </div>
                          <div>
                            <p className="text-gray-600 text-xs mb-0.5">1 Ay</p>
                            <p className={`font-mono text-sm font-medium ${getiriRenk(analiz.getiri1A)}`}>
                              {getiriGoster(analiz.getiri1A)}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-600 text-xs mb-0.5">1 Yıl</p>
                            <p className={`font-mono text-sm font-medium ${getiriRenk(analiz.getiri1Y)}`}>
                              {getiriGoster(analiz.getiri1Y)}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-600 text-xs mb-0.5">Sharpe</p>
                            <p className={`font-mono text-sm ${analiz.sharpeOrani !== null ? (analiz.sharpeOrani > 0 ? "text-green-400" : "text-red-400") : "text-gray-500"}`}>
                              {analiz.sharpeOrani !== null ? analiz.sharpeOrani.toFixed(2) : "—"}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Sil butonu */}
                      <button
                        onClick={() => fonKaldir(fonAnahtari(item))}
                        className="text-gray-700 hover:text-red-400 transition-colors mt-1"
                        title="Listeden kaldır"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    {/* Not alanı */}
                    <div className="mt-3 border-t border-gray-800 pt-3">
                      {notDuzenle === fonAnahtari(item) ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={notMetni}
                            onChange={e => setNotMetni(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") notKaydet(fonAnahtari(item)); if (e.key === "Escape") setNotDuzenle(null) }}
                            placeholder="Notunuzu yazın..."
                            autoFocus
                            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-sky-600"
                          />
                          <button onClick={() => notKaydet(fonAnahtari(item))} className="bg-sky-700 hover:bg-sky-600 text-white px-3 py-1.5 rounded-lg text-xs transition-colors">Kaydet</button>
                          <button onClick={() => setNotDuzenle(null)} className="text-gray-500 hover:text-white px-2 py-1.5 text-xs transition-colors">İptal</button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setNotDuzenle(fonAnahtari(item)); setNotMetni(item.not) }}
                          className="flex items-center gap-1.5 text-xs text-gray-600 hover:text-gray-400 transition-colors"
                        >
                          <StickyNote size={12} />
                          {item.not ? <span className="text-gray-400">{item.not}</span> : <span>Not ekle...</span>}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {filtrelenmis.length === 0 && (
              <div className="text-center py-12 text-gray-600 text-sm">Aramanızla eşleşen fon bulunamadı</div>
            )}

            <p className="text-gray-700 text-xs text-center mt-5">Veriler tarayıcınızda saklanır.</p>
          </>
        )}
      </div>
    </div>
  )
}
