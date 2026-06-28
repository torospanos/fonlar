import { NextResponse } from "next/server"
import { usFonlariGetir } from "@/lib/yahoo"
export const dynamic = "force-dynamic"

/** Küratörlü ABD fonları (ETF + yatırım fonu) analizi — Yahoo Finance kaynaklı. */
export async function GET() {
  try {
    const data = await usFonlariGetir()
    return NextResponse.json({ data, toplam: data.length })
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "ABD fon verisi alınamadı"
    console.error("[/api/us/fonlar]", mesaj)
    return NextResponse.json({ error: mesaj }, { status: 500 })
  }
}
