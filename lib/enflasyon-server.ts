import { FonTipi } from "./types"
import { tazeVeyaUret } from "./cache"
import { fonKiyasGetir, fonDizinKodlari } from "./tefas"
import { Donem, EnflasyonDonem, DONEM_GUN } from "./enflasyon"

// Sunucu tarafı TÜFE ve mevduat çekimi (node:fs içeren cache + TEFAS çağrıları).
// Yalnızca route handler'lardan çağrılır; client bileşenlerden import EDİLMEMELİDİR.
//
// TEFAS'ın `fonProfilDtyGetir` ucu, bir fonu seçili dönemde ALTIN/BIST/USD/EUR/
// TÜFE/Mevduat ile kıyaslar (bkz. fonKiyasGetir). TÜFE ve mevduat getirisi tüm
// fonlar için aynı endeks değişimi olduğundan, bir referans fon üzerinden bir kez
// çekip her fona uygulayabiliriz — harici API anahtarı (TÜİK/TCMB) gerekmez.
// İkisi aynı yanıtta geldiği için tek döngüde birlikte çekilir.

const TTL_MS = 12 * 60 * 60_000 // enflasyon aylık açıklanır, mevduat yavaş değişir; 12 saat yeter

/** TEFAS kıyas verisindeki endeks kodları. */
const ENDEKS_KODU = { tufe: "TUFE", mevduat: "MEVDUAT FAIZI" } as const
type Endeks = keyof typeof ENDEKS_KODU

export type EndeksDonem = Record<Endeks, EnflasyonDonem>

/**
 * Dönem dönem TÜFE ve mevduat getirisi (%). Referans fonlar üzerinden çekilir;
 * bir aday fon endekslerden birini vermezse sıradakine geçilir. Önbelleklenir (TTL_MS).
 */
export async function endekslerGetir(fontip: FonTipi = "YAT"): Promise<EndeksDonem> {
  const sonuc = await tazeVeyaUret<EndeksDonem>(`endeksler:${fontip}`, TTL_MS, async () => {
    // Referans fonlar ucuz dizin çağrısından gelir (toplu analize bağımlı değil).
    const adaylar = await fonDizinKodlari(fontip, 8)
    const bos = (): EnflasyonDonem => ({ "1A": null, "3A": null, "6A": null, "1Y": null })
    const cikti: EndeksDonem = { tufe: bos(), mevduat: bos() }
    const endeksler = Object.keys(ENDEKS_KODU) as Endeks[]

    for (const donem of Object.keys(DONEM_GUN) as Donem[]) {
      for (const kod of adaylar) {
        if (endeksler.every((e) => cikti[e][donem] !== null)) break
        try {
          const kiyas = await fonKiyasGetir(kod, DONEM_GUN[donem], fontip)
          for (const e of endeksler) {
            if (cikti[e][donem] !== null) continue
            const satir = kiyas.find((k) => k.kod === ENDEKS_KODU[e])
            if (satir) cikti[e][donem] = satir.getiri
          }
        } catch {
          // bu aday patladı, sonrakini dene
        }
      }
    }
    return cikti
  })
  return sonuc.veri
}

/** Dönem dönem TÜFE getirisi (%). */
export async function enflasyonGetir(fontip: FonTipi = "YAT"): Promise<EnflasyonDonem> {
  return (await endekslerGetir(fontip)).tufe
}

/** Dönem dönem TL mevduat getirisi (%, brüt — stopaj öncesi). */
export async function mevduatGetir(fontip: FonTipi = "YAT"): Promise<EnflasyonDonem> {
  return (await endekslerGetir(fontip)).mevduat
}
