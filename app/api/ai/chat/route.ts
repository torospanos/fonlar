import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
export const dynamic = "force-static";

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()

  const { mesajlar, piyasaOzeti } = await req.json() as {
    mesajlar: { role: "user" | "assistant"; content: string }[]
    piyasaOzeti?: string
  }

  const sistemPrompt = `Sen FonAnaliz platformunun AI asistanısın. Türk yatırım fonları (TEFAS) konusunda uzman bir finans danışmanısın.

Kullanıcılara şu konularda yardım edebilirsin:
- Yatırım fonu tipleri (Hisse, Borçlanma, Para Piyasası, Altın, Karma, vb.)
- Risk/getiri dengesi ve Sharpe oranı gibi metrikler
- Portföy çeşitlendirmesi
- Türkiye piyasa koşulları ve enflasyon etkisi
- Fon seçimi kriterleri

${piyasaOzeti ? `GÜNCEL PİYASA BİLGİSİ:\n${piyasaOzeti}\n` : ""}

Önemli kurallar:
- Her zaman Türkçe yanıt ver
- Yatırım tavsiyesi verirken yasal uyarıyı ekle
- Yanıtları kısa ve net tut (max 200 kelime)
- Rakam verirken Türk lirası ve Türkiye bağlamını kullan`

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const completion = await groq.chat.completions.create({
          model: AI_MODEL, ...AI_THINKING,
          messages: [
            { role: "system", content: sistemPrompt },
            ...mesajlar,
          ],
          max_tokens: 1024,
          stream: true,
        })

        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content || ""
          if (text) {
            controller.enqueue(encoder.encode(text))
          }
        }
        controller.close()
      } catch (e: any) {
        controller.enqueue(encoder.encode(`\n[HATA: ${e.message}]`))
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Transfer-Encoding": "chunked",
    },
  })
}
