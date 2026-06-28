// Fon gider (yönetim ücreti) karşılaştırması — saf mantık (istemcide de kullanılır).
//
// Gider verisi TEFAS'ta yok; KAP fon bilgileri sayfasından (yıllık uygulanan
// yönetim ücreti) kazınıp `giderler` önbellek anahtarına bir harita olarak
// yazılır (bkz. scripts/gider-cek.mjs). Bu modül TEFAS analiziyle birleştirilmiş
// satırlar üzerinde "aynı kategoride daha ucuz muadil" karşılaştırmasını yapar.
// Not: `giderler` haritasını okuma (node:fs gerektirir) yalnızca sunucuda,
// app/api/tefas/gider route'unda yapılır — bu dosya istemci bundle'ına da
// girdiği için buraya cache importu KONULMAZ.

/** `giderler` haritasındaki tek bir fon kaydı (scripts/gider-cek.mjs yazar). */
export interface FonGider {
  unvan: string // KAP fon ünvanı (analizde olmayan serbest fonlar için yedek)
  yonetimUcretiYillik: number // % (yıllık)
  girisKomisyon: number | null // %
  cikisKomisyon: number | null // %
  kategori: string // TEFAS fonKategori (peer group)
  isin: string | null
  t: number // güncelleme epoch ms
}

/** UI/karşılaştırma için gider + analiz birleştirilmiş satır. */
export interface GiderSatiri {
  kod: string
  unvan: string
  kategori: string
  yonetimUcretiYillik: number
  girisKomisyon: number | null
  cikisKomisyon: number | null
  getiri1Y: number | null
  getiri1A: number | null
  portfoyBuyukluk: number
}

/**
 * Bir hedef fon için aynı kategorideki daha ucuz muadiller. Varsayılan olarak
 * getirisi hedeften belirgin biçimde kötü olanları eler (ucuz ama çok daha az
 * kazandıran fonu "muadil" saymamak için).
 */
export function dahaUcuzMuadiller(
  hedef: GiderSatiri,
  hepsi: GiderSatiri[],
  getiriToleransiPuan = 5
): GiderSatiri[] {
  return hepsi
    .filter(
      (f) =>
        f.kod !== hedef.kod &&
        f.kategori === hedef.kategori &&
        f.yonetimUcretiYillik < hedef.yonetimUcretiYillik &&
        (hedef.getiri1Y == null ||
          f.getiri1Y == null ||
          f.getiri1Y >= hedef.getiri1Y - getiriToleransiPuan)
    )
    .sort((a, b) => a.yonetimUcretiYillik - b.yonetimUcretiYillik)
}

export interface TasarrufSonuc {
  ucretFarki: number // puan (hedef − ucuz)
  yillik: number // ₺ / yıl (sabit bakiye varsayımı)
  toplam: number // ₺, `yil` boyunca bileşik fark
}

/**
 * Daha ucuz bir fona geçişin tutar üzerindeki tasarrufu.
 * - yillik: ücret farkı × tutar (ilk yıl, sabit bakiye).
 * - toplam: ücret farkının `yil` boyunca bileşik etkisi — bakiyenin yılda
 *   `getiri` oranında büyüdüğü varsayımıyla, iki ücret senaryosunun bakiye farkı.
 */
export function gecisTasarrufu(
  hedefUcret: number,
  ucuzUcret: number,
  tutar: number,
  yil: number,
  getiriYillik = 0.3
): TasarrufSonuc {
  const ucretFarki = hedefUcret - ucuzUcret
  const yillik = tutar * (ucretFarki / 100)
  const netHedef = 1 + getiriYillik - hedefUcret / 100
  const netUcuz = 1 + getiriYillik - ucuzUcret / 100
  const toplam = tutar * (Math.pow(netUcuz, yil) - Math.pow(netHedef, yil))
  return { ucretFarki, yillik, toplam }
}

/** Satırları kategoriye göre gruplar (her grup ücrete göre artan sıralı). */
export function kategoriyeGoreGrupla(satirlar: GiderSatiri[]): Record<string, GiderSatiri[]> {
  const gruplar: Record<string, GiderSatiri[]> = {}
  for (const s of satirlar) (gruplar[s.kategori] ??= []).push(s)
  for (const k of Object.keys(gruplar)) {
    gruplar[k].sort((a, b) => a.yonetimUcretiYillik - b.yonetimUcretiYillik)
  }
  return gruplar
}
