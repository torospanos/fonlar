import { promises as fs } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createHash } from "node:crypto"

// TEFAS erişilemediğinde son başarılı yanıtı sunabilmek için basit, sunucu
// tarafı dosya önbelleği. Yalnızca route handler'lardan (Node ortamı) çağrılır.
const CACHE_DIZIN = join(tmpdir(), "fonlar-tefas-cache")

function dosyaYolu(anahtar: string): string {
  const ad = createHash("sha1").update(anahtar).digest("hex")
  return join(CACHE_DIZIN, `${ad}.json`)
}

interface CacheKaydi<T> {
  t: number // epoch ms — verinin alındığı an
  v: T
}

async function cacheYaz<T>(anahtar: string, veri: T): Promise<void> {
  try {
    await fs.mkdir(CACHE_DIZIN, { recursive: true })
    const kayit: CacheKaydi<T> = { t: Date.now(), v: veri }
    await fs.writeFile(dosyaYolu(anahtar), JSON.stringify(kayit), "utf-8")
  } catch {
    // Önbellek yazılamadı — kritik değil, sessizce geç.
  }
}

async function cacheOku<T>(anahtar: string): Promise<CacheKaydi<T> | null> {
  try {
    const ham = await fs.readFile(dosyaYolu(anahtar), "utf-8")
    return JSON.parse(ham) as CacheKaydi<T>
  } catch {
    return null
  }
}

// Sonucun anlamlı (dolu) olup olmadığı — boş diziyi/objeyi kalıcılaştırmamak için.
function doluMu(veri: unknown): boolean {
  if (Array.isArray(veri)) return veri.length > 0
  if (veri && typeof veri === "object") return Object.keys(veri).length > 0
  return veri != null
}

/**
 * Üreticisiz salt okuma: önbellekte ne varsa onu döndürür (yoksa null).
 * Harici bir job (örn. scripts/dagilim-cek.mjs) tarafından doldurulan,
 * canlı API'si olmayan veriler için (varlık dağılımı gibi).
 */
export async function saltOnbellek<T>(anahtar: string): Promise<T | null> {
  const kayit = await cacheOku<T>(anahtar)
  return kayit ? kayit.v : null
}

export interface VeriSonuc<T> {
  veri: T
  bayat: boolean // true → canlı alınamadı, önbellekten sunuluyor
  guncelleme: string | null // verinin alındığı an (ISO)
}

/**
 * Önce canlı veriyi dener; başarılı olursa önbelleğe yazar ve taze döndürür.
 * Canlı çağrı patlarsa son başarılı önbelleği "bayat" işaretiyle döndürür.
 * Önbellek de yoksa hatayı yukarı fırlatır (gerçekten hiç veri yok demektir).
 * Erişim geri geldiğinde bir sonraki çağrı otomatik tazeye döner.
 */
export async function dayanikliVeri<T>(
  anahtar: string,
  uretici: () => Promise<T>
): Promise<VeriSonuc<T>> {
  try {
    const veri = await uretici()
    if (doluMu(veri)) await cacheYaz(anahtar, veri)
    return { veri, bayat: false, guncelleme: new Date().toISOString() }
  } catch (e) {
    const kayit = await cacheOku<T>(anahtar)
    if (kayit) {
      const mesaj = e instanceof Error ? e.message : String(e)
      console.warn(`[tefas] canlı başarısız, önbellekten sunuluyor: ${anahtar} — ${mesaj}`)
      return { veri: kayit.v, bayat: true, guncelleme: new Date(kayit.t).toISOString() }
    }
    throw e
  }
}

/**
 * Pahalı üreticiler için: önbellek `tazelikMs` içinde yazılmışsa onu döndürür ve
 * üreticiyi HİÇ çalıştırmaz. Bayatsa canlı üretir; canlı patlarsa eldeki bayat
 * önbelleğe düşer. Arka plan job'u önbelleği taze tuttuğu sürece, istek yolu
 * pahalı işi (örn. fon başına TEFAS çağrısı) tetiklemez.
 *
 * `tazelikMs = 0` → her zaman yeniden üret (zorla yenileme; cron için).
 */
export async function tazeVeyaUret<T>(
  anahtar: string,
  tazelikMs: number,
  uretici: () => Promise<T>
): Promise<VeriSonuc<T>> {
  const kayit = await cacheOku<T>(anahtar)
  if (kayit && tazelikMs > 0 && Date.now() - kayit.t < tazelikMs) {
    return { veri: kayit.v, bayat: false, guncelleme: new Date(kayit.t).toISOString() }
  }
  try {
    const veri = await uretici()
    if (doluMu(veri)) await cacheYaz(anahtar, veri)
    return { veri, bayat: false, guncelleme: new Date().toISOString() }
  } catch (e) {
    if (kayit) {
      const mesaj = e instanceof Error ? e.message : String(e)
      console.warn(`[tefas] canlı başarısız, önbellekten sunuluyor: ${anahtar} — ${mesaj}`)
      return { veri: kayit.v, bayat: true, guncelleme: new Date(kayit.t).toISOString() }
    }
    throw e
  }
}
