import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
import { FonAnaliz } from "@/lib/types"
import { YatirimciProfili } from "@/lib/recommendation"
export const dynamic = "force-static";

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()

  const { fon, profil, mod } = await req.json() as {
    fon: FonAnaliz
    profil?: YatirimciProfili
    mod: "tek_fon" | "profil_tavsiye"
  }

  const profilAdi: Record<YatirimciProfili, string> = {
    muhafazakar: "Muhafazakâr (düşük risk, istikrarlı getiri)",
    dengeli: "Dengeli (orta risk, orta getiri)",
    agresif: "Agresif (yüksek risk, yüksek getiri hedefi)",
  }

  let prompt = ""

  if (mod === "tek_fon") {
    prompt = `Sen bir Türk finans analisti ve yatırım danışmanısın. Aşağıdaki yatırım fonu verilerini analiz ederek kısa ve net bir yatırım tavsiyesi ver.

FON BİLGİLERİ:
- Fon Kodu: ${fon.kod}
- Fon Adı: ${fon.unvan}
- Son Fiyat: ₺${fon.sonFiyat.toFixed(6)}
- Portföy Büyüklüğü: ₺${(fon.portfoyBuyukluk / 1e6).toFixed(1)}M
- Yatırımcı Sayısı: ${fon.kisiSayisi.toLocaleString("tr-TR")}

DÖNEMSEL GETİRİLER:
- 1 Hafta: ${fon.getiri1H !== null ? `%${fon.getiri1H.toFixed(2)}` : "veri yok"}
- 1 Ay: ${fon.getiri1A !== null ? `%${fon.getiri1A.toFixed(2)}` : "veri yok"}
- 3 Ay: ${fon.getiri3A !== null ? `%${fon.getiri3A.toFixed(2)}` : "veri yok"}
- 6 Ay: ${fon.getiri6A !== null ? `%${fon.getiri6A.toFixed(2)}` : "veri yok"}
- 1 Yıl: ${fon.getiri1Y !== null ? `%${fon.getiri1Y.toFixed(2)}` : "veri yok"}

RİSK METRİKLERİ:
- Sharpe Oranı: ${fon.sharpeOrani !== null ? fon.sharpeOrani.toFixed(2) : "veri yok"}
- Yıllık Volatilite: ${fon.volatilite !== null ? `%${fon.volatilite.toFixed(1)}` : "veri yok"}
- Maksimum Drawdown: ${fon.maxDrawdown !== null ? `%${fon.maxDrawdown.toFixed(1)}` : "veri yok"}
${profil ? `\nYATIRIMCI PROFİLİ: ${profilAdi[profil]}` : ""}

Lütfen şu başlıklar altında analiz yap:

**GENEL DEĞERLENDİRME**
2-3 cümleyle fonun genel performansını değerlendir.

**GÜÇLÜ YÖNLER**
- Madde madde güçlü yönleri listele (en fazla 3)

**RİSKLER**
- Madde madde riskleri listele (en fazla 3)

**TAVSİYE**
Net bir tavsiye ver: Al / Tut / Sat ve kısa gerekçe.

**UYARI**
Son olarak "Bu analiz yatırım tavsiyesi niteliği taşımaz, kendi araştırmanızı yapın." uyarısını ekle.

Yanıtı Türkçe ver ve maksimum 300 kelime kullan.`
  } else {
    prompt = `Sen bir Türk finans analisti ve yatırım danışmanısın. ${profilAdi[profil!]} profilli bir yatırımcı için bu fonu değerlendir.

FON: ${fon.kod} — ${fon.unvan}
- 1Y Getiri: ${fon.getiri1Y !== null ? `%${fon.getiri1Y.toFixed(2)}` : "-"}
- Sharpe: ${fon.sharpeOrani !== null ? fon.sharpeOrani.toFixed(2) : "-"}
- Volatilite: ${fon.volatilite !== null ? `%${fon.volatilite.toFixed(1)}` : "-"}
- Max Drawdown: ${fon.maxDrawdown !== null ? `%${fon.maxDrawdown.toFixed(1)}` : "-"}
- Portföy: ₺${(fon.portfoyBuyukluk / 1e6).toFixed(0)}M

Bu fon ${profilAdi[profil!]} profili için uygun mu? 2-3 cümleyle açıkla. Türkçe yaz.`
  }

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1024,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ analiz: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "AI analiz yapılamadı" }, { status: 500 })
  }
}
