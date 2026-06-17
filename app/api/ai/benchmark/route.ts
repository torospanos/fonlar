import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
export const dynamic = "force-static";

interface BenchmarkVeri {
  fonKod: string
  fonUnvan: string
  fonGetiri: number
  enflasyon: number
  dolar: number
  altin: number
  bist100?: number
}

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()
  const data: BenchmarkVeri = await req.json()

  const karsilastirmalar = [
    { isim: "Enflasyon (TÜFE)", getiri: data.enflasyon },
    { isim: "Dolar (TL)", getiri: data.dolar },
    { isim: "Altın (TL)", getiri: data.altin },
    ...(data.bist100 ? [{ isim: "BIST 100", getiri: data.bist100 }] : []),
  ]

  const enIyi = karsilastirmalar.reduce((a, b) => a.getiri > b.getiri ? a : b)
  const fonKazandi = karsilastirmalar.filter(k => data.fonGetiri > k.getiri).length

  const prompt = `Sen bir Türk finans analistisisin. Bir yatırım fonunun performansını alternatifleriyle karşılaştır.

FON: ${data.fonKod} — ${data.fonUnvan}
Son 1 Yıl Getiri: %${data.fonGetiri.toFixed(2)}

KARŞILAŞTIRMALAR (Son 1 Yıl Tahmini):
- Enflasyon (TÜFE): %${data.enflasyon.toFixed(1)}
- Dolar/TL değişimi: %${data.dolar.toFixed(1)}
- Altın/TL değişimi: %${data.altin.toFixed(1)}
${data.bist100 ? `- BIST 100: %${data.bist100.toFixed(1)}` : ""}

ÖZET: Bu fon ${fonKazandi}/${karsilastirmalar.length} alternatifi geçti. En iyi alternatif: ${enIyi.isim} (%${enIyi.getiri.toFixed(1)})

Şu başlıklar altında analiz yap:

**SONUÇ: FON mu KAZANDI?**
Net bir cevap ver. Fon alternatiflere göre iyi performans gösterdi mi?

**ENFLASYONA KARŞI**
Reel getiri nedir? Satın alma gücü korundu mu?

**DOLAR vs FON**
Dolar almak yerine bu fona yatırmak mantıklı mıydı?

**ALTIN vs FON**
Altın alternatifte ne olurdu?

**SONUÇ TAVSİYESİ**
Geçmiş performansa bakarak bu fon tutulmaya devam edilmeli mi?

Türkçe yaz, 200 kelimeyi geçme. "Geçmiş performans geleceği garanti etmez." uyarısını ekle.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 800,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ analiz: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Benchmark analizi yapılamadı" }, { status: 500 })
  }
}
