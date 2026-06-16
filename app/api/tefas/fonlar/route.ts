import { NextRequest, NextResponse } from "next/server"
import { fonGetirileriGetir } from "@/lib/tefas"
import { FonTipi } from "@/lib/types"
export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const fontip = (searchParams.get("fontip") || "YAT") as FonTipi

  try {
    // Tüm fonların hazır hesaplanmış dönem getirileri
    const veriler = await fonGetirileriGetir(fontip)
    return NextResponse.json({ data: veriler, toplam: veriler.length })
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "TEFAS verisi alınamadı"
    console.error("[/api/tefas/fonlar]", mesaj)
    return NextResponse.json({ error: mesaj }, { status: 500 })
  }
}
