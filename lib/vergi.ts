// Türk yatırım fonu (TEFAS) vergi mantığı: stopaj sınıflandırması ve zarar
// mahsubu (tax-loss harvesting) optimizasyonu. Saf hesap — UI'dan bağımsız.
//
// Basitleştirmeler (sayfada da yasal uyarı veriliyor):
//  - Hisse senedi yoğun fonlar (>%51 BIST hissesi) kazançta stopajdan muaftır;
//    bu yüzden zararları da mahsuba konu edilmez (muaf araç).
//  - Diğer yatırım fonları ve para piyasası fonları gerçek kişilerde %17,5 stopaja tabidir
//    (09.07.2025 ve sonrasında alınan paylar; öncesinde alınanlarda alım tarihindeki
//    eski oran geçerlidir — %10/%15). Kaynak: GVK geçici 67, Cumhurbaşkanı kararları.
//    Not: 4/9/2026 tarihli %10'luk karar yalnızca kurumlar vergisi mükelleflerini kapsar.
//  - Mahsup, aynı yıl içinde vergiye tabi fonların zararının yine vergiye tabi
//    fonların kazancından düşülmesi varsayımıyla hesaplanır.

export type VergiKategori = "hisse_yogun" | "diger" | "para_piyasasi"

export const STOPAJ_ORANI: Record<VergiKategori, number> = {
  hisse_yogun: 0, // muaf
  diger: 0.175, // %17,5
  para_piyasasi: 0.175, // %17,5
}

export const KATEGORI_LABEL: Record<VergiKategori, string> = {
  hisse_yogun: "Hisse Yoğun (muaf)",
  diger: "Diğer Fon (%17,5)",
  para_piyasasi: "Para Piyasası (%17,5)",
}

/** Vergiye tabi mi (muaf değil mi)? */
export function vergiyeTabiMi(k: VergiKategori): boolean {
  return STOPAJ_ORANI[k] > 0
}

/** Fon ünvanından stopaj kategorisini tahmin eder. */
export function kategoriTahmin(unvan: string): VergiKategori {
  const u = unvan.toLocaleUpperCase("tr-TR")
  if (u.includes("HİSSE SENEDİ YOĞUN")) return "hisse_yogun"
  if (u.includes("PARA PİYASASI") || u.includes("LİKİT")) return "para_piyasasi"
  return "diger"
}

export interface VergiPozisyon {
  id: string
  kod: string
  unvan: string
  adet: number
  maliyetFiyat: number
  guncelFiyat: number
  kategori: VergiKategori
}

export interface PozisyonVergi {
  id: string
  kod: string
  unvan: string
  kategori: VergiKategori
  stopajOrani: number
  maliyet: number
  guncelDeger: number
  karZarar: number // brüt
  satistaStopaj: number // şu an satılırsa ödenecek stopaj (yalnız kazançta)
  netKarZarar: number // stopaj sonrası
}

/** Tek bir pozisyonun bugünkü satışta vergi etkisini hesaplar. */
export function pozisyonVergiHesapla(p: VergiPozisyon): PozisyonVergi {
  const maliyet = p.maliyetFiyat * p.adet
  const guncelDeger = p.guncelFiyat * p.adet
  const karZarar = guncelDeger - maliyet
  const oran = STOPAJ_ORANI[p.kategori]
  const satistaStopaj = karZarar > 0 ? karZarar * oran : 0
  return {
    id: p.id,
    kod: p.kod,
    unvan: p.unvan,
    kategori: p.kategori,
    stopajOrani: oran,
    maliyet,
    guncelDeger,
    karZarar,
    satistaStopaj,
    netKarZarar: karZarar - satistaStopaj,
  }
}

export interface MahsupSonuc {
  vergiyeTabiKazanc: number // muaf olmayan fonlardaki toplam pozitif K/Z
  mahsupYapilabilirZarar: number // muaf olmayan fonlardaki toplam |negatif K/Z|
  mahsupTutari: number // fiilen netlenecek tutar = min(kazanç, zarar)
  mahsupsuzStopaj: number // mahsup yapılmazsa kazançtan ödenecek toplam stopaj
  mahsupluStopaj: number // zarar mahsubu sonrası kalan stopaj
  tasarruf: number // kurtarılan stopaj (mahsupsuz − mahsuplu)
  kazandiranlar: PozisyonVergi[] // vergiye tabi, kazançlı pozisyonlar
  zararlilar: PozisyonVergi[] // mahsup için satılabilecek vergiye tabi zararlı pozisyonlar
}

/**
 * Portföy genelinde zarar mahsubu (tax-loss harvesting) fırsatını hesaplar.
 * Yalnızca vergiye tabi fonları dikkate alır; hisse yoğun (muaf) fonlar hariç.
 */
export function mahsupHesapla(pozisyonlar: PozisyonVergi[]): MahsupSonuc {
  const tabi = pozisyonlar.filter((p) => vergiyeTabiMi(p.kategori))
  const kazandiranlar = tabi
    .filter((p) => p.karZarar > 0)
    .sort((a, b) => b.karZarar - a.karZarar)
  const zararlilar = tabi
    .filter((p) => p.karZarar < 0)
    .sort((a, b) => a.karZarar - b.karZarar)

  const vergiyeTabiKazanc = kazandiranlar.reduce((s, p) => s + p.karZarar, 0)
  const mahsupYapilabilirZarar = zararlilar.reduce((s, p) => s - p.karZarar, 0)
  const mahsupTutari = Math.min(vergiyeTabiKazanc, mahsupYapilabilirZarar)

  // Tüm vergiye tabi fonlar aynı orana (%17,5) tabi olduğundan kazançtan
  // ödenecek stopaj ile mahsup sonrası kalan stopaj doğrudan oranla hesaplanır.
  const mahsupsuzStopaj = kazandiranlar.reduce((s, p) => s + p.satistaStopaj, 0)
  const kalanKazanc = Math.max(0, vergiyeTabiKazanc - mahsupYapilabilirZarar)
  const oran = STOPAJ_ORANI.diger
  const mahsupluStopaj = kalanKazanc * oran

  return {
    vergiyeTabiKazanc,
    mahsupYapilabilirZarar,
    mahsupTutari,
    mahsupsuzStopaj,
    mahsupluStopaj,
    tasarruf: mahsupsuzStopaj - mahsupluStopaj,
    kazandiranlar,
    zararlilar,
  }
}
