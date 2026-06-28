import { NextRequest, NextResponse } from "next/server"
import { aiTamamla } from "@/lib/ai"
import { YatirimciProfili } from "@/lib/recommendation"
export const dynamic = "force-dynamic"
// AI üretimi uzun sürebilir; Vercel'in 10 sn'lik varsayılan limitini aşar.
export const maxDuration = 60

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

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
    const text = await aiTamamla(prompt, 1024, "ai/risk-raporu")
    return NextResponse.json({ rapor: text })
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "Risk raporu oluşturulamadı"
    console.error("[/api/ai/risk-raporu]", mesaj)
    return NextResponse.json({ error: `Risk raporu oluşturulamadı: ${mesaj}` }, { status: 500 })
  }
}
