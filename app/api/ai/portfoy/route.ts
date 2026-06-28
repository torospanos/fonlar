import { NextRequest, NextResponse } from "next/server"
import { aiTamamla } from "@/lib/ai"
import { FonAnaliz } from "@/lib/types"
import { YatirimciProfili } from "@/lib/recommendation"
export const dynamic = "force-dynamic"
// AI üretimi 15-35 sn sürebilir; Vercel'in 10 sn'lik varsayılan limitini aşar.
export const maxDuration = 60

const PROFIL_ADI: Record<YatirimciProfili, string> = {
  muhafazakar: "Muhafazakâr (düşük risk, sermaye koruma öncelikli)",
  dengeli: "Dengeli (orta risk, getiri ve güvenlik dengesi)",
  agresif: "Agresif (yüksek risk, maksimum getiri hedefli)",
}

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const { butce, profil, sure, fonlar, pazar = "TEFAS" } = (await req.json()) as {
    butce: number
    profil: YatirimciProfili
    sure: string
    fonlar: FonAnaliz[]
    pazar?: "TEFAS" | "ABD"
  }

  const abd = pazar === "ABD"
  const pb = abd ? "$" : "₺"
  const butceStr = abd ? `$${butce.toLocaleString("en-US")}` : `₺${butce.toLocaleString("tr-TR")}`

  const fonListesi = fonlar
    .slice(0, 25)
    .map((f) => {
      const ortak = `${f.kod} | ${f.unvan.substring(0, 45)} | 1Y: ${f.getiri1Y?.toFixed(1) ?? "-"}% | 3A: ${f.getiri3A?.toFixed(1) ?? "-"}% | Sharpe: ${f.sharpeOrani?.toFixed(2) ?? "-"} | Vol: ${f.volatilite?.toFixed(1) ?? "-"}%`
      return abd ? ortak : `${ortak} | Büyüklük: ₺${(f.portfoyBuyukluk / 1e6).toFixed(0)}M`
    })
    .join("\n")

  const persona = abd
    ? "Sen deneyimli bir global portföy yöneticisisin. Aşağıdaki yatırımcı için ABD borsasında işlem gören ETF ve yatırım fonlarına dayalı optimal bir portföy oluştur."
    : "Sen deneyimli bir Türk portföy yöneticisisin. Aşağıdaki yatırımcı için TEFAS verilerine dayalı optimal bir fon portföyü oluştur."
  const veriEtiketi = abd
    ? "ALGORİTMANIN ÖNERDİĞİ EN İYİ ABD FONLARI (gerçek Yahoo Finance verileri, USD):"
    : "ALGORİTMANIN ÖNERDİĞİ EN İYİ FONLAR (gerçek TEFAS verileri):"
  const notlar = abd
    ? "Getiriler USD bazlıdır; ABD risksiz faizi ~%4'tür (TEFAS'taki ~%45 ile karıştırma). Bir kur (TL/USD) riski uyarısı ekle."
    : ""

  const prompt = `${persona}

YATIRIMCI BİLGİLERİ:
- Bütçe: ${butceStr}
- Risk Profili: ${PROFIL_ADI[profil]}
- Yatırım Süresi: ${sure}

${veriEtiketi}
${fonListesi}

Yukarıdaki listeden seçerek 3-5 fonluk bir portföy öner. Şu formatı kullan:

**PORTFÖY DAĞILIMI**

[Her fon için ayrı madde:]
🔹 **[FON KODU]** — [Fon adının kısaltması]
   - Ağırlık: %[X] → ${pb}[tutar]
   - Gerekçe: [1-2 cümle neden bu fon seçildi]

**STRATEJİ**
[Portföyün genel mantığını 2-3 cümleyle açıkla. Neden bu dağılım bu profile uygun?]

**DİKKAT EDİLMESİ GEREKENLER**
[2-3 madde halinde pratik uyarılar]${notlar ? `\n${notlar}` : ""}

⚠️ *Bu analiz yatırım tavsiyesi değildir. Geçmiş performans gelecek getiriyi garanti etmez.*

Türkçe yaz. Tutarlar ${pb} cinsinden olsun. Ağırlıklar toplamı %100 olsun.`

  try {
    const text = await aiTamamla(prompt, 1800, "ai/portfoy")
    if (!text.trim()) {
      return NextResponse.json({ error: "AI boş yanıt döndü, lütfen tekrar deneyin" }, { status: 502 })
    }
    return NextResponse.json({ portfoy: text })
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "Portföy oluşturulamadı"
    console.error("[/api/ai/portfoy]", mesaj)
    return NextResponse.json({ error: `Portföy oluşturulamadı: ${mesaj}` }, { status: 500 })
  }
}
