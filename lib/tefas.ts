import { TefasVeri, FonAnaliz, FonTipi, KiyasGetiri } from "./types"
import { fonAnalizEt } from "./analysis"
import { dayanikliVeri, tazeVeyaUret, saltOnbellek } from "./cache"
import { blobAktif, blobOku, blobYaz } from "./blob-onbellek"

// TEFAS yeni site API'si. Eski www.tefas.gov.tr/api/DB/* uçları (BindHistoryInfo,
// BindHistoryAllocation, BindComparisonFundReturns) kaldırıldı — hepsi 404 dönüyor.
// Artık yalnızca /api/funds/* (mobil uygulama) JSON uçları çalışıyor. Bu çağrılar
// sunucu tarafından (route handler / Node) cookie'siz gider.
//
// Doğrulanmış çalışan uçlar:
//   fonGetir            { dil }                    → tüm fon dizini (kod, ünvan, tip)
//   fonFiyatBilgiGetir  { fonKodu, dil, periyod }  → fiyat serisi [{ tarih, fiyat }]
//   fonBilgiGetir       { fonKodu, dil }           → anlık özet (büyüklük, kişi sayısı…)
//
// periyod = AY sayısıdır ve yalnızca {1, 3, 6, 12, 36} değerleri veri döner.
const API = "https://www.tefas.gov.tr/api"

const BASLIKLAR: Record<string, string> = {
  "Content-Type": "application/json",
  Accept: "application/json",
  "User-Agent": "Mozilla/5.0",
  Origin: "https://www.tefas.gov.tr",
  Referer: "https://www.tefas.gov.tr/",
}

interface FonApiYanit<T> {
  errorCode: string | null
  errorMessage: string | null
  resultList: T[] | null
}

/** Hata mesajını alt nedeniyle birlikte verir (undici "fetch failed" → ECONNRESET vb.). */
function hataAciklama(e: unknown): string {
  if (!(e instanceof Error)) return String(e)
  const c = (e as Error & { cause?: { code?: string; message?: string } }).cause
  return c ? `${e.message} (${c.code ?? ""} ${c.message ?? ""})`.trim() : e.message
}

/** /api/funds/<method> ucuna JSON POST atar, resultList döndürür. */
async function fonApi<T>(
  method: string,
  govde: Record<string, unknown>,
  zamanAsimiMs = 20000
): Promise<T[]> {
  const kontrol = new AbortController()
  const sayac = setTimeout(() => kontrol.abort(), zamanAsimiMs)
  try {
    const res = await fetch(`${API}/funds/${method}`, {
      method: "POST",
      headers: BASLIKLAR,
      body: JSON.stringify(govde),
      cache: "no-store",
      signal: kontrol.signal,
    })
    if (!res.ok) throw new Error(`${method} HTTP ${res.status}`)
    const json = (await res.json()) as FonApiYanit<T>
    if (json.errorCode) throw new Error(`${method}: ${json.errorMessage ?? json.errorCode}`)
    return json.resultList ?? []
  } finally {
    clearTimeout(sayac)
  }
}

// --- TEFAS yanıt biçimleri (yalnızca kullandığımız alanlar) ---
interface FiyatKaydi {
  fonKodu: string
  fonUnvan: string
  tarih: string // "YYYY-MM-DD"
  fiyat: number
}
interface BilgiKaydi {
  fonKodu: string
  fonUnvan: string
  sonFiyat: number
  payAdet: number
  portBuyukluk: number
  yatirimciSayi: number
}
interface DizinKaydi {
  fonKodu: string
  fonUnvan: string
  fonTipAciklama: string
  statu: number
}

const TIP_ACIKLAMA: Record<FonTipi, string> = {
  YAT: "Yatırım Fonu",
  EMK: "Emeklilik Fonu",
}

/** Gün penceresini, fonFiyatBilgiGetir'in desteklediği en yakın "periyod" (ay) değerine yuvarlar. */
function gunToPeriyod(gun: number): number {
  if (gun <= 30) return 1
  if (gun <= 90) return 3
  if (gun <= 180) return 6
  if (gun <= 365) return 12
  return 36
}

// analysis.ts TARIH'i epoch ms (Number(TARIH)) olarak okuduğu için ms string üretiyoruz.
function tarihMs(iso: string): string {
  return String(new Date(iso).getTime())
}

/** Bir fonun fiyat serisini TefasVeri[] olarak getirir (zenginleştirme yapmadan). */
async function fiyatSerisi(kod: string, gun: number): Promise<TefasVeri[]> {
  const kayitlar = await fonApi<FiyatKaydi>("fonFiyatBilgiGetir", {
    fonKodu: kod,
    dil: "TR",
    periyod: gunToPeriyod(gun),
  })
  if (!kayitlar.length) return []

  // İstenen gün penceresine indir (periyod gerçek günden geniş gelebilir).
  const enSon = Math.max(...kayitlar.map((k) => new Date(k.tarih).getTime()))
  const esik = enSon - gun * 86400_000

  return kayitlar
    .filter((k) => new Date(k.tarih).getTime() >= esik)
    .sort((a, b) => new Date(a.tarih).getTime() - new Date(b.tarih).getTime())
    .map<TefasVeri>((k) => ({
      TARIH: tarihMs(k.tarih),
      FONKODU: k.fonKodu,
      FONUNVAN: k.fonUnvan,
      FIYAT: k.fiyat,
      TEDPAYSAYISI: 0,
      KISISAYISI: 0,
      PORTFOYBUYUKLUK: 0,
      BORSABULTENFIYAT: "",
    }))
}

/**
 * Tek bir fonun geçmiş fiyat serisi. Son nokta, fonBilgiGetir'den gelen
 * portföy büyüklüğü / kişi sayısı / pay adedi ile zenginleştirilir (fiyat
 * serisi bu alanları içermez). TEFAS erişilemezse cache.ts üzerinden son
 * başarılı yanıt sunulur.
 */
export async function fonGecmisGetir(
  kod: string,
  gun = 365,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  fontip: FonTipi = "YAT"
): Promise<TefasVeri[]> {
  const k = kod.toUpperCase()
  const sonuc = await dayanikliVeri(`gecmis:${k}:${gun}`, async () => {
    const [seriDurum, bilgiDurum] = await Promise.allSettled([
      fiyatSerisi(k, gun),
      fonApi<BilgiKaydi>("fonBilgiGetir", { fonKodu: k, dil: "TR" }),
    ])

    if (seriDurum.status === "rejected") {
      // Sessizce boş seri dönmek yerine nedeni logla (ör. TEFAS rate limit / WAF engeli).
      console.error(`[tefas] fiyatSerisi ${k}:`, hataAciklama(seriDurum.reason))
    }
    const seri = seriDurum.status === "fulfilled" ? seriDurum.value : []
    if (seri.length && bilgiDurum.status === "fulfilled" && bilgiDurum.value[0]) {
      const b = bilgiDurum.value[0]
      const son = seri[seri.length - 1]
      son.KISISAYISI = b.yatirimciSayi ?? 0
      son.PORTFOYBUYUKLUK = b.portBuyukluk ?? 0
      son.TEDPAYSAYISI = b.payAdet ?? 0
    }
    return seri
  })
  return sonuc.veri
}

/**
 * Varlık dağılımı (hisse/tahvil/altın… yüzdeleri).
 *
 * NOT: TEFAS varlık dağılımını artık AÇIK bir API ucundan vermiyor. Tarayıcıyla
 * (F5/TSPD bot kalkanı aşılarak) doğrulandı: dağılım yalnızca SSR sayfasında
 * (https://www.tefas.gov.tr/tr/fon-detayli-analiz/<KOD>) sunucu tarafında HTML/RSC
 * içine gömülü geliyor; hiçbir istemci çağrısında (/api/funds/* ve
 * /api/statistics/tefas/getFpl* incelendi) yer almıyor. Eski /api/DB/* uçları da
 * kaldırıldı. Tek seçenek bu sayfayı sunucuda kazımak (scraping) ki bu da TSPD
 * çerezini gerektirir ve çerez salt-Node ortamında elde edilemez (JS challenge).
 * Bu yüzden boş dönüyor; çağıran route tolere ediyor (Promise.allSettled → {}).
 * İlgili getiri verisi `fonProfilDtyGetir`'de (fonun ALTIN/BIST/USD vb. ile
 * kıyas getirisi) bulunur — bunu `fonKiyasGetir` zaten sunuyor.
 *
 * Çözüm: `scripts/dagilim-cek.mjs` (headful Chrome ile SSR sayfasını kazıyıp
 * `dagilim:<KOD>` anahtarına yazar). Burada yalnızca o önbelleği OKURUZ — fon
 * için kazıma yapılmışsa dağılım döner, yapılmamışsa {} (sayfa tolere ediyor).
 * Dağılım aylık değiştiği için önbellek uzun ömürlüdür.
 */
export async function fonDagılımGetir(
  kod: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  fontip: FonTipi = "YAT"
): Promise<Record<string, number>> {
  const veri = await saltOnbellek<Record<string, number>>(`dagilim:${kod.toUpperCase()}`)
  return veri ?? {}
}

// --- Getiri karşılaştırması (fon vs ALTIN/BIST/USD/Mevduat/TÜFE/kategori) -----
interface ProfilKaydi {
  fonKodu: string
  fonUnvan: string
  fonTuru: string
  fonTurGetiri: number // oran (0.44 = %44)
}

const KIYAS_ETIKET: Record<string, string> = {
  ALTIN: "Altın",
  BIST30: "BIST 30",
  BIST100: "BIST 100",
  EUR: "Euro",
  USD: "Dolar",
  TUFE: "TÜFE (Enflasyon)",
  "MEVDUAT FAIZI": "Mevduat Faizi",
}

/**
 * Bir fonun, seçili dönemde ALTIN / BIST30 / BIST100 / USD / EUR / TÜFE /
 * Mevduat ve kendi kategorisi ile getiri kıyaslaması. TEFAS `fonProfilDtyGetir`
 * ucundan gelir; dağılım gibi cookie kapısı yoktur, sunucudan doğrudan çalışır.
 */
export async function fonKiyasGetir(
  kod: string,
  gun = 365,
  fontip: FonTipi = "YAT"
): Promise<KiyasGetiri[]> {
  const k = kod.toUpperCase()
  const sonuc = await dayanikliVeri(`kiyas:${k}:${gun}`, async () => {
    const kayitlar = await fonApi<ProfilKaydi>("fonProfilDtyGetir", {
      dil: "TR",
      fonKodu: k,
      periyod: String(gunToPeriyod(gun)),
      fontip,
    })
    return kayitlar.map<KiyasGetiri>((r) => {
      const fonMu = r.fonKodu === k
      return {
        kod: r.fonKodu,
        ad: fonMu ? r.fonUnvan : KIYAS_ETIKET[r.fonKodu] ?? r.fonTuru ?? r.fonUnvan,
        getiri: r.fonTurGetiri * 100,
        fonMu,
      }
    })
  })
  return sonuc.veri
}

// --- Tüm fonların analizi (pahalı: fon başına bir istek) ---------------------
//
// Yeni API'de toplu getiri ucu yok; ~2000+ yatırım fonu için fon başına
// fonFiyatBilgiGetir çağrılır. Bu nedenle sonuç bellek içinde TTL ile, ayrıca
// cache.ts ile dosyada (TEFAS erişilemezse) önbelleklenir.
// TEFAS fiyatları iş günü başına bir kez güncellenir → uzun TTL doğru. Günlük
// cron (bkz. /api/cron) önbelleği tazelediğinde istek yolu fanout tetiklemez;
// cron yoksa ilk istek bir kez fanout yapar ve sonuç ~26 saat önbellekte kalır.
const TTL_MS = (Number(process.env.FONLAR_TTL_DK) || 1560) * 60_000
// Vercel'de (Blob açık) TEFAS'ı yormamak için düşük eşzamanlılık + istekler arası bekleme;
// 24 eşzamanlı istek TEFAS'ın fiyat ucunda IP'yi geçici engellemesine yol açtı.
const ESZAMANLI = Number(process.env.FONLAR_ESZAMANLI) || (blobAktif() ? 4 : 24)
const GECIKME_MS = Number(process.env.FONLAR_GECIKME_MS) || (blobAktif() ? 80 : 0)
const BLOB_BELLEK_TTL_MS = 10 * 60_000 // Blob'dan okunan liste bu süre bellekte tutulur

/**
 * Toplu analiz kaç parçada hesaplanır (cron başına bir parça). Her parça Vercel
 * fonksiyon süre sınırının (300 sn) rahatça altında kalacak boyuttadır.
 */
export const PARCA_SAYISI: Record<FonTipi, number> = { YAT: 3, EMK: 1 }

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms))
const MAKS_FON = Number(process.env.FONLAR_MAKS) || 0 // 0 = sınırsız

const bellek = new Map<FonTipi, { t: number; v: FonAnaliz[] }>()

/** Eşzamanlı (sınırlı) map — TEFAS'ı boğmadan fonları paralel çeker. */
async function eszamanliMap<T, R>(
  ogeler: T[],
  limit: number,
  fn: (o: T) => Promise<R>
): Promise<R[]> {
  const sonuc = new Array<R>(ogeler.length)
  let i = 0
  async function isci() {
    while (i < ogeler.length) {
      const idx = i++
      sonuc[idx] = await fn(ogeler[idx])
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, ogeler.length) }, isci)
  )
  return sonuc
}

/** Belirtilen tipteki aktif fonların dizini (tek TEFAS çağrısı), koda göre sıralı. */
async function aktifFonDizini(fontip: FonTipi): Promise<DizinKaydi[]> {
  const sonuc = await dayanikliVeri(`dizin:${fontip}`, async () => {
    const dizin = await fonApi<DizinKaydi>("fonGetir", { dil: "TR" })
    return dizin
      .filter((f) => f.fonTipAciklama === TIP_ACIKLAMA[fontip] && f.statu === 0)
      .sort((a, b) => a.fonKodu.localeCompare(b.fonKodu))
  })
  return sonuc.veri
}

/** Endeks kıyası gibi işler için ucuz referans fon kodları (toplu analize gerek yok). */
export async function fonDizinKodlari(fontip: FonTipi = "YAT", adet = 8): Promise<string[]> {
  return (await aktifFonDizini(fontip)).slice(0, adet).map((f) => f.fonKodu)
}

/**
 * Fon başına TEFAS çağrısıyla fonları analiz eder (pahalı iş; önbelleksiz).
 * `parca` verilirse (1..toplam) yalnızca o parçadaki fonlar işlenir.
 */
async function tumFonlariHesapla(
  fontip: FonTipi,
  parca?: { no: number; toplam: number }
): Promise<FonAnaliz[]> {
  let fonlar = await aktifFonDizini(fontip)
  if (parca) fonlar = fonlar.filter((_, i) => i % parca.toplam === parca.no - 1)
  if (MAKS_FON > 0) fonlar = fonlar.slice(0, MAKS_FON)

  let hataSayisi = 0
  const analizler = await eszamanliMap(fonlar, ESZAMANLI, async (f) => {
    try {
      if (GECIKME_MS) await bekle(GECIKME_MS)
      const seri = await fiyatSerisi(f.fonKodu, 365)
      if (!seri.length) return null
      const analiz = fonAnalizEt(seri, fontip)
      if (analiz && f.fonUnvan) analiz.unvan = f.fonUnvan
      return analiz
    } catch (e) {
      hataSayisi++
      if (hataSayisi <= 5) console.error(`[tefas] analiz ${f.fonKodu}:`, hataAciklama(e))
      return null // tek fon patlarsa listeyi düşürme
    }
  })

  if (hataSayisi) console.error(`[tefas] ${fontip}: ${fonlar.length} fondan ${hataSayisi} tanesi alınamadı`)
  return analizler.filter((a): a is FonAnaliz => a !== null)
}

const blobAdi = (fontip: FonTipi, no: number) => `analiz-${fontip}-${no}`

/** Blob'daki parçaları birleştirir (eksik parça varsa elde olanlarla devam eder). */
async function blobdanAnalizOku(fontip: FonTipi): Promise<FonAnaliz[] | null> {
  const parcalar = await Promise.all(
    Array.from({ length: PARCA_SAYISI[fontip] }, (_, i) => blobOku<FonAnaliz[]>(blobAdi(fontip, i + 1)))
  )
  const dolu = parcalar.filter((p): p is NonNullable<typeof p> => p !== null)
  if (!dolu.length) return null
  if (dolu.length < parcalar.length) {
    console.warn(`[tefas] ${fontip}: ${parcalar.length} parçadan ${dolu.length} tanesi Blob'da`)
  }
  return dolu.flatMap((p) => p.v)
}

/**
 * Belirtilen tipteki tüm fonların hesaplanmış analizi (FonAnaliz[]).
 *
 * Vercel'de (Blob açık): yalnızca cron'un Blob'a yazdığı sonucu okur, TEFAS'a toplu
 * istek ATMAZ; Blob henüz dolmadıysa boş liste döner.
 * Yerelde (Blob kapalı): bellek → dosya önbelleği → gerekirse fanout (eski akış).
 * portföyBüyüklük / kişiSayısı toplu modda 0'dır (tekil fon detayında doldurulur).
 *
 * @param zorla true → önbelleği yok say, yeniden hesapla (yalnızca yerel; cron Vercel'de
 *              fonOnbellekYenile ile parça parça çalışır).
 */
export async function tumFonAnalizGetir(
  fontip: FonTipi = "YAT",
  zorla = false
): Promise<FonAnaliz[]> {
  const onbellek = bellek.get(fontip)

  if (blobAktif()) {
    if (onbellek && Date.now() - onbellek.t < BLOB_BELLEK_TTL_MS) return onbellek.v
    const veri = await blobdanAnalizOku(fontip)
    if (!veri) {
      console.warn(`[tefas] ${fontip}: Blob'da analiz yok — cron henüz çalışmadı`)
      return onbellek?.v ?? []
    }
    bellek.set(fontip, { t: Date.now(), v: veri })
    return veri
  }

  if (!zorla && onbellek && Date.now() - onbellek.t < TTL_MS) return onbellek.v

  const sonuc = await tazeVeyaUret(
    `analiz:${fontip}`,
    zorla ? 0 : TTL_MS,
    () => tumFonlariHesapla(fontip)
  )

  bellek.set(fontip, { t: Date.now(), v: sonuc.veri })
  return sonuc.veri
}

/**
 * Toplu analizi yeniden hesaplayıp önbelleğe yazar (cron için).
 *
 * Blob açıkken `fontip` ve `parca` ile tek bir parça işlenir ve Blob'a yazılır
 * (her cron çağrısı bir parça → süre sınırı aşılmaz, TEFAS'a yük yayılır).
 * Parametresiz çağrı (yerel) YAT ve EMK'yı sırayla tamamen yeniler.
 */
export async function fonOnbellekYenile(
  fontip?: FonTipi,
  parca?: number
): Promise<Record<string, number>> {
  if (blobAktif()) {
    if (!fontip || !parca) throw new Error("Vercel'de cron ?tip=YAT|EMK&parca=N ile çağrılmalı")
    const toplam = PARCA_SAYISI[fontip]
    if (parca < 1 || parca > toplam) throw new Error(`parca 1..${toplam} olmalı`)
    const analizler = await tumFonlariHesapla(fontip, { no: parca, toplam })
    if (!analizler.length) throw new Error(`${fontip} parça ${parca}: hiç fon alınamadı (TEFAS engeli?)`)
    await blobYaz(blobAdi(fontip, parca), analizler)
    bellek.delete(fontip)
    return { [`${fontip}-${parca}`]: analizler.length }
  }

  const yat = await tumFonAnalizGetir("YAT", true)
  const emk = await tumFonAnalizGetir("EMK", true)
  return { YAT: yat.length, EMK: emk.length }
}

/** Heatmap / piyasa özeti için sadeleştirilmiş dönem getirisi görünümü. */
export interface FonGetiri {
  fonKodu: string
  fonUnvan: string
  sonFiyat: number
  portfoyBuyukluk: number
  kisiSayisi: number
  getiri1H: number | null
  getiri1A: number | null
  getiri3A: number | null
  getiri6A: number | null
  getiri1Y: number | null
  volatilite: number | null
  sharpeOrani: number | null
  maxDrawdown: number | null
  fonTipi: FonTipi
}

/**
 * Tüm fonların dönem getirileri. tumFonAnalizGetir ile aynı (önbelleklenmiş)
 * veriyi paylaşır; yalnızca alan adlarını (fonKodu/fonUnvan) dışa uyarlar.
 */
export async function fonGetirileriGetir(fontip: FonTipi = "YAT"): Promise<FonGetiri[]> {
  const analizler = await tumFonAnalizGetir(fontip)
  return analizler.map((a) => ({
    fonKodu: a.kod,
    fonUnvan: a.unvan,
    sonFiyat: a.sonFiyat,
    portfoyBuyukluk: a.portfoyBuyukluk,
    kisiSayisi: a.kisiSayisi,
    getiri1H: a.getiri1H,
    getiri1A: a.getiri1A,
    getiri3A: a.getiri3A,
    getiri6A: a.getiri6A,
    getiri1Y: a.getiri1Y,
    volatilite: a.volatilite,
    sharpeOrani: a.sharpeOrani,
    maxDrawdown: a.maxDrawdown,
    fonTipi: a.fonTipi,
  }))
}
