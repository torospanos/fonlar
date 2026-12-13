import { TefasVeri, FonAnaliz, FonTipi } from "./types"

// Risksiz faiz ≈ ortalama TL mevduat faizi. Aralık 2026: politika faizi %36, bankacılık
// sektörü ortalama mevduat faizi ~%38. Faiz değiştikçe güncellenmeli.
const RISKSIZ_GETIRI_YILLIK = 0.38

export function getiriHesapla(veriler: TefasVeri[], gunSayisi: number): number | null {
  if (veriler.length < 2) return null

  const sirali = [...veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))
  const son = sirali[sirali.length - 1]

  const hedefTarih = Number(son.TARIH) - gunSayisi * 24 * 60 * 60 * 1000
  const baslangic = sirali.reduce((prev, curr) =>
    Math.abs(Number(curr.TARIH) - hedefTarih) < Math.abs(Number(prev.TARIH) - hedefTarih)
      ? curr
      : prev
  )

  if (baslangic.FONKODU === son.FONKODU && Number(baslangic.TARIH) !== Number(son.TARIH)) {
    return ((son.FIYAT - baslangic.FIYAT) / baslangic.FIYAT) * 100
  }

  return null
}

export function volatiliteHesapla(veriler: TefasVeri[]): number | null {
  if (veriler.length < 10) return null

  const sirali = [...veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))
  const gunlukGetiriler: number[] = []

  for (let i = 1; i < sirali.length; i++) {
    const onceki = sirali[i - 1].FIYAT
    const simdi = sirali[i].FIYAT
    if (onceki > 0) {
      gunlukGetiriler.push((simdi - onceki) / onceki)
    }
  }

  if (gunlukGetiriler.length < 5) return null

  const ort = gunlukGetiriler.reduce((a, b) => a + b, 0) / gunlukGetiriler.length
  const varyans =
    gunlukGetiriler.reduce((sum, g) => sum + Math.pow(g - ort, 2), 0) /
    gunlukGetiriler.length

  return Math.sqrt(varyans) * Math.sqrt(252) * 100 // yıllıklaştırılmış %
}

export function sharpeHesapla(
  veriler: TefasVeri[],
  risksizGetiriYillik = RISKSIZ_GETIRI_YILLIK
): number | null {
  if (veriler.length < 10) return null

  const sirali = [...veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))
  const ilk = sirali[0]
  const son = sirali[sirali.length - 1]

  const gunSayisi =
    (Number(son.TARIH) - Number(ilk.TARIH)) / (1000 * 60 * 60 * 24)
  if (gunSayisi < 30) return null

  const yillikGetiri = ((son.FIYAT - ilk.FIYAT) / ilk.FIYAT) * (365 / gunSayisi)
  const vol = volatiliteHesapla(veriler)

  if (!vol || vol === 0) return null

  return ((yillikGetiri - risksizGetiriYillik) / (vol / 100))
}

export function maxDrawdownHesapla(veriler: TefasVeri[]): number | null {
  if (veriler.length < 5) return null

  const sirali = [...veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))
  const fiyatlar = sirali.map((v) => v.FIYAT)

  let maxDD = 0
  let tepe = fiyatlar[0]

  for (const fiyat of fiyatlar) {
    if (fiyat > tepe) tepe = fiyat
    const dd = (tepe - fiyat) / tepe
    if (dd > maxDD) maxDD = dd
  }

  return -maxDD * 100 // negatif yüzde
}

export function fonAnalizEt(
  veriler: TefasVeri[],
  fontip: FonTipi = "YAT"
): FonAnaliz | null {
  if (veriler.length === 0) return null

  const sirali = [...veriler].sort((a, b) => Number(b.TARIH) - Number(a.TARIH))
  const son = sirali[0]

  return {
    kod: son.FONKODU,
    unvan: son.FONUNVAN,
    sonFiyat: son.FIYAT,
    portfoyBuyukluk: son.PORTFOYBUYUKLUK,
    kisiSayisi: son.KISISAYISI,
    getiri1H: getiriHesapla(veriler, 7),
    getiri1A: getiriHesapla(veriler, 30),
    getiri3A: getiriHesapla(veriler, 90),
    getiri6A: getiriHesapla(veriler, 180),
    getiri1Y: getiriHesapla(veriler, 365),
    volatilite: volatiliteHesapla(veriler),
    sharpeOrani: sharpeHesapla(veriler),
    maxDrawdown: maxDrawdownHesapla(veriler),
    tutarlilikSkoru: performansPersistansHesapla(veriler)?.tutarlilikSkoru ?? null,
    fonTipi: fontip,
  }
}

const PERSISTANS_DONEM_GUN = 90 // çeyreklik dönemler

export interface PersistansSonuc {
  donemGetirileri: number[] // % olarak, sıralı (en eskiden en yeniye)
  donemSayisi: number
  kazandiranDonemOrani: number // 0-100
  otokorelasyon: number | null // ardışık dönem getirileri arası lag-1 korelasyon (-1..1)
  degiskenlikKatsayisi: number | null // |stdev / ortalama|, düşük = tutarlı
  tutarlilikSkoru: number // 0-100 birleşik skor
}

function lag1Korelasyon(dizi: number[]): number | null {
  if (dizi.length < 4) return null
  const x = dizi.slice(0, -1)
  const y = dizi.slice(1)
  const n = x.length
  const ortX = x.reduce((a, b) => a + b, 0) / n
  const ortY = y.reduce((a, b) => a + b, 0) / n
  let kovaryans = 0, varX = 0, varY = 0
  for (let i = 0; i < n; i++) {
    kovaryans += (x[i] - ortX) * (y[i] - ortY)
    varX += (x[i] - ortX) ** 2
    varY += (y[i] - ortY) ** 2
  }
  if (varX === 0 || varY === 0) return null
  return kovaryans / Math.sqrt(varX * varY)
}

/**
 * Fonun geçmiş fiyat serisini ardışık ~90 günlük dönemlere bölüp her dönemin
 * getirisini hesaplar; kazandıran dönem oranı, ardışık dönemler arası
 * otokorelasyon ve değişkenlik katsayısını birleştirerek 0-100 arası bir
 * "tutarlılık skoru" üretir. TEFAS'ta portföy yönetim şirketi alanı
 * bulunmadığından skor fon bazlıdır (o fonu yöneten ekibin performansının
 * zaman içindeki istikrarına dair bir vekil gösterge).
 */
export function performansPersistansHesapla(veriler: TefasVeri[]): PersistansSonuc | null {
  if (veriler.length < 30) return null

  const sirali = [...veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))
  const ilkTs = Number(sirali[0].TARIH)
  const sonTs = Number(sirali[sirali.length - 1].TARIH)
  const gunMs = 24 * 60 * 60 * 1000
  const toplamGun = (sonTs - ilkTs) / gunMs

  if (toplamGun < PERSISTANS_DONEM_GUN * 2) return null

  const donemSayisi = Math.floor(toplamGun / PERSISTANS_DONEM_GUN)
  const sinirlar = Array.from({ length: donemSayisi + 1 }, (_, i) => ilkTs + i * PERSISTANS_DONEM_GUN * gunMs)

  const noktalar = sinirlar.map((hedef) =>
    sirali.reduce((prev, curr) =>
      Math.abs(Number(curr.TARIH) - hedef) < Math.abs(Number(prev.TARIH) - hedef) ? curr : prev
    )
  )

  const donemGetirileri: number[] = []
  for (let i = 1; i < noktalar.length; i++) {
    const onceki = noktalar[i - 1].FIYAT
    const simdi = noktalar[i].FIYAT
    if (onceki > 0) donemGetirileri.push(((simdi - onceki) / onceki) * 100)
  }

  if (donemGetirileri.length < 3) return null

  const kazandiranDonemOrani =
    (donemGetirileri.filter((g) => g > 0).length / donemGetirileri.length) * 100

  const otokorelasyon = lag1Korelasyon(donemGetirileri)

  const ort = donemGetirileri.reduce((a, b) => a + b, 0) / donemGetirileri.length
  const varyans =
    donemGetirileri.reduce((s, g) => s + (g - ort) ** 2, 0) / donemGetirileri.length
  const stdSapma = Math.sqrt(varyans)
  const degiskenlikKatsayisi = ort !== 0 ? Math.abs(stdSapma / ort) : null

  let skor = kazandiranDonemOrani
  if (degiskenlikKatsayisi !== null) skor -= Math.min(30, degiskenlikKatsayisi * 10)
  if (otokorelasyon !== null) skor += otokorelasyon * 15
  skor = Math.max(0, Math.min(100, skor))

  return {
    donemGetirileri,
    donemSayisi: donemGetirileri.length,
    kazandiranDonemOrani,
    otokorelasyon,
    degiskenlikKatsayisi,
    tutarlilikSkoru: skor,
  }
}

export function puanHesapla(analiz: FonAnaliz): number {
  let puan = 0
  let agirlik = 0

  if (analiz.getiri1Y !== null) { puan += analiz.getiri1Y * 0.4; agirlik += 0.4 }
  if (analiz.getiri3A !== null) { puan += analiz.getiri3A * 0.3; agirlik += 0.3 }
  if (analiz.getiri1A !== null) { puan += analiz.getiri1A * 0.2; agirlik += 0.2 }
  if (analiz.getiri1H !== null) { puan += analiz.getiri1H * 0.1; agirlik += 0.1 }

  if (agirlik === 0) return 0

  let puan2 = puan / agirlik

  if (analiz.sharpeOrani !== null) puan2 += analiz.sharpeOrani * 5
  if (analiz.maxDrawdown !== null) puan2 += analiz.maxDrawdown * 0.5 // negatif olduğu için düşürür

  return puan2
}

export function portfoySimule(
  veriler: TefasVeri[],
  yatirimMiktari: number,
  baslangicTarihi: Date
): { tarih: Date; deger: number }[] {
  const sirali = [...veriler].sort((a, b) => Number(a.TARIH) - Number(b.TARIH))

  const baslangicTs = baslangicTarihi.getTime()
  const baslangicVeri = sirali.find((v) => Number(v.TARIH) >= baslangicTs)

  if (!baslangicVeri) return []

  const baslangicFiyat = baslangicVeri.FIYAT
  const payAdet = yatirimMiktari / baslangicFiyat

  return sirali
    .filter((v) => Number(v.TARIH) >= baslangicTs)
    .map((v) => ({
      tarih: new Date(Number(v.TARIH)),
      deger: payAdet * v.FIYAT,
    }))
}
