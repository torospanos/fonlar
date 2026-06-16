import { NextRequest, NextResponse } from "next/server"
import { fonGecmisGetir, fonDagılımGetir, fonKiyasGetir } from "@/lib/tefas"
import { fonAnalizEt } from "@/lib/analysis"
import { FonTipi } from "@/lib/types"
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ kod: string }> }
) {
  const { kod } = await params
  const { searchParams } = new URL(req.url)
  const fontip = (searchParams.get("fontip") || "YAT") as FonTipi
  const gun = parseInt(searchParams.get("gun") || "365")

  try {
    // dagilim/kiyas başarısız olsa bile veriler dönsün
    const [veriler, dagilim, kiyas] = await Promise.allSettled([
      fonGecmisGetir(kod.toUpperCase(), gun, fontip),
      fonDagılımGetir(kod.toUpperCase(), fontip),
      fonKiyasGetir(kod.toUpperCase(), gun, fontip),
    ])

    if (veriler.status === "rejected") {
      console.error("[/api/tefas/fon]", kod, veriler.reason)
      return NextResponse.json({ error: "Fon verisi alınamadı" }, { status: 500 })
    }

    const fonVerileri = veriler.value
    const analiz = fonAnalizEt(fonVerileri, fontip)
    const dagilimVeri = dagilim.status === "fulfilled" ? dagilim.value : {}
    const kiyasVeri = kiyas.status === "fulfilled" ? kiyas.value : []

    return NextResponse.json({ veriler: fonVerileri, analiz, dagilim: dagilimVeri, kiyas: kiyasVeri })
  } catch (e) {
    return NextResponse.json({ error: "Fon verisi alınamadı" }, { status: 500 })
  }
}
