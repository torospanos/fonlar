import { NextRequest, NextResponse } from "next/server"
import { tumFonAnalizGetir } from "@/lib/tefas"
import { FonTipi } from "@/lib/types"
export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const fontip = (searchParams.get("fontip") || "YAT") as FonTipi

  try {
    // Tüm fonların hazır hesaplanmış dönem getirileri (tek çağrı)
    const analizler = await tumFonAnalizGetir(fontip)
    return NextResponse.json({ data: analizler, toplam: analizler.length })
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "Analiz yapılamadı"
    console.error("[/api/tefas/analiz]", mesaj)
    return NextResponse.json({ error: mesaj }, { status: 500 })
  }
}
