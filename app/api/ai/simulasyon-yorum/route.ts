import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
export const dynamic = "force-static";

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()

  const { fonKod, fonUnvan, miktar, sonDeger, getiriYuzde, baslangicTarih } = await req.json() as {
    fonKod: string
    fonUnvan: string
    miktar: number
    sonDeger: number
    getiriYuzde: number
    baslangicTarih: string
  }

  const baslangic = new Date(baslangicTarih)
  const bugun = new Date()
  const gunSayisi = Math.round((bugun.getTime() - baslangic.getTime()) / (1000 * 60 * 60 * 24))
  const yilSayisi = (gunSayisi / 365).toFixed(1)

  const kazanılanMiktar = sonDeger - miktar

  const prompt = `Sen bir Türk finans analisti olarak yatırım simülasyonu sonucunu yorumluyorsun.

SİMÜLASYON SONUCU:
- Fon: ${fonKod} — ${fonUnvan}
- Yatırım: ₺${miktar.toLocaleString("tr-TR")}
- Başlangıç Tarihi: ${baslangic.toLocaleDateString("tr-TR")}
- Süre: ~${yilSayisi} yıl (${gunSayisi} gün)
- Güncel Değer: ₺${sonDeger.toLocaleString("tr-TR")}
- Kazanç/Kayıp: ${kazanılanMiktar >= 0 ? "+" : ""}₺${Math.round(kazanılanMiktar).toLocaleString("tr-TR")}
- Getiri: ${getiriYuzde >= 0 ? "+" : ""}%${getiriYuzde.toFixed(2)}

Bu simülasyonu şu açılardan değerlendir:

1. **PERFORMANS DEĞERLENDİRME**: Bu getiri iyi mi, kötü mü? Türkiye enflasyonu ve faiz oranları bağlamında açıkla.

2. **YILLIK GETİRİ**: Bileşik yıllık getiri ne kadar? (Hesaplayarak ver)

3. **KRİZ DÖNEMLERİ**: Bu süre zarfında Türk piyasaları hangi kriz dönemlerinden geçti ve fon nasıl etkilenmiş olabilir?

4. **SONUÇ**: Bu yatırım karar doğru muydu? Kısa ve net yanıt.

Türkçe yaz, 200 kelimeyi geçme. "Bu yatırım tavsiyesi değildir." uyarısını ekle.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 800,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ yorum: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Yorum oluşturulamadı" }, { status: 500 })
  }
}
