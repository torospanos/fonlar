"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { ArrowLeft, RefreshCw, Coins, ArrowRight, ChevronDown } from "lucide-react"
import {
  GiderSatiri,
  dahaUcuzMuadiller,
  gecisTasarrufu,
  kategoriyeGoreGrupla,
} from "@/lib/gider"

function formatPara(v: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(v)
}
function pct(v: number | null) {
  return v == null ? "—" : `%${v.toFixed(2)}`
}

const YIL_SECENEK = [1, 3, 5, 10]

export default function GiderKarsilastirma() {
  const [satirlar, setSatirlar] = useState<GiderSatiri[]>([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [hata, setHata] = useState<string | null>(null)
  const [seciliKod, setSeciliKod] = useState("")
  const [tutar, setTutar] = useState(100000)
  const [yil, setYil] = useState(5)
  const [acikKategori, setAcikKategori] = useState<string | null>(null)

  const veriCek = async () => {
    setYukleniyor(true)
    setHata(null)
    try {
      const res = await fetch("/api/tefas/gider")
      const json = await res.json()
      if (json.error) throw new Error(json.error)
      setSatirlar(json.data)
    } catch (e) {
      setHata(e instanceof Error ? e.message : "Veri alınamadı")
    } finally {
      setYukleniyor(false)
    }
  }
  useEffect(() => { veriCek() }, [])

  const gruplar = useMemo(() => kategoriyeGoreGrupla(satirlar), [satirlar])
  const kategoriler = useMemo(
    () => Object.entries(gruplar).sort((a, b) => b[1].length - a[1].length),
    [gruplar]
  )
  const secili = useMemo(() => satirlar.find((s) => s.kod === seciliKod) || null, [satirlar, seciliKod])
  const muadiller = useMemo(() => (secili ? dahaUcuzMuadiller(secili, satirlar) : []), [secili, satirlar])

  // Seçilebilecek fonlar: kategoriye göre, içinde koda göre
  const secenekler = useMemo(
    () => [...satirlar].sort((a, b) => a.kategori.localeCompare(b.kategori, "tr") || a.kod.localeCompare(b.kod)),
    [satirlar]
  )

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-gray-400 hover:text-white transition-colors"><ArrowLeft size={20} /></Link>
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <Coins size={20} className="text-yellow-400" /> Gider Karşılaştırma
              </h1>
              <p className="text-gray-500 text-sm mt-0.5">Aynı kategoride daha ucuz muadil fon — yönetim ücreti getiriyi bileşik olarak yer</p>
            </div>
          </div>
          <button onClick={veriCek} disabled={yukleniyor} className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 px-3 py-2 rounded-lg text-sm transition-colors disabled:opacity-50">
            <RefreshCw size={14} className={yukleniyor ? "animate-spin" : ""} /> Yenile
          </button>
        </div>

        {hata && <div className="bg-red-900/30 border border-red-700 rounded-lg p-4 text-red-400 text-sm mb-4">{hata}</div>}

        {yukleniyor ? (
          <div className="flex flex-col items-center justify-center py-32 gap-3">
            <RefreshCw size={32} className="animate-spin text-yellow-500" />
            <p className="text-gray-400">Gider verileri yükleniyor…</p>
          </div>
        ) : satirlar.length === 0 ? (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center text-gray-400">
            <Coins size={36} className="mx-auto mb-3 opacity-30" />
            <p className="text-lg text-white mb-1">Henüz gider verisi yok</p>
            <p className="text-sm mb-3">Gider (yönetim ücreti) verisi KAP&apos;tan kazınır. Terminalde çalıştırın:</p>
            <code className="bg-black/40 text-yellow-300 text-xs px-3 py-2 rounded-lg inline-block">node scripts/gider-cek.mjs --limit=250</code>
          </div>
        ) : (
          <>
            {/* Kontroller */}
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 mb-5">
              <div className="grid sm:grid-cols-3 gap-4 items-end">
                <div className="sm:col-span-1">
                  <label className="text-gray-500 text-xs block mb-1.5">Fonunuz (karşılaştır)</label>
                  <select
                    value={seciliKod}
                    onChange={(e) => setSeciliKod(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-yellow-600"
                  >
                    <option value="">— Fon seçin —</option>
                    {secenekler.map((s) => (
                      <option key={s.kod} value={s.kod}>{s.kod} · %{s.yonetimUcretiYillik} · {s.unvan.substring(0, 28)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-gray-500 text-xs block mb-1.5">Yatırım tutarı (₺)</label>
                  <input
                    type="number"
                    value={tutar}
                    onChange={(e) => setTutar(Math.max(0, Number(e.target.value)))}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-yellow-600"
                  />
                </div>
                <div>
                  <label className="text-gray-500 text-xs block mb-1.5">Vade (yıl)</label>
                  <div className="flex gap-1.5">
                    {YIL_SECENEK.map((y) => (
                      <button key={y} onClick={() => setYil(y)}
                        className={`flex-1 px-2 py-2 rounded-lg text-sm transition-colors ${yil === y ? "bg-yellow-700 text-white" : "bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>
                        {y}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Seçili fon → muadiller */}
            {secili && (
              <div className="mb-6">
                {muadiller.length > 0 ? (
                  <>
                    {(() => {
                      const enUcuz = muadiller[0]
                      const t = gecisTasarrufu(secili.yonetimUcretiYillik, enUcuz.yonetimUcretiYillik, tutar, yil)
                      return (
                        <div className="bg-gradient-to-br from-yellow-900/30 to-gray-900 border border-yellow-700 rounded-xl p-5 mb-3">
                          <div className="flex items-center gap-2 text-sm text-yellow-300 font-semibold mb-2">
                            <Coins size={16} /> EN İYİ FIRSAT
                          </div>
                          <p className="text-white text-lg font-bold flex flex-wrap items-center gap-2">
                            <span className="font-mono text-gray-300">{secili.kod} (%{secili.yonetimUcretiYillik})</span>
                            <ArrowRight size={18} className="text-yellow-400" />
                            <span className="font-mono text-green-300">{enUcuz.kod} (%{enUcuz.yonetimUcretiYillik})</span>
                          </p>
                          <p className="text-gray-300 text-sm mt-2">
                            Aynı kategoride (<span className="text-gray-200">{secili.kategori}</span>) %{t.ucretFarki.toFixed(2)} daha düşük ücret.
                            {" "}{formatPara(tutar)} için yıllık <span className="text-green-400 font-bold">~{formatPara(t.yillik)}</span>,
                            {" "}{yil} yılda bileşik <span className="text-green-400 font-bold">~{formatPara(t.toplam)}</span> tasarruf.
                          </p>
                        </div>
                      )
                    })()}

                    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                      <div className="px-4 py-2.5 bg-gray-800 text-gray-400 text-xs font-semibold">DAHA UCUZ MUADİLLER · {secili.kategori}</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-gray-500 text-xs uppercase">
                            <tr>
                              <th className="px-4 py-2 text-left">Fon</th>
                              <th className="px-4 py-2 text-right">Yön. Ücreti</th>
                              <th className="px-4 py-2 text-right">1Y Getiri</th>
                              <th className="px-4 py-2 text-right">Yıllık Tasarruf</th>
                              <th className="px-4 py-2 text-right">{yil} Yıl Bileşik</th>
                            </tr>
                          </thead>
                          <tbody>
                            {muadiller.map((m) => {
                              const t = gecisTasarrufu(secili.yonetimUcretiYillik, m.yonetimUcretiYillik, tutar, yil)
                              return (
                                <tr key={m.kod} className="border-t border-gray-800 hover:bg-gray-800/40">
                                  <td className="px-4 py-2.5">
                                    <Link href={`/fon/${m.kod}`} className="font-mono font-bold text-blue-400 hover:underline">{m.kod}</Link>
                                    <span className="text-gray-500 text-xs block">{m.unvan.substring(0, 34)}</span>
                                  </td>
                                  <td className="px-4 py-2.5 text-right font-mono text-green-400">%{m.yonetimUcretiYillik}</td>
                                  <td className={`px-4 py-2.5 text-right font-mono ${m.getiri1Y != null && secili.getiri1Y != null && m.getiri1Y >= secili.getiri1Y ? "text-green-400" : "text-gray-400"}`}>{pct(m.getiri1Y)}</td>
                                  <td className="px-4 py-2.5 text-right font-mono text-green-400">~{formatPara(t.yillik)}</td>
                                  <td className="px-4 py-2.5 text-right font-mono text-green-400 font-bold">~{formatPara(t.toplam)}</td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="bg-gray-900 border border-gray-700 rounded-xl p-5 text-center text-gray-400 text-sm">
                    <span className="text-green-400 font-medium">{secili.kod}</span> bu kategoride (gider verisi olan fonlar arasında) en ucuzlardan — daha ucuz muadil bulunamadı.
                  </div>
                )}
              </div>
            )}

            {/* Kategori bazlı ücret sıralaması */}
            <h2 className="text-gray-400 text-sm font-semibold mb-2">KATEGORİYE GÖRE ÜCRET SIRALAMASI</h2>
            <div className="space-y-2">
              {kategoriler.map(([kategori, fonlar]) => {
                const acik = acikKategori === kategori
                const enUcuz = fonlar[0].yonetimUcretiYillik
                const enPahali = fonlar[fonlar.length - 1].yonetimUcretiYillik
                return (
                  <div key={kategori} className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                    <button onClick={() => setAcikKategori(acik ? null : kategori)} className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-800/50 transition-colors">
                      <span className="text-white font-medium text-sm">{kategori} <span className="text-gray-500">({fonlar.length})</span></span>
                      <span className="flex items-center gap-3 text-xs">
                        <span className="text-gray-500">ücret %{enUcuz}–%{enPahali}</span>
                        <ChevronDown size={16} className={`text-gray-500 transition-transform ${acik ? "rotate-180" : ""}`} />
                      </span>
                    </button>
                    {acik && (
                      <div className="overflow-x-auto border-t border-gray-800">
                        <table className="w-full text-sm">
                          <thead className="text-gray-500 text-xs uppercase">
                            <tr>
                              <th className="px-4 py-2 text-left">Fon</th>
                              <th className="px-4 py-2 text-right">Yön. Ücreti</th>
                              <th className="px-4 py-2 text-right">1Y Getiri</th>
                              <th className="px-4 py-2 text-right">Büyüklük</th>
                            </tr>
                          </thead>
                          <tbody>
                            {fonlar.map((f, i) => (
                              <tr key={f.kod} onClick={() => setSeciliKod(f.kod)}
                                className={`border-t border-gray-800 cursor-pointer hover:bg-gray-800/40 ${i === 0 ? "bg-green-900/15" : i === fonlar.length - 1 && fonlar.length > 1 ? "bg-red-900/10" : ""}`}>
                                <td className="px-4 py-2">
                                  <span className="font-mono font-bold text-blue-400">{f.kod}</span>
                                  <span className="text-gray-500 text-xs ml-2">{f.unvan.substring(0, 38)}</span>
                                </td>
                                <td className={`px-4 py-2 text-right font-mono ${i === 0 ? "text-green-400 font-bold" : "text-gray-300"}`}>%{f.yonetimUcretiYillik}</td>
                                <td className="px-4 py-2 text-right font-mono text-gray-400">{pct(f.getiri1Y)}</td>
                                <td className="px-4 py-2 text-right font-mono text-gray-500 text-xs">{f.portfoyBuyukluk > 0 ? formatPara(f.portfoyBuyukluk) : "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <p className="text-gray-700 text-xs mt-5 text-center">
              Yönetim ücretleri KAP&apos;tan alınır; düzenli güncellemek için <code className="text-gray-600">scripts/gider-cek.mjs</code> periyodik çalıştırılır.
              Bileşik tasarruf, bakiyenin yılda %30 büyüdüğü varsayımıyla iki ücret senaryosunun farkıdır — yalnızca tahminîdir.
              Fon değiştirmeden önce çıkış/giriş komisyonu ve stopaj etkisini de değerlendirin.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
