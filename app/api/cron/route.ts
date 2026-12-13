import { NextRequest, NextResponse } from "next/server"
import { fonOnbellekYenile } from "@/lib/tefas"
import { FonTipi } from "@/lib/types"

export const dynamic = "force-dynamic"
// Fanout pahalı; barındırma izin verdiğince uzun süre tanı (Vercel'de plana bağlı).
export const maxDuration = 300

/**
 * Arka plan önbellek yenileme ucu. Vercel'de `?tip=YAT|EMK&parca=N` ile tek parça
 * işlenir ve sonuç Vercel Blob'a yazılır; yerelde parametresiz çağrı her şeyi yeniler. Bir zamanlayıcı (Vercel Cron, Windows Task
 * Scheduler + curl, GitHub Actions, cron…) periyodik çağırır; tüm fonların
 * analizini yeniden hesaplayıp dosya önbelleğine yazar. Böylece kullanıcı
 * istekleri 2000+ fonluk fanout'u asla tetiklemez.
 *
 * Güvenlik: CRON_SECRET tanımlıysa "Authorization: Bearer <secret>" veya
 * "?secret=<secret>" gerekir. Tanımlı değilse (yalnız geliştirme) serbesttir.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (secret) {
    const yetki = req.headers.get("authorization")
    const sorgu = req.nextUrl.searchParams.get("secret")
    if (yetki !== `Bearer ${secret}` && sorgu !== secret) {
      return NextResponse.json({ error: "Yetkisiz" }, { status: 401 })
    }
  }

  // Vercel'de her cron tek bir parçayı işler: /api/cron?tip=YAT&parca=1 (bkz. vercel.json)
  const tipParam = req.nextUrl.searchParams.get("tip")
  const parcaParam = req.nextUrl.searchParams.get("parca")
  const tip = tipParam === "YAT" || tipParam === "EMK" ? (tipParam as FonTipi) : undefined
  const parca = parcaParam ? Number(parcaParam) : undefined

  const t0 = Date.now()
  try {
    const sayilar = await fonOnbellekYenile(tip, parca)
    return NextResponse.json({
      ok: true,
      sayilar,
      sureMs: Date.now() - t0,
      zaman: new Date().toISOString(),
    })
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "Önbellek yenilenemedi"
    console.error("[/api/cron]", mesaj)
    return NextResponse.json({ ok: false, error: mesaj }, { status: 500 })
  }
}
