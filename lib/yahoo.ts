// ABD fonları (ETF + yatırım fonu) veri adaptörü — Yahoo Finance.
//
// Yahoo'nun v8 chart ucu (cookie/crumb GEREKTİRMEZ) günlük fiyat serisini ve
// künye meta'sını (ünvan, para birimi, tür) verir. Metrikler (getiri, volatilite,
// Sharpe, maxDrawdown) kaynaktan bağımsız lib/analysis.ts ile hesaplanır — TEFAS
// fonlarıyla aynı matematik. Sonuç lib/cache.ts ile önbelleklenir.
//
// Not: Gider oranı (expense ratio) Yahoo'nun v10 quoteSummary ucundadır ve
// cookie/crumb ister (şu an erişilemiyor) — bu yüzden burada YOK. İleride SEC
// EDGAR veya bilinen ETF gider sabitleriyle eklenebilir.

import { TefasVeri, KiyasGetiri } from "./types"
import { getiriHesapla, volatiliteHesapla, sharpeHesapla, maxDrawdownHesapla } from "./analysis"
import { tazeVeyaUret } from "./cache"

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
const TTL_MS = (Number(process.env.US_FONLAR_TTL_DK) || 360) * 60_000 // vars. 6 saat

// ABD'de ~%4 risksiz faiz (Sharpe için; TEFAS tarafı %45 kullanır).
export const US_RISKSIZ_GETIRI = 0.04

// Küratörlü evren — popüler ETF'ler ve yatırım fonları. Genişletilebilir.
export const US_ETF = [
  "SPY", "VOO", "IVV", "VTI", "QQQ", "QQQM", "DIA", "IWM", "VEA", "VWO",
  "VXUS", "VT", "VUG", "VTV", "VIG", "VYM", "SCHD", "AGG", "BND", "TLT",
  "LQD", "HYG", "GLD", "SLV", "VNQ", "XLK", "XLF", "XLE", "XLV", "SMH",
  "SOXX", "ARKK",
]
export const US_MUTUAL = [
  "VFIAX", "VTSAX", "FXAIX", "SWPPX", "FZROX", "FCNTX", "VWELX", "VBTLX",
  "FXNAX", "VGTSX", "PRGFX", "AGTHX",
]
export const US_SEMBOLLER = [...US_ETF, ...US_MUTUAL]

export type UsFonTip = "ETF" | "MUTUALFUND"

export interface UsFonAnaliz {
  kod: string
  unvan: string
  tip: UsFonTip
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

interface ChartSonuc {
  meta: { symbol: string; currency: string; instrumentType: string; longName?: string; shortName?: string; regularMarketPrice?: number }
  seri: TefasVeri[]
}

/** Bir sembolün 2 yıllık günlük fiyat serisini + meta'sını getirir. */
async function chartCek(sembol: string): Promise<ChartSonuc | null> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 15000)
  try {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sembol)}?range=2y&interval=1d`,
      { headers: { "User-Agent": UA }, signal: ctrl.signal, cache: "no-store" }
    )
    if (!r.ok) return null
    const j = await r.json()
    const res = j?.chart?.result?.[0]
    if (!res?.timestamp || !res?.indicators?.quote?.[0]?.close) return null

    const ts: number[] = res.timestamp
    const close: (number | null)[] = res.indicators.quote[0].close
    const unvan = res.meta.longName || res.meta.shortName || sembol
    const seri: TefasVeri[] = []
    for (let i = 0; i < ts.length; i++) {
      if (close[i] == null) continue
      seri.push({
        TARIH: String(ts[i] * 1000),
        FONKODU: sembol,
        FONUNVAN: unvan,
        FIYAT: close[i] as number,
        TEDPAYSAYISI: 0,
        KISISAYISI: 0,
        PORTFOYBUYUKLUK: 0,
        BORSABULTENFIYAT: "",
      })
    }
    return seri.length ? { meta: res.meta, seri } : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

function analizEt(c: ChartSonuc): UsFonAnaliz {
  const son = c.seri[c.seri.length - 1]
  return {
    kod: c.meta.symbol,
    unvan: c.meta.longName || c.meta.shortName || c.meta.symbol,
    tip: c.meta.instrumentType === "MUTUALFUND" ? "MUTUALFUND" : "ETF",
    paraBirimi: c.meta.currency || "USD",
    sonFiyat: c.meta.regularMarketPrice ?? son.FIYAT,
    getiri1H: getiriHesapla(c.seri, 7),
    getiri1A: getiriHesapla(c.seri, 30),
    getiri3A: getiriHesapla(c.seri, 90),
    getiri6A: getiriHesapla(c.seri, 180),
    getiri1Y: getiriHesapla(c.seri, 365),
    volatilite: volatiliteHesapla(c.seri),
    sharpeOrani: sharpeHesapla(c.seri, US_RISKSIZ_GETIRI),
    maxDrawdown: maxDrawdownHesapla(c.seri),
  }
}

/** Eşzamanlı (sınırlı) map. */
async function eszamanliMap<T, R>(ogeler: T[], limit: number, fn: (o: T) => Promise<R>): Promise<R[]> {
  const sonuc = new Array<R>(ogeler.length)
  let i = 0
  const isci = async () => { while (i < ogeler.length) { const idx = i++; sonuc[idx] = await fn(ogeler[idx]) } }
  await Promise.all(Array.from({ length: Math.min(limit, ogeler.length) }, isci))
  return sonuc
}

// --- Getiri karşılaştırması (fon vs S&P 500/Nasdaq/Dow/Altın/Tahvil) ---------
// TEFAS'ın fonKiyasGetir'ine (lib/tefas.ts) ABD karşılığı: cookie/crumb
// gerektirmeyen aynı chart ucundan birkaç öncü ABD benchmark'ının aynı dönemdeki
// getirisini çekip fonla birlikte döner. Benchmark serileri paylaşılan anahtarla
// önbelleklenir — her fon detay isteği 5 yeni Yahoo çağrısı tetiklemez.
const US_KIYAS_ETIKET: Record<string, string> = {
  SPY: "S&P 500",
  QQQ: "Nasdaq 100",
  DIA: "Dow Jones 30",
  GLD: "Altın",
  TLT: "Uzun Vadeli Tahvil",
}
const US_KIYAS_SEMBOLLER = Object.keys(US_KIYAS_ETIKET)

/**
 * Bir ABD fonunun/ETF'inin, seçili dönemde S&P 500 / Nasdaq / Dow / Altın /
 * Tahvil ile getiri kıyaslaması. `hedefSeri` çağıran tarafından zaten
 * çekilmiş olduğu için burada tekrar istek atılmaz.
 */
export async function usKiyasGetir(
  hedefKod: string,
  hedefUnvan: string,
  hedefSeri: TefasVeri[],
  gun = 365
): Promise<KiyasGetiri[]> {
  const kod = hedefKod.toUpperCase()
  const semboller = US_KIYAS_SEMBOLLER.filter((s) => s !== kod)

  const sonuc = await tazeVeyaUret<Record<string, number | null>>(
    `us-kiyas-benchmarks:${gun}`,
    TTL_MS,
    async () => {
      const charts = await eszamanliMap(semboller, 6, chartCek)
      const map: Record<string, number | null> = {}
      charts.forEach((c, i) => {
        if (c) map[semboller[i]] = getiriHesapla(c.seri, gun)
      })
      return map
    }
  )

  const satirlar: KiyasGetiri[] = [
    { kod, ad: hedefUnvan, getiri: getiriHesapla(hedefSeri, gun) ?? 0, fonMu: true },
  ]
  for (const s of semboller) {
    const g = sonuc.veri[s]
    if (g !== null && g !== undefined) {
      satirlar.push({ kod: s, ad: US_KIYAS_ETIKET[s], getiri: g, fonMu: false })
    }
  }
  return satirlar
}

/** Tüm küratörlü ABD fonlarının analizi (önbellekli). */
export async function usFonlariGetir(): Promise<UsFonAnaliz[]> {
  const sonuc = await tazeVeyaUret<UsFonAnaliz[]>("us-fonlar", TTL_MS, async () => {
    const charts = await eszamanliMap(US_SEMBOLLER, 8, chartCek)
    return charts.filter((c): c is ChartSonuc => c !== null).map(analizEt)
  })
  return sonuc.veri
}

/**
 * Tek bir ABD fonunun fiyat serisi (TefasVeri[] biçiminde) + analizi.
 * Karşılaştırma/grafik sayfalarının TEFAS ile aynı veri şeklini kullanması içindir.
 * Küratörlü evrenle sınırlı değildir; geçerli herhangi bir sembol çekilebilir.
 */
export async function usFonGecmisGetir(
  sembol: string
): Promise<{ veriler: TefasVeri[]; analiz: UsFonAnaliz; kiyas: KiyasGetiri[] } | null> {
  const kod = sembol.trim().toUpperCase()
  const c = await chartCek(kod)
  if (!c) return null
  const analiz = analizEt(c)
  const kiyas = await usKiyasGetir(kod, analiz.unvan, c.seri, 365).catch(() => [])
  return { veriler: c.seri, analiz, kiyas }
}
