import { get, put } from "@vercel/blob"

// Sunucular arası paylaşılan kalıcı önbellek (Vercel Blob, özel erişim).
//
// Vercel'de her fonksiyon örneğinin /tmp'si ayrıdır; cache.ts'nin dosya önbelleği
// örnekler arasında paylaşılmaz. Bu yüzden pahalı toplu fon analizi (~2000 TEFAS
// çağrısı) cron'da bir kez hesaplanıp buraya yazılır, kullanıcı istekleri yalnızca
// buradan okur — TEFAS'a toplu istek atılmaz (aksi halde TEFAS IP'yi geçici engeller).
//
// BLOB_READ_WRITE_TOKEN yoksa (yerel geliştirme) devre dışıdır; eski akış sürer.

export const blobAktif = (): boolean => !!process.env.BLOB_READ_WRITE_TOKEN

interface BlobKaydi<T> {
  t: number // epoch ms — verinin hesaplandığı an
  v: T
}

const yol = (ad: string) => `onbellek/${ad}.json`

/** Blob'dan JSON okur; yoksa veya okunamazsa null. */
export async function blobOku<T>(ad: string): Promise<BlobKaydi<T> | null> {
  if (!blobAktif()) return null
  try {
    const sonuc = await get(yol(ad), { access: "private", useCache: false })
    if (!sonuc || sonuc.statusCode !== 200) return null
    const metin = await new Response(sonuc.stream).text()
    return JSON.parse(metin) as BlobKaydi<T>
  } catch (e) {
    console.error(`[blob] okunamadı: ${ad}`, e instanceof Error ? e.message : e)
    return null
  }
}

/** Blob'a JSON yazar (üzerine yazar). Hata kritik değildir; loglanır. */
export async function blobYaz<T>(ad: string, veri: T): Promise<void> {
  if (!blobAktif()) return
  try {
    const kayit: BlobKaydi<T> = { t: Date.now(), v: veri }
    await put(yol(ad), JSON.stringify(kayit), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    })
  } catch (e) {
    console.error(`[blob] yazılamadı: ${ad}`, e instanceof Error ? e.message : e)
  }
}
