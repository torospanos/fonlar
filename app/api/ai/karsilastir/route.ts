import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
export const dynamic = "force-static";

interface KarsilastirmaFon {
  kod: string
  unvan: string
  toplam: number | null
  getiri1A: number | null
  sonFiyat: number | null
}

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()

  const { fonlar, soru } = await req.json() as {
    fonlar: KarsilastirmaFon[]
    soru?: string
  }

  const fonBilgileri = fonlar.map((f) =>
    `- ${f.kod} (${f.unvan.substring(0, 40)}): 1Y=${f.toplam !== null ? `%${f.toplam.toFixed(1)}` : "-"}, 1A=${f.getiri1A !== null ? `%${f.getiri1A.toFixed(1)}` : "-"}`
  ).join("\n")

  const prompt = `Sen bir Türk finans analisti ve yatırım danışmanısın.

Aşağıdaki fonları karşılaştır:
${fonBilgileri}

${soru ? `KULLANICI SORUSU: ${soru}\n` : ""}

Lütfen şu başlıklar altında analiz yap:

**PERFORMANS KARŞILAŞTIRMASI**
Hangi fon daha iyi getiri sağlamış, farkı ne kadar?

**KAZANAN FON**
Kısa vadeli ve uzun vadeli açıdan hangisi öne çıkıyor?

**TAVSİYE**
Hangisini seçerdim ve neden? (Tek bir net tavsiye ver)

**UYARI**
"Bu analiz yatırım tavsiyesi değildir." ifadesini ekle.

Türkçe yaz, 200 kelimeyi geçme.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 800,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ analiz: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "AI analiz yapılamadı" }, { status: 500 })
  }
}
