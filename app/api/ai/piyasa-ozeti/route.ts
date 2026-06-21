import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
import { fonGetirileriGetir } from "@/lib/tefas"
export const dynamic = "force-static";

export async function GET(_req: NextRequest) {
  try {
    const fonlar = await fonGetirileriGetir("YAT")

    if (!fonlar.length) {
      return NextResponse.json({ error: "Veri alınamadı" }, { status: 500 })
    }

    interface FonPerf { kod: string; unvan: string; getiri: number; getiri3A: number | null }
    const performanslar: FonPerf[] = []

    // TEFAS yeni API'si hazır dönem getirileri veriyor (1 aylık baz alınıyor).
    // Number.isFinite ile süzüyoruz: getiri1A null VEYA NaN olabilir; NaN == null
    // false olduğu için yalnızca null kontrolü NaN'ı geçirir, bu da ortalamayı
    // NaN (JSON'da null) yapıp listeleri kirletir.
    for (const f of fonlar) {
      if (!Number.isFinite(f.getiri1A)) continue
      performanslar.push({
        kod: f.fonKodu,
        unvan: f.fonUnvan,
        getiri: f.getiri1A as number,
        getiri3A: Number.isFinite(f.getiri3A) ? f.getiri3A : null,
      })
    }

    performanslar.sort((a, b) => b.getiri - a.getiri)

    const pozitif = performanslar.filter((f) => f.getiri > 0).length
    const negatif = performanslar.filter((f) => f.getiri < 0).length
    const ortGetiri = performanslar.reduce((s, f) => s + f.getiri, 0) / performanslar.length
    const enIyi5 = performanslar.slice(0, 5)
    const enKotu5 = performanslar.slice(-5).reverse()
    const enBuyuk5 = [...performanslar]
      .filter((f) => f.getiri3A != null)
      .sort((a, b) => (b.getiri3A ?? 0) - (a.getiri3A ?? 0))
      .slice(0, 5)

    const istatistik = {
      toplamFon: performanslar.length,
      pozitif,
      negatif,
      duzey: performanslar.filter((f) => Math.abs(f.getiri) < 0.1).length,
      ortGetiri,
      enIyi5,
      enKotu5,
      enBuyuk5,
    }

    let ozet: string | null = null
    if (process.env.GROQ_API_KEY) {
      const groq = getAIClient()
      const prompt = `Sen bir Türk finans analistisisin. Bugünkü TEFAS yatırım fonu piyasasını analiz et.

AYLIK ÖZET VERİLERİ (${new Date().toLocaleDateString("tr-TR")}):
- Toplam Fon: ${istatistik.toplamFon}
- Yükselen: ${pozitif} | Düşen: ${negatif} | Değişmeyen: ${istatistik.duzey}
- Ortalama Aylık Getiri: %${ortGetiri.toFixed(2)}

EN İYİ 5 FON (1 aylık):
${enIyi5.map((f) => `${f.kod}: +%${f.getiri.toFixed(2)} — ${f.unvan.substring(0, 40)}`).join("\n")}

EN KÖTÜ 5 FON (1 aylık):
${enKotu5.map((f) => `${f.kod}: %${f.getiri.toFixed(2)} — ${f.unvan.substring(0, 40)}`).join("\n")}

EN İYİ 5 FON (3 aylık):
${enBuyuk5.map((f) => `${f.kod}: %${(f.getiri3A ?? 0).toFixed(2)} — ${f.unvan.substring(0, 40)}`).join("\n")}

Bu verilere dayanarak kısa ve bilgilendirici bir piyasa özeti yaz:

**GENEL DURUM**
[2-3 cümle. Piyasa bu hafta nasıl gitti?]

**ÖNE ÇIKANLAR**
[En iyi ve en kötü performansları değerlendir]

**BÜYÜK FONLAR**
[En büyük fonların performansı ne anlama geliyor?]

**YATIRIMCI İÇİN ÇIKARIM**
[Bu hafta için 1-2 pratik not]

Türkçe yaz, maksimum 250 kelime.`

      const completion = await groq.chat.completions.create({
        model: AI_MODEL, ...AI_THINKING,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 800,
      })
      ozet = completion.choices[0]?.message?.content ?? null
    }

    return NextResponse.json({ istatistik, ozet, tarih: new Date().toISOString() })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Özet alınamadı" }, { status: 500 })
  }
}
