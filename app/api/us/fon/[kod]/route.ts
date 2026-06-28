import { NextRequest, NextResponse } from "next/server"
import { usFonGecmisGetir } from "@/lib/yahoo"
export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Tek bir ABD fonunun fiyat serisi + analizi (Yahoo Finance). */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ kod: string }> }
) {
  const { kod } = await params
  try {
    const sonuc = await usFonGecmisGetir(kod)
    if (!sonuc) {
      return NextResponse.json({ error: "ABD fonu bulunamadı" }, { status: 404 })
    }
    return NextResponse.json(sonuc)
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "ABD fon verisi alınamadı"
    console.error("[/api/us/fon]", kod, mesaj)
    return NextResponse.json({ error: mesaj }, { status: 500 })
  }
}
