export type FonTipi = "YAT" | "EMK"

export interface TefasVeri {
  TARIH: string
  FONKODU: string
  FONUNVAN: string
  FIYAT: number
  TEDPAYSAYISI: number
  KISISAYISI: number
  PORTFOYBUYUKLUK: number
  BORSABULTENFIYAT: string
}

export interface FonAnaliz {
  kod: string
  unvan: string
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
  tutarlilikSkoru: number | null
  fonTipi: FonTipi
}

export interface FonDetay {
  kod: string
  unvan: string
  tip: FonTipi
  veriler: TefasVeri[]
  analiz: FonAnaliz
}

export interface Alarm {
  id: string
  fonKod: string
  fonUnvan: string
  hedefFiyat: number
  yon: "yukari" | "asagi"
  aktif: boolean
  olusturmaTarihi: string
}
