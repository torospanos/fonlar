import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
import { FonAnaliz } from "@/lib/types"
export const dynamic = "force-static";

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()
  const { fon } = await req.json() as { fon: FonAnaliz }

  // Fon tipini unvandan çıkar
  const unvan = fon.unvan.toLowerCase()
  let fonKategori = "karma"
  if (unvan.includes("altin") || unvan.includes("altın") || unvan.includes("kiymetli")) fonKategori = "altın"
  else if (unvan.includes("dolar") || unvan.includes("döviz") || unvan.includes("yabanci") || unvan.includes("yabancı")) fonKategori = "döviz"
  else if (unvan.includes("hisse") || unvan.includes("borsa") || unvan.includes("bist")) fonKategori = "hisse senedi"
  else if (unvan.includes("borçlanma") || unvan.includes("tahvil") || unvan.includes("bono")) fonKategori = "borçlanma araçları"
  else if (unvan.includes("para piyasası") || unvan.includes("likit")) fonKategori = "para piyasası"
  else if (unvan.includes("eurobond") || unvan.includes("euro")) fonKategori = "eurobond"
  else if (unvan.includes("katılım") || unvan.includes("kira")) fonKategori = "katılım/kira sertifikası"

  const prompt = `Sen bir Türk finans piyasası analistisisin. ${new Date().toLocaleDateString("tr-TR")} tarihi itibarıyla Türkiye'deki ${fonKategori} kategorisindeki yatırım fonlarına etki eden güncel faktörleri ve piyasa havasını değerlendir.

FON BİLGİSİ:
- Kod: ${fon.kod}
- Ad: ${fon.unvan}
- Kategori: ${fonKategori}
- Son 1 Ay: ${fon.getiri1A !== null ? `%${fon.getiri1A.toFixed(2)}` : "veri yok"}
- Son 1 Yıl: ${fon.getiri1Y !== null ? `%${fon.getiri1Y.toFixed(2)}` : "veri yok"}

Şu başlıklar altında piyasa sentiment analizi yap:

**GENEL PIYASA HAVASI**
Bu fon kategorisi için şu an piyasa havası nasıl? (Olumlu / Nötr / Olumsuz)

**ETKİLEYEN FAKTÖRLER**
- Türkiye ekonomisi ve TCMB politikaları bağlamında bu kategoriyi etkileyen 3 önemli faktör

**FIRSATLAR & RİSKLER**
Bu kategoride kısa vadeli fırsatlar ve riskler neler?

**SENTIMENT SKORU**
1-10 arası sentiment skoru ver: 1=çok olumsuz, 10=çok olumlu. Kısa gerekçe ekle.

Türkçe yaz, 200 kelimeyi geçme. "Bu analiz gerçek zamanlı haber değil, genel piyasa bilgisine dayanır." uyarısını ekle.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 800,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ sentiment: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Sentiment analizi yapılamadı" }, { status: 500 })
  }
}
