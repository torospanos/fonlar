import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
import { YatirimciProfili } from "@/lib/recommendation"
export const dynamic = "force-dynamic"
// AI üretimi uzun sürebilir; Vercel'in 10 sn'lik varsayılan limitini aşar.
export const maxDuration = 60

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()

  const { portfoyMetni, butce, profil, sure, pazar = "TEFAS" } = await req.json() as {
    portfoyMetni: string
    butce: number
    profil: YatirimciProfili
    sure: string
    pazar?: "TEFAS" | "ABD"
  }

  const abd = pazar === "ABD"
  const butceStr = abd ? `$${butce.toLocaleString("en-US")}` : `₺${butce.toLocaleString("tr-TR")}`

  const prompt = `Sen bir risk yönetimi uzmanı ve finans analisti olarak görev yapıyorsun.

Aşağıdaki yatırım portföyünü detaylı risk açısından değerlendir:

PORTFÖY:
${portfoyMetni}

YATIRIMCI BİLGİSİ:
- Bütçe: ${butceStr}${abd ? " (USD; portföy ABD fonlarından oluşur — kur/TL riskini de değerlendir)" : ""}
- Profil: ${profil}
- Süre: ${sure}

Lütfen şu başlıklar altında analiz yap:

**RİSK SKORU**
Bu portföye 1-10 arası risk skoru ver (1=çok düşük, 10=çok yüksek) ve açıkla.

**ÇEŞİTLENDİRME ANALİZİ**
Portföy yeterince çeşitlendirilmiş mi? Korelasyon riskleri var mı?

**ZAYIF NOKTALAR**
- Madde madde en önemli 3 zayıf nokta

**KRİZ SENARYOSU**
Piyasada %20'lik düşüş olursa bu portföy nasıl etkilenir?

**İYİLEŞTİRME ÖNERİLERİ**
- 2-3 somut öneri

Türkçe yaz, 250 kelimeyi geçme. "Bu yatırım tavsiyesi değildir." uyarısını ekle.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1024,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ rapor: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Risk raporu oluşturulamadı" }, { status: 500 })
  }
}
