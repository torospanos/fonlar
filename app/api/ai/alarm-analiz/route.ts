import { NextRequest, NextResponse } from "next/server"
import Groq from "groq-sdk"
export const dynamic = "force-static";

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

  const { fonKod, fonUnvan, hedefFiyat, guncelFiyat, yon } = await req.json() as {
    fonKod: string
    fonUnvan: string
    hedefFiyat: number
    guncelFiyat: number
    yon: "yukari" | "asagi"
  }

  const fark = ((guncelFiyat - hedefFiyat) / hedefFiyat * 100).toFixed(2)
  const yonMetin = yon === "yukari" ? "yükseldi" : "düştü"

  const prompt = `Sen bir Türk finans analisti ve yatırım danışmanısın.

Aşağıdaki yatırım fonu fiyat alarmı tetiklendi:

- Fon: ${fonKod} — ${fonUnvan}
- Alarm Yönü: Fiyat ${yonMetin}
- Hedef Fiyat: ₺${hedefFiyat}
- Gerçekleşen Fiyat: ₺${guncelFiyat.toFixed(6)}
- Değişim: %${fark}

Bu fiyat hareketini değerlendir:
1. Bu hareket neden gerçekleşmiş olabilir? (Türkiye piyasaları bağlamında olası sebepler)
2. Yatırımcı şimdi ne yapmalı? (Al / Sat / Bekle)
3. Dikkat edilmesi gereken bir sonraki seviye nedir?

Türkçe yaz, 150 kelimeyi geçme. Son satırda "Bu yatırım tavsiyesi değildir." uyarısını ekle.`

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 512,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ analiz: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "AI analiz yapılamadı" }, { status: 500 })
  }
}
