import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
import { FonAnaliz } from "@/lib/types"
export const dynamic = "force-static";

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()

  const { sorgu, fonlar } = await req.json() as {
    sorgu: string
    fonlar: FonAnaliz[]
  }

  // AI'dan filtre kriterleri çıkar
  const kriterPrompt = `Kullanıcının yatırım fonu arama sorgusunu analiz et ve JSON filtre kriterleri çıkar.

KULLANICI SORGUSU: "${sorgu}"

Şu JSON formatında yanıt ver (sadece JSON, başka şey yazma):
{
  "minGetiri1Y": number | null,
  "maxGetiri1Y": number | null,
  "minGetiri1A": number | null,
  "maxGetiri1A": number | null,
  "maxVolatilite": number | null,
  "minSharpe": number | null,
  "minPortfoy": number | null,
  "aciklama": "string (hangi kriterlerin uygulandığını Türkçe açıkla)"
}

Örnekler:
- "düşük riskli" → maxVolatilite: 15
- "son 1 yılda %80 üzeri getiri" → minGetiri1Y: 80
- "büyük fonlar" → minPortfoy: 1000000000
- "iyi sharpe oranı" → minSharpe: 0.5
- "bu ay yükselen" → minGetiri1A: 5`

  try {
    const kriterRes = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: kriterPrompt }],
      max_tokens: 300,
    })

    let kriterMetni = kriterRes.choices[0]?.message?.content ?? "{}"
    // JSON bloğunu temizle
    kriterMetni = kriterMetni.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()

    let kriterler: any = {}
    try {
      kriterler = JSON.parse(kriterMetni)
    } catch {
      return NextResponse.json({ error: "Sorgu anlaşılamadı, lütfen daha açık yazın" }, { status: 400 })
    }

    // Filtreleme uygula
    const filtrelenmis = fonlar.filter((fon) => {
      if (kriterler.minGetiri1Y !== null && kriterler.minGetiri1Y !== undefined) {
        if (fon.getiri1Y === null || fon.getiri1Y < kriterler.minGetiri1Y) return false
      }
      if (kriterler.maxGetiri1Y !== null && kriterler.maxGetiri1Y !== undefined) {
        if (fon.getiri1Y === null || fon.getiri1Y > kriterler.maxGetiri1Y) return false
      }
      if (kriterler.minGetiri1A !== null && kriterler.minGetiri1A !== undefined) {
        if (fon.getiri1A === null || fon.getiri1A < kriterler.minGetiri1A) return false
      }
      if (kriterler.maxGetiri1A !== null && kriterler.maxGetiri1A !== undefined) {
        if (fon.getiri1A === null || fon.getiri1A > kriterler.maxGetiri1A) return false
      }
      if (kriterler.maxVolatilite !== null && kriterler.maxVolatilite !== undefined) {
        if (fon.volatilite === null || fon.volatilite > kriterler.maxVolatilite) return false
      }
      if (kriterler.minSharpe !== null && kriterler.minSharpe !== undefined) {
        if (fon.sharpeOrani === null || fon.sharpeOrani < kriterler.minSharpe) return false
      }
      if (kriterler.minPortfoy !== null && kriterler.minPortfoy !== undefined) {
        if (fon.portfoyBuyukluk < kriterler.minPortfoy) return false
      }
      return true
    })

    const sirali = filtrelenmis
      .sort((a, b) => (b.getiri1Y ?? 0) - (a.getiri1Y ?? 0))
      .slice(0, 20)

    return NextResponse.json({
      fonlar: sirali,
      toplam: filtrelenmis.length,
      aciklama: kriterler.aciklama || "Filtre uygulandı",
      kriterler,
    })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Filtre uygulanamadı" }, { status: 500 })
  }
}
