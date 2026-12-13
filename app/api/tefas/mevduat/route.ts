import { NextResponse } from "next/server"
import { mevduatGetir } from "@/lib/enflasyon-server"
export const dynamic = "force-dynamic"

/**
 * Dönem dönem (1A/3A/6A/1Y) TL mevduat getirisi (%, brüt — stopaj öncesi).
 * TEFAS kıyas verisinden gelir; mevduat endeksi fon tipinden bağımsızdır.
 */
export async function GET() {
  try {
    const mevduat = await mevduatGetir("YAT")
    return NextResponse.json({ mevduat })
  } catch (e) {
    const mesaj = e instanceof Error ? e.message : "Mevduat verisi alınamadı"
    console.error("[/api/tefas/mevduat]", mesaj)
    return NextResponse.json({ error: mesaj }, { status: 500 })
  }
}
