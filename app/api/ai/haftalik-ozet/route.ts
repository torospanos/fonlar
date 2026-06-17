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

  const topFonlar = fonlar
    .filter((f) => f.getiri1A !== null)
    .sort((a, b) => (b.getiri1A ?? 0) - (a.getiri1A ?? 0))

  const en5Kazan = topFonlar.slice(0, 5).map((f) => `${f.kod}: %${f.getiri1A?.toFixed(1)}`).join(", ")
  const en5Kayip = [...topFonlar].reverse().slice(0, 5).map((f) => `${f.kod}: %${f.getiri1A?.toFixed(1)}`).join(", ")

  const enBuyuk = fonlar
    .sort((a, b) => b.portfoyBuyukluk - a.portfoyBuyukluk)
    .slice(0, 3)
    .map((f) => `${f.kod} (₺${(f.portfoyBuyukluk / 1e9).toFixed(1)}B)`)
    .join(", ")

  const volatilFonlar = fonlar
    .filter((f) => f.volatilite !== null)
    .sort((a, b) => (b.volatilite ?? 0) - (a.volatilite ?? 0))
    .slice(0, 3)
    .map((f) => `${f.kod}: %${f.volatilite?.toFixed(1)}`)
    .join(", ")

  const ortalama1A = fonlar
    .filter((f) => f.getiri1A !== null)
    .reduce((acc, f) => acc + (f.getiri1A ?? 0), 0) / fonlar.filter((f) => f.getiri1A !== null).length

  const prompt = `Sen bir Türk finans piyasası analisti olarak bu haftanın TEFAS yatırım fonu piyasasını özetliyorsun.

PIYASA VERİLERİ (${fonlar.length} fon analiz edildi):

📈 En Çok Kazanan (1A): ${en5Kazan}
📉 En Çok Kaybeden (1A): ${en5Kayip}
🏦 En Büyük Fonlar: ${enBuyuk}
⚡ En Volatil Fonlar: ${volatilFonlar}
📊 Piyasa Ortalaması (1A): %${ortalama1A.toFixed(2)}

Aşağıdaki başlıklar altında bu haftanın piyasa özetini hazırla:

**BU HAFTA PİYASA ÖZET**
2-3 cümleyle genel durumu özetle.

**KAZANANLAR**
Hangi fon kategorileri ön plana çıktı?

**KAYBEDENLERİ**
Neden geride kaldılar? Olası sebepler neler?

**ÖNEMLI TREND**
Bu verilere göre öne çıkan en önemli 1 trend nedir?

**YATIRIMCI İÇİN**
Bu haftaki verilere göre yatırımcılar ne yapmalı? (Genel tavsiye)

Türkçe yaz, 220 kelimeyi geçme. Son satırda yasal uyarıyı ekle.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 900,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ ozet: text, olusturmaTarihi: new Date().toISOString() })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Özet oluşturulamadı" }, { status: 500 })
  }
}
