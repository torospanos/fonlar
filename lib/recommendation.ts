import { FonAnaliz, Piyasa } from "./types"

/** Türkçe yüzde gösterimi: işaret yüzde işaretinin önüne gelir (ör. "-%7.7"; "%-7.7" değil). */
function yuzde(v: number, basamak = 1): string {
  return v < 0 ? `-%${Math.abs(v).toFixed(basamak)}` : `%${v.toFixed(basamak)}`
}


export type YatirimciProfili = "muhafazakar" | "dengeli" | "agresif"

export interface Tavsiye {
  fon: FonAnaliz
  puan: number
  derece: "guclu_al" | "al" | "tut" | "sat" | "guclu_sat"
  gerekceler: string[]
  uyarilar: string[]
  profilUyumu: number // 0-100
}

export interface ProfilKriterleri {
  maxVolatilite: number
  minSharpe: number
  minGetiri1Y: number
  agirliklar: {
    getiri: number
    sharpe: number
    volatilite: number
    buyukluk: number
    drawdown: number
  }
}

export const PROFIL_KRITERLERI: Record<YatirimciProfili, ProfilKriterleri> = {
  muhafazakar: {
    maxVolatilite: 15,
    minSharpe: 0,
    minGetiri1Y: 20,
    agirliklar: { getiri: 0.2, sharpe: 0.3, volatilite: 0.35, buyukluk: 0.1, drawdown: 0.05 },
  },
  dengeli: {
    maxVolatilite: 35,
    minSharpe: -0.5,
    minGetiri1Y: 10,
    agirliklar: { getiri: 0.35, sharpe: 0.3, volatilite: 0.2, buyukluk: 0.1, drawdown: 0.05 },
  },
  agresif: {
    maxVolatilite: 100,
    minSharpe: -1,
    minGetiri1Y: -10,
    agirliklar: { getiri: 0.5, sharpe: 0.25, volatilite: 0.1, buyukluk: 0.1, drawdown: 0.05 },
  },
}

// ABD piyasası için ayrı eşikler: risksiz faiz (~%4) ve tipik getiri aralıkları
// Türkiye'den (yüksek enflasyon/faiz) çok farklı olduğundan TR eşikleri ABD
// fonlarını (ör. SPY, AGG) haksız yere düşük puanlar. Sharpe/volatilite/drawdown
// eşikleri piyasadan bağımsız (birimsiz/ölçekten göreceli) olduğu için TR ile aynı.
export const PROFIL_KRITERLERI_US: Record<YatirimciProfili, ProfilKriterleri> = {
  muhafazakar: {
    maxVolatilite: 10,
    minSharpe: 0,
    minGetiri1Y: 2,
    agirliklar: { getiri: 0.2, sharpe: 0.3, volatilite: 0.35, buyukluk: 0.1, drawdown: 0.05 },
  },
  dengeli: {
    maxVolatilite: 20,
    minSharpe: -0.3,
    minGetiri1Y: 6,
    agirliklar: { getiri: 0.35, sharpe: 0.3, volatilite: 0.2, buyukluk: 0.1, drawdown: 0.05 },
  },
  agresif: {
    maxVolatilite: 100,
    minSharpe: -1,
    minGetiri1Y: -15,
    agirliklar: { getiri: 0.5, sharpe: 0.25, volatilite: 0.1, buyukluk: 0.1, drawdown: 0.05 },
  },
}

export function fonTavsiyelendir(fon: FonAnaliz, profil: YatirimciProfili, piyasa: Piyasa = "TR"): Tavsiye {
  const abd = piyasa === "US"
  const kriterler = (abd ? PROFIL_KRITERLERI_US : PROFIL_KRITERLERI)[profil]
  const ag = kriterler.agirliklar
  const gerekceler: string[] = []
  const uyarilar: string[] = []

  // ─── Profil ağırlıklı ham skorlar (0-100 normalize) ──────────────
  // Getiri skoru: profil ağırlığı ne kadar yüksekse getiri o kadar önemli
  let getiriSkor = 0
  if (fon.getiri1Y !== null) {
    // TR: %45 risksiz faize göre normalize; ABD: çok daha düşük risksiz faiz (~%4)
    // ve tipik getiri aralığı olduğundan ayrı bölen kullanılır.
    getiriSkor = Math.min(100, Math.max(0, (fon.getiri1Y / (abd ? 40 : 150)) * 100))
  } else if (fon.getiri3A !== null) {
    getiriSkor = Math.min(100, Math.max(0, (fon.getiri3A / (abd ? 15 : 40)) * 100))
  }

  // Sharpe skoru: risk/getiri dengesi
  let sharpeSkor = 50
  if (fon.sharpeOrani !== null) {
    sharpeSkor = Math.min(100, Math.max(0, 50 + fon.sharpeOrani * 20))
  }

  // Volatilite skoru: düşük volatilite → yüksek skor (muhafazakâr için kritik)
  let volatiliteSkor = 50
  if (fon.volatilite !== null) {
    // 0% → 100 puan, 100% → 0 puan
    volatiliteSkor = Math.min(100, Math.max(0, 100 - fon.volatilite))
  }

  // Büyüklük/likidite skoru — ABD fonlarında bu veri yok (0), bilinmiyor kabul edip nötr puanla
  let buyuklukSkor = 50
  if (fon.portfoyBuyukluk > 5_000_000_000) buyuklukSkor = 100
  else if (fon.portfoyBuyukluk > 1_000_000_000) buyuklukSkor = 80
  else if (fon.portfoyBuyukluk > 100_000_000) buyuklukSkor = 60
  else if (fon.portfoyBuyukluk > 10_000_000) buyuklukSkor = 40
  else if (fon.portfoyBuyukluk > 0) buyuklukSkor = 20

  // Drawdown skoru
  let drawdownSkor = 50
  if (fon.maxDrawdown !== null) {
    drawdownSkor = Math.min(100, Math.max(0, 100 + fon.maxDrawdown * 2)) // -50% → 0, 0% → 100
  }

  // ─── Profil ağırlıklarıyla ağırlıklı ortalama ────────────────────
  const puan = Math.round(
    getiriSkor * ag.getiri +
    sharpeSkor * ag.sharpe +
    volatiliteSkor * ag.volatilite +
    buyuklukSkor * ag.buyukluk +
    drawdownSkor * ag.drawdown
  ) * 100 / (ag.getiri + ag.sharpe + ag.volatilite + ag.buyukluk + ag.drawdown) / 100

  const puanSonuc = Math.min(100, Math.max(0, puan))

  // ─── Gerekçe ve uyarılar ─────────────────────────────────────────
  if (fon.getiri1Y !== null) {
    const guclu = abd ? 25 : 80
    const iyi = abd ? 10 : 30
    if (fon.getiri1Y > guclu) gerekceler.push(`1 yıllık getiri güçlü: ${yuzde(fon.getiri1Y)}`)
    else if (fon.getiri1Y > iyi) gerekceler.push(`1 yıllık getiri iyi: ${yuzde(fon.getiri1Y)}`)
    else if (fon.getiri1Y < 0) uyarilar.push(`1 yıllık getiri negatif: ${yuzde(fon.getiri1Y)}`)
  }

  if (fon.getiri3A !== null) {
    const guclu = abd ? 8 : 15
    if (fon.getiri3A > guclu) gerekceler.push(`3 aylık momentum güçlü: ${yuzde(fon.getiri3A)}`)
    else if (fon.getiri3A < -5) uyarilar.push(`3 aylık momentum zayıf: ${yuzde(fon.getiri3A)}`)
  }

  if (fon.sharpeOrani !== null) {
    if (fon.sharpeOrani > 1.5) gerekceler.push(`Mükemmel risk/getiri dengesi (Sharpe: ${fon.sharpeOrani.toFixed(2)})`)
    else if (fon.sharpeOrani > 0.5) gerekceler.push(`İyi risk/getiri dengesi (Sharpe: ${fon.sharpeOrani.toFixed(2)})`)
    else if (fon.sharpeOrani < -0.5) uyarilar.push(`Riske göre yetersiz getiri (Sharpe: ${fon.sharpeOrani.toFixed(2)})`)
  }

  if (fon.volatilite !== null) {
    if (profil === "muhafazakar" && fon.volatilite < 10) {
      gerekceler.push(`Düşük risk: volatilite ${yuzde(fon.volatilite)}`)
    } else if (fon.volatilite > kriterler.maxVolatilite) {
      uyarilar.push(`Profiliniz için yüksek volatilite: ${yuzde(fon.volatilite)} (max %${kriterler.maxVolatilite})`)
    }
    if (profil === "agresif" && fon.volatilite < 8) {
      uyarilar.push(`Agresif profil için çok düşük risk`)
    }
  }

  if (fon.maxDrawdown !== null) {
    if (fon.maxDrawdown > -10) gerekceler.push(`Düşük maksimum kayıp: ${yuzde(fon.maxDrawdown)}`)
    else if (fon.maxDrawdown < -35) uyarilar.push(`Yüksek maksimum kayıp riski: ${yuzde(fon.maxDrawdown)}`)
  }

  if (fon.portfoyBuyukluk > 1_000_000_000) {
    gerekceler.push(`Büyük ve likit fon (${(fon.portfoyBuyukluk / 1e9).toFixed(1)}B ₺)`)
  } else if (fon.portfoyBuyukluk > 0 && fon.portfoyBuyukluk < 10_000_000) {
    uyarilar.push(`Küçük portföy büyüklüğü — likidite riski olabilir`)
  }

  if (fon.getiri1H !== null && fon.getiri1A !== null && fon.getiri1H > 0 && fon.getiri1A > 0) {
    gerekceler.push(`Kısa vadeli momentum pozitif`)
  }

  const profilUyumu = hesaplaProfilUyumu(fon, profil, piyasa)

  // ─── Derece ───────────────────────────────────────────────────────
  let derece: Tavsiye["derece"]
  if (puanSonuc >= 80) derece = "guclu_al"
  else if (puanSonuc >= 65) derece = "al"
  else if (puanSonuc >= 45) derece = "tut"
  else if (puanSonuc >= 30) derece = "sat"
  else derece = "guclu_sat"

  return { fon, puan: puanSonuc, derece, gerekceler, uyarilar, profilUyumu }
}

function hesaplaProfilUyumu(fon: FonAnaliz, profil: YatirimciProfili, piyasa: Piyasa = "TR"): number {
  const k = (piyasa === "US" ? PROFIL_KRITERLERI_US : PROFIL_KRITERLERI)[profil]
  let skor = 100

  if (fon.volatilite !== null && fon.volatilite > k.maxVolatilite) {
    skor -= Math.min(40, (fon.volatilite - k.maxVolatilite) * 2)
  }
  if (fon.sharpeOrani !== null && fon.sharpeOrani < k.minSharpe) {
    skor -= 20
  }
  if (fon.getiri1Y !== null && fon.getiri1Y < k.minGetiri1Y) {
    skor -= 15
  }
  return Math.max(0, Math.min(100, skor))
}

export function enIyiFonlar(
  fonlar: FonAnaliz[],
  profil: YatirimciProfili,
  topN = 10
): Tavsiye[] {
  return fonlar
    .map((f) => fonTavsiyelendir(f, profil))
    .filter((t) => t.fon.getiri1Y !== null || t.fon.getiri3A !== null)
    .sort((a, b) => b.puan - a.puan)
    .slice(0, topN)
}

export const DERECE_LABEL: Record<Tavsiye["derece"], string> = {
  guclu_al: "Güçlü Al",
  al: "Al",
  tut: "Tut",
  sat: "Sat",
  guclu_sat: "Güçlü Sat",
}

export const DERECE_RENK: Record<Tavsiye["derece"], string> = {
  guclu_al: "bg-green-600 text-white",
  al: "bg-green-800 text-green-200",
  tut: "bg-yellow-700 text-yellow-200",
  sat: "bg-red-800 text-red-200",
  guclu_sat: "bg-red-600 text-white",
}
