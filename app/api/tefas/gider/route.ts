import { NextResponse } from "next/server"
import { tumFonAnalizGetir } from "@/lib/tefas"
import { saltOnbellek } from "@/lib/cache"
import { FonGider, GiderSatiri } from "@/lib/gider"
export const dynamic = "force-dynamic"

/**
 * Gider verisi olan fonları (KAP'tan kazınmış `giderler` haritası) TEFAS
 * analiziyle (ünvan, getiri, büyüklük) birleştirip döndürür. Harita boşsa
 * (henüz kazıma yapılmadıysa) boş liste döner; sayfa bunu açıklar.
 */
export async function GET() {
  try {
    const [analizler, giderler] = await Promise.all([
      tumFonAnalizGetir("YAT"),
      saltOnbellek<Record<string, FonGider>>("giderler").then((m) => m ?? {}),
    ])
    const analizMap = new Map(analizler.map((a) => [a.kod, a]))

    const satirlar: GiderSatiri[] = Object.entries(giderler).map(([kod, g]) => {
      const a = analizMap.get(kod)
      return {
        kod,
        unvan: a?.unvan ?? g.unvan ?? kod,
        kategori: g.kategori,
        yonetimUcretiYillik: g.yonetimUcretiYillik,
        girisKomisyon: g.girisKomisyon,
        cikisKomisyon: g.cikisKomisyon,
        getiri1Y: a?.getiri1Y ?? null,
        getiri1A: a?.getiri1A ?? null,
        portfoyBuyukluk: a?.portfoyBuyukluk ?? 0,
      }
    })

    return NextResponse.json({ data: satirlar, toplam: satirlar.length })
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "Gider verisi alınamadı"
    console.error("[/api/tefas/gider]", mesaj)
    return NextResponse.json({ error: mesaj }, { status: 500 })
  }
}
