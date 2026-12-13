// Fon getirilerini TL mevduat getirisiyle vergi sonrası (net) kıyaslar.
// Saf, client-güvenli yardımcılar — mevduat verisi /api/tefas/mevduat'tan gelir.

import { FonAnaliz } from "./types"
import { Donem, EnflasyonDonem } from "./enflasyon"
import { STOPAJ_ORANI, kategoriTahmin } from "./vergi"

/**
 * Kısa vadeli (6 aya kadar) TL mevduat stopajı, gerçek kişi. Kıyas, yaygın kullanım
 * olan vade yenilemeli (ör. 32 günlük) mevduatı varsayar.
 */
export const MEVDUAT_STOPAJ = 0.175

export const DONEMLER: Donem[] = ["1A", "3A", "6A", "1Y"]

/** "Geçti" sayılmak için mevduatın geçilmesi gereken asgari dönem sayısı (4 dönemden). */
export const ASGARI_GECEN_DONEM = 3

const FON_ALANI: Record<Donem, keyof FonAnaliz> = {
  "1A": "getiri1A",
  "3A": "getiri3A",
  "6A": "getiri6A",
  "1Y": "getiri1Y",
}

/**
 * Bu eşiklerin dışındaki dönem getirileri TEFAS veri hatası sayılır (fiyat bölünmesi,
 * sıfırlanan fiyat vb.). Aralık 2026'da ~2000 YAT fonunda %99,5'lik dilim: 1A %24,
 * 3A %19, 6A %37, 1Y %99 — eşikler normal fonları dışarıda bırakmayacak kadar geniş.
 */
const UST_SINIR: Record<Donem, number> = { "1A": 60, "3A": 120, "6A": 200, "1Y": 300 }
const ALT_SINIR = -80

/** Kazançta stopaj düşülmüş getiri (%). Zararda stopaj yoktur. */
export function netGetiri(brut: number, stopaj: number): number {
  return brut > 0 ? brut * (1 - stopaj) : brut
}

export interface MevduatKiyas {
  stopajOrani: number
  /** Dönem başına fonun net getirisi eksi mevduatın net getirisi (puan). */
  fark: Record<Donem, number | null>
  gecenDonem: number
  donemSayisi: number
  gecti: boolean
  /** 1 yıllık net fazla getiri ÷ yıllık volatilite — sıralama ölçütü. */
  riskAyarli: number | null
  veriHatasi: boolean
}

export function veriHatasiMi(fon: FonAnaliz): boolean {
  return DONEMLER.some((d) => {
    const g = fon[FON_ALANI[d]] as number | null
    return g != null && (g > UST_SINIR[d] || g < ALT_SINIR)
  })
}

/** Bir fonu mevduatla dönem dönem, vergi sonrası kıyaslar. */
export function mevduatKiyasla(fon: FonAnaliz, mevduat: EnflasyonDonem): MevduatKiyas {
  const stopajOrani = STOPAJ_ORANI[kategoriTahmin(fon.unvan)]
  const fark = { "1A": null, "3A": null, "6A": null, "1Y": null } as Record<Donem, number | null>
  let gecenDonem = 0
  let donemSayisi = 0

  for (const d of DONEMLER) {
    const fonBrut = fon[FON_ALANI[d]] as number | null
    const mevBrut = mevduat[d]
    if (fonBrut == null || mevBrut == null) continue
    const f = netGetiri(fonBrut, stopajOrani) - netGetiri(mevBrut, MEVDUAT_STOPAJ)
    fark[d] = f
    donemSayisi++
    if (f > 0) gecenDonem++
  }

  const veriHatasi = veriHatasiMi(fon)
  const riskAyarli =
    fark["1Y"] != null && fon.volatilite != null && fon.volatilite > 0
      ? fark["1Y"] / fon.volatilite
      : null

  return {
    stopajOrani,
    fark,
    gecenDonem,
    donemSayisi,
    gecti: !veriHatasi && donemSayisi >= ASGARI_GECEN_DONEM && gecenDonem >= ASGARI_GECEN_DONEM,
    riskAyarli,
    veriHatasi,
  }
}
