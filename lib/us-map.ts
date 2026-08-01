import { FonAnaliz } from "./types"

/**
 * Yahoo kaynaklı ABD fon analizini (UsFonAnaliz benzeri ham nesne) ortak
 * FonAnaliz şekline çevirir. ABD fonlarında portföy büyüklüğü/kişi sayısı
 * verisi olmadığı için bunlar 0'dır. Screener, AI portföy gibi FonAnaliz
 * bekleyen akışların ABD evrenini yeniden kullanabilmesi içindir.
 */
export function abdFonuFonAnaliz(f: Record<string, unknown>): FonAnaliz {
  return {
    kod: f.kod as string,
    unvan: f.unvan as string,
    sonFiyat: f.sonFiyat as number,
    portfoyBuyukluk: 0,
    kisiSayisi: 0,
    getiri1H: (f.getiri1H ?? null) as number | null,
    getiri1A: (f.getiri1A ?? null) as number | null,
    getiri3A: (f.getiri3A ?? null) as number | null,
    getiri6A: (f.getiri6A ?? null) as number | null,
    getiri1Y: (f.getiri1Y ?? null) as number | null,
    volatilite: (f.volatilite ?? null) as number | null,
    sharpeOrani: (f.sharpeOrani ?? null) as number | null,
    maxDrawdown: (f.maxDrawdown ?? null) as number | null,
    tutarlilikSkoru: null,
    fonTipi: "YAT",
  }
}
