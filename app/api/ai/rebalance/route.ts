import { NextRequest, NextResponse } from "next/server"
import { getAIClient, AI_MODEL, AI_THINKING } from "@/lib/ai"
import { YatirimciProfili } from "@/lib/recommendation"
export const dynamic = "force-static";

interface PozisyonFon {
  kod: string
  unvan: string
  miktar: number
  adet: number
  guncelDeger: number
  getiri1Y: number | null
  volatilite: number | null
  sharpeOrani: number | null
}

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const groq = getAIClient()
  const { fonlar, profil, hedefDagılım } = await req.json() as {
    fonlar: PozisyonFon[]
    profil: YatirimciProfili
    hedefDagılım?: Record<string, number>
  }

  const toplamDeger = fonlar.reduce((s, f) => s + f.guncelDeger, 0)

  const pozisyonlar = fonlar.map((f) => {
    const agirlik = ((f.guncelDeger / toplamDeger) * 100).toFixed(1)
    return `${f.kod} (${f.unvan.substring(0, 35)}): ₺${f.guncelDeger.toLocaleString("tr-TR")} → %${agirlik} ağırlık | 1Y: ${f.getiri1Y !== null ? `%${f.getiri1Y.toFixed(1)}` : "-"} | Vol: ${f.volatilite !== null ? `%${f.volatilite.toFixed(1)}` : "-"} | Sharpe: ${f.sharpeOrani !== null ? f.sharpeOrani.toFixed(2) : "-"}`
  }).join("\n")

  const profilAdi = { muhafazakar: "Muhafazakâr", dengeli: "Dengeli", agresif: "Agresif" }[profil]

  const prompt = `Sen deneyimli bir Türk portföy yöneticisisin. Aşağıdaki mevcut portföyü ${profilAdi} profili için rebalancing açısından değerlendir.

MEVCUT PORTFÖY (Toplam: ₺${toplamDeger.toLocaleString("tr-TR")}):
${pozisyonlar}

${hedefDagılım ? `HEDEF DAĞILIM:\n${Object.entries(hedefDagılım).map(([k, v]) => `${k}: %${v}`).join(", ")}\n` : ""}

Lütfen şu başlıklar altında rebalancing analizi yap:

**MEVCUT DURUM DEĞERLENDİRMESİ**
Portföy ${profilAdi} profili için uygun mu? Genel değerlendirme.

**FAZLA AĞIRLIKLI POZISYONLAR**
Azaltılması gereken fonlar ve ne kadar azaltılmalı (₺ ve % olarak)

**EKSİK AĞIRLIKLI POZISYONLAR**
Artırılması gereken fonlar veya eklenmesi önerilen yeni kategoriler

**REBALANCING PLANI**
Adım adım: Ne sat → Ne al → Hedef dağılım

**BEKLENEN ETKİ**
Bu rebalancing sonrası risk/getiri profili nasıl değişir?

Türkçe yaz, somut ₺ ve % rakamları ver. "Bu yatırım tavsiyesi değildir." uyarısını ekle.`

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL, ...AI_THINKING,
      messages: [{ role: "user", content: prompt }],
      max_tokens: 1200,
    })
    const text = completion.choices[0]?.message?.content ?? ""
    return NextResponse.json({ rapor: text })
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Rebalancing analizi yapılamadı" }, { status: 500 })
  }
}
