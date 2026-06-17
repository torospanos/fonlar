import { NextRequest, NextResponse } from "next/server"
import { enflasyonGetir } from "@/lib/enflasyon-server"
import { FonTipi } from "@/lib/types"
export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const fontip = (searchParams.get("fontip") || "YAT") as FonTipi

  try {
    const enflasyon = await enflasyonGetir(fontip)
    return NextResponse.json({ enflasyon })
  } catch (e) {
    const mesaj = e instanceof Error ? e.message : "Enflasyon verisi alınamadı"
    console.error("[/api/tefas/enflasyon]", mesaj)
    return NextResponse.json({ error: mesaj }, { status: 500 })
  }
}
