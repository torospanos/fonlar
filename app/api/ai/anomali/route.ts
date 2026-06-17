import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
import { FonAnaliz } from "@/lib/types"
export const dynamic = "force-static";

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()
  const { fonlar } = await req.json() as { fonlar: FonAnaliz[] }

  // Ortalama ve standart sapma hesapla
  const getiriler1A = fonlar.filter(f => f.getiri1A !== null).map(f => f.getiri1A!)
  const ort1A = getiriler1A.reduce((a, b) => a + b, 0) / getiriler1A.length
  const std1A = Math.sqrt(getiriler1A.reduce((a, b) => a + Math.pow(b - ort1A, 2), 0) / getiriler1A.length)

  // Anomaliler: ortalamadan 2 std sapma uzakta olanlar
  const anomaliler = fonlar
    .filter(f => f.getiri1A !== null)
    .filter(f => Math.abs(f.getiri1A! - ort1A) > 2 * std1A)
    .sort((a, b) => Math.abs(b.getiri1A! - ort1A) - Math.abs(a.getiri1A! - ort1A))
    .slice(0, 10)

  const anomaliMetni = anomaliler.map(f =>
    `${f.kod} (${f.unvan.substring(0, 35)}): 1A=%${f.getiri1A?.toFixed(1)} (ortalamadan ${((f.getiri1A! - ort1A) / std1A).toFixed(1)} std sapma) | Vol=%${f.volatilite?.toFixed(1) ?? "-"}`
  ).join("\n")

  const prompt = `Sen bir Türk finans piyasası risk analistisisin. TEFAS'ta olağandışı hareket eden fonları analiz et.

PIYASA İSTATİSTİKLERİ:
- Analiz edilen fon sayısı: ${fonlar.length}
- Ortalama 1 aylık getiri: %${ort1A.toFixed(2)}
- Standart sapma: %${std1A.toFixed(2)}

ANOMALI TESPİT EDİLEN FONLAR (2+ std sapma):
${anomaliMetni || "Belirgin anomali tespit edilmedi"}

Bu anomalileri şu başlıklar altında değerlendir:

**NEDEN ANOMALİ?**
Bu kadar sıradışı hareket neden olmuş olabilir? Türkiye piyasaları bağlamında açıkla.

**RİSK Mİ, FIRSAT MI?**
Yüksek hareket eden fonlar için: Al mı, kaç mı?

**YATIRIMCI UYARISI**
Bu anomalilere karşı yatırımcılar ne yapmalı?

Türkçe yaz, 180 kelimeyi geçme.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 700,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ analiz: text, anomaliler, istatistik: { ort1A, std1A, toplamFon: fonlar.length } })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Anomali analizi yapılamadı" }, { status: 500 })
  }
}
