import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
export const dynamic = "force-static";

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()

  const { fonKod, fonUnvan, hedefFiyat, guncelFiyat, yon, piyasa = "TR" } = await req.json() as {
    fonKod: string
    fonUnvan: string
    hedefFiyat: number
    guncelFiyat: number
    yon: "yukari" | "asagi"
    piyasa?: "TR" | "US"
  }

  const abd = piyasa === "US"
  const paraSembolu = abd ? "$" : "₺"
  const fiyatHassasiyeti = abd ? 2 : 6

  const fark = ((guncelFiyat - hedefFiyat) / hedefFiyat * 100).toFixed(2)
  const yonMetin = yon === "yukari" ? "yükseldi" : "düştü"

  const prompt = `Sen ${abd ? "global piyasalara hâkim bir finans analisti" : "bir Türk finans analisti"} ve yatırım danışmanısın.

Aşağıdaki ${abd ? "ABD borsasında işlem gören fonun (ETF/yatırım fonu)" : "yatırım fonunun"} fiyat alarmı tetiklendi:

- Fon: ${fonKod} — ${fonUnvan}
- Alarm Yönü: Fiyat ${yonMetin}
- Hedef Fiyat: ${paraSembolu}${hedefFiyat}
- Gerçekleşen Fiyat: ${paraSembolu}${guncelFiyat.toFixed(fiyatHassasiyeti)}
- Değişim: %${fark}

Bu fiyat hareketini değerlendir:
1. Bu hareket neden gerçekleşmiş olabilir? (${abd ? "ABD piyasaları bağlamında" : "Türkiye piyasaları bağlamında"} olası sebepler)
2. Yatırımcı şimdi ne yapmalı? (Al / Sat / Bekle)
3. Dikkat edilmesi gereken bir sonraki seviye nedir?

Türkçe yaz, 150 kelimeyi geçme. Son satırda "Bu yatırım tavsiyesi değildir." uyarısını ekle.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 512,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ analiz: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "AI analiz yapılamadı" }, { status: 500 })
  }
}
