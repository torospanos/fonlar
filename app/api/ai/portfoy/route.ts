import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
import { FonAnaliz } from "@/lib/types"
import { YatirimciProfili } from "@/lib/recommendation"
export const dynamic = "force-static";

const PROFIL_ADI: Record<YatirimciProfili, string> = {
  muhafazakar: "Muhafazakâr (düşük risk, sermaye koruma öncelikli)",
  dengeli: "Dengeli (orta risk, getiri ve güvenlik dengesi)",
  agresif: "Agresif (yüksek risk, maksimum getiri hedefli)",
}

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()

  const { butce, profil, sure, fonlar } = (await req.json()) as {
    butce: number
    profil: YatirimciProfili
    sure: string
    fonlar: FonAnaliz[]
  }

  const fonListesi = fonlar
    .slice(0, 25)
    .map(
      (f) =>
        `${f.kod} | ${f.unvan.substring(0, 45)} | 1Y: ${f.getiri1Y?.toFixed(1) ?? "-"}% | 3A: ${f.getiri3A?.toFixed(1) ?? "-"}% | Sharpe: ${f.sharpeOrani?.toFixed(2) ?? "-"} | Vol: ${f.volatilite?.toFixed(1) ?? "-"}% | Büyüklük: ₺${(f.portfoyBuyukluk / 1e6).toFixed(0)}M`
    )
    .join("\n")

  const prompt = `Sen deneyimli bir Türk portföy yöneticisisin. Aşağıdaki yatırımcı için TEFAS verilerine dayalı optimal bir fon portföyü oluştur.

YATIRIMCI BİLGİLERİ:
- Bütçe: ₺${butce.toLocaleString("tr-TR")}
- Risk Profili: ${PROFIL_ADI[profil]}
- Yatırım Süresi: ${sure}

ALGORİTMANIN ÖNERDİĞİ EN İYİ FONLAR (gerçek TEFAS verileri):
${fonListesi}

Yukarıdaki listeden seçerek 3-5 fonluk bir portföy öner. Şu formatı kullan:

**PORTFÖY DAĞILIMI**

[Her fon için ayrı madde:]
🔹 **[FON KODU]** — [Fon adının kısaltması]
   - Ağırlık: %[X] → ₺[tutar]
   - Gerekçe: [1-2 cümle neden bu fon seçildi]

**STRATEJİ**
[Portföyün genel mantığını 2-3 cümleyle açıkla. Neden bu dağılım bu profile uygun?]

**DİKKAT EDİLMESİ GEREKENLER**
[2-3 madde halinde pratik uyarılar]

⚠️ *Bu analiz yatırım tavsiyesi değildir. Geçmiş performans gelecek getiriyi garanti etmez.*

Türkçe yaz. Ağırlıklar toplamı %100 olsun.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1800,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ portfoy: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Portföy oluşturulamadı" }, { status: 500 })
  }
}
