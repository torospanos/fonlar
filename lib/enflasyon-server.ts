import { FonTipi } from "./types"
import { tazeVeyaUret } from "./cache"
import { fonKiyasGetir, fonGetirileriGetir } from "./tefas"
import { Donem, EnflasyonDonem, DONEM_GUN } from "./enflasyon"

// Sunucu tarafı TÜFE çekimi (node:fs içeren cache + TEFAS çağrıları). Yalnızca
// route handler'lardan çağrılır; client bileşenlerden import EDİLMEMELİDİR.
//
// TEFAS'ın `fonProfilDtyGetir` ucu, bir fonu seçili dönemde ALTIN/BIST/USD/EUR/
// TÜFE/Mevduat ile kıyaslar (bkz. fonKiyasGetir). TÜFE getirisi tüm fonlar için
// aynı endeks değişimi olduğundan, bir referans fon üzerinden bir kez çekip her
// fona uygulayabiliriz — harici API anahtarı (TÜİK/TCMB) gerekmez.

const TTL_MS = 12 * 60 * 60_000 // enflasyon aylık açıklanır; 12 saat tazelik yeter

/**
 * Dönem dönem TÜFE getirisi (%). Bir referans fon üzerinden çekilir; ilk aday
 * fon kıyas verisi vermezse sıradakine geçilir. Sonuç önbelleklenir (TTL_MS).
 */
export async function enflasyonGetir(fontip: FonTipi = "YAT"): Promise<EnflasyonDonem> {
  const sonuc = await tazeVeyaUret<EnflasyonDonem>(`enflasyon:${fontip}`, TTL_MS, async () => {
    const liste = await fonGetirileriGetir(fontip)
    const adaylar = liste.slice(0, 8).map((f) => f.fonKodu)
    const cikti: EnflasyonDonem = { "1A": null, "3A": null, "6A": null, "1Y": null }

    for (const donem of Object.keys(DONEM_GUN) as Donem[]) {
      for (const kod of adaylar) {
        try {
          const kiyas = await fonKiyasGetir(kod, DONEM_GUN[donem], fontip)
          const tufe = kiyas.find((k) => k.kod === "TUFE")
          if (tufe) {
            cikti[donem] = tufe.getiri
            break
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
