/**
 * Fon gider (yönetim ücreti) kazıyıcı.
 *
 * Gider verisi TEFAS'ta YOK; KAP fon bilgileri sayfasında yıllık uygulanan
 * yönetim ücreti olarak yayınlanıyor ve sayfa sunucudan (cookie'siz) render
 * oluyor — bu yüzden dağılım kazıyıcısının aksine headful Chrome'a gerek yok,
 * düz fetch yeterli.
 *
 * Akış:
 *   1) KAP /YatirimFonlari/ALL → kod→ünvan haritası (URL slug'ı KAP ünvanından üretilir).
 *   2) Her fon için KAP "fon-bilgileri/genel/<kod>-<slug>" → yıllık yönetim ücreti, giriş/çıkış komisyonu, ISIN.
 *   3) Her fon için TEFAS fonBilgiGetir → fonKategori (peer group).
 *   4) Sonuçlar lib/cache.ts ile AYNI biçim/anahtarla (`giderler`) önbelleğe MERGE edilir.
 *      lib/gider.ts'teki fonGiderHaritasiGetir bu haritayı okur.
 *
 * Kullanım:
 *   node scripts/gider-cek.mjs AFA TTE IPB        # belirli fonlar
 *   node scripts/gider-cek.mjs --limit=200        # TEFAS YAT dizininden ilk 200 fon
 *   node scripts/gider-cek.mjs --hepsi            # tüm YAT fonları (uzun sürer)
 *
 * Zamanlama: yönetim ücreti yılda bir-iki kez değişir; haftalık/aylık cron yeterli.
 */
import { promises as fs } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createHash } from "node:crypto"

// --- lib/cache.ts ile birebir aynı önbellek konumu/biçimi ---
const CACHE_DIZIN = join(tmpdir(), "fonlar-tefas-cache")
const cacheYolu = (anahtar) => join(CACHE_DIZIN, createHash("sha1").update(anahtar).digest("hex") + ".json")
async function cacheOku(anahtar) {
  try { return JSON.parse(await fs.readFile(cacheYolu(anahtar), "utf-8")).v } catch { return null }
}
async function cacheYaz(anahtar, veri) {
  await fs.mkdir(CACHE_DIZIN, { recursive: true })
  await fs.writeFile(cacheYolu(anahtar), JSON.stringify({ t: Date.now(), v: veri }), "utf-8")
}

const KAP = "https://www.kap.org.tr"
const TEFAS = "https://www.tefas.gov.tr/api"
const KAP_BASLIK = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "tr-TR,tr;q=0.9",
}
const TEFAS_BASLIK = {
  "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "Mozilla/5.0",
  "Origin": "https://www.tefas.gov.tr", "Referer": "https://www.tefas.gov.tr/",
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const num = (s) => (s == null ? null : parseFloat(String(s).replace(/\./g, "").replace(",", ".")))

// KAP hızlı ardışık isteklerde bağlantıyı düşürebiliyor ("other side closed").
// Geçici hatalarda artan beklemeyle yeniden dener.
async function getir(url, opts, deneme = 3) {
  for (let i = 0; i < deneme; i++) {
    try {
      const r = await fetch(url, opts)
      if (r.ok || r.status === 404) return r
    } catch { /* socket hatası → yeniden dene */ }
    await sleep(500 * (i + 1))
  }
  return null
}

const TR = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", Ö: "o", Ş: "s", Ü: "u", I: "i" }
const slugify = (s) =>
  s.replace(/[çğıİöşüÇĞÖŞÜI]/g, (c) => TR[c]).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")

// KAP RSC payload'ı JSON'u JS string içinde tutar (\" ile escape'li) → önce sadeleştir.
const al = (h, k) => {
  const m = h.match(new RegExp('"' + k + '":"([^"]*)"'))
  return m ? m[1] : null
}

/** KAP /ALL → kod→ünvan haritası. */
async function kapAdHaritasi() {
  const r = await getir(`${KAP}/tr/YatirimFonlari/ALL`, { headers: KAP_BASLIK })
  if (!r) throw new Error("KAP fon listesi alınamadı")
  const raw = (await r.text()).replace(/\\"/g, '"')
  const harita = new Map()
  for (const m of raw.matchAll(/"fundCode":"([A-Z0-9]+)","fundName":"([^"]+)"/g)) if (!harita.has(m[1])) harita.set(m[1], m[2])
  for (const m of raw.matchAll(/"fundName":"([^"]+)","fundCode":"([A-Z0-9]+)"/g)) if (!harita.has(m[2])) harita.set(m[2], m[1])
  return harita
}

/** Bir fonun KAP yönetim ücreti + komisyonları + ISIN. */
async function kapGider(kod, ad) {
  const url = `${KAP}/tr/fon-bilgileri/genel/${kod.toLowerCase()}-${slugify(ad)}`
  const r = await getir(url, { headers: KAP_BASLIK })
  if (!r || !r.ok) return null
  const h = (await r.text()).replace(/\\"/g, '"')
  const yillik = num(al(h, "uygulananYonetimUcretiOranYillikYuzde")) ?? num(al(h, "ictuzukteYerAlanYonetimUcretiOraniYillikYuzde"))
  if (yillik == null) return null
  return {
    yonetimUcretiYillik: yillik,
    girisKomisyon: num(al(h, "girisKomisyonu")),
    cikisKomisyon: num(al(h, "cikisKomisyonu")),
    isin: (h.match(/"isin":"([^"]+)"/i) || [])[1] || (h.match(/TR[A-Z0-9]{10}/) || [])[0] || null,
  }
}

/** TEFAS fonBilgiGetir → fonKategori. */
async function tefasKategori(kod) {
  const r = await getir(`${TEFAS}/funds/fonBilgiGetir`, {
    method: "POST", headers: TEFAS_BASLIK, body: JSON.stringify({ fonKodu: kod, dil: "TR" }),
  })
  if (!r) return null
  try { return (await r.json())?.resultList?.[0]?.fonKategori ?? null } catch { return null }
}

/** TEFAS fonGetir → YAT fon kodları (dizin). */
async function tefasYatKodlari() {
  const r = await getir(`${TEFAS}/funds/fonGetir`, {
    method: "POST", headers: TEFAS_BASLIK, body: JSON.stringify({ dil: "TR" }),
  })
  if (!r) throw new Error("TEFAS fon dizini alınamadı")
  const j = await r.json()
  return (j.resultList || []).filter((f) => f.fonTipAciklama === "Yatırım Fonu" && f.statu === 0).map((f) => f.fonKodu)
}

/** Eşzamanlı (sınırlı) işleyici. */
async function eszamanli(ogeler, limit, fn) {
  let i = 0
  const isci = async () => { while (i < ogeler.length) { const idx = i++; await fn(ogeler[idx], idx) } }
  await Promise.all(Array.from({ length: Math.min(limit, ogeler.length) }, isci))
}

async function main() {
  const args = process.argv.slice(2)
  const limitArg = args.find((a) => a.startsWith("--limit="))
  const hepsi = args.includes("--hepsi")
  let kodlar = args.filter((a) => !a.startsWith("--")).map((k) => k.toUpperCase())

  console.log("KAP fon adları çekiliyor…")
  const adHaritasi = await kapAdHaritasi()
  console.log(`  ${adHaritasi.size} fon adı alındı.`)

  if (!kodlar.length) {
    console.log("TEFAS YAT dizini çekiliyor…")
    kodlar = await tefasYatKodlari()
    if (limitArg) kodlar = kodlar.slice(0, Number(limitArg.split("=")[1]) || 100)
    else if (!hepsi) { console.log("Kod verilmedi. Belirli fonlar için kod yazın ya da --limit=N / --hepsi kullanın."); kodlar = kodlar.slice(0, 100) }
    console.log(`  ${kodlar.length} fon işlenecek.`)
  }

  const mevcut = (await cacheOku("giderler")) || {}
  let basarili = 0, atlanan = 0, islenen = 0
  await eszamanli(kodlar, 3, async (kod) => {
    const ad = adHaritasi.get(kod)
    if (!ad) { atlanan++; return }
    try {
      const [gider, kategori] = await Promise.all([kapGider(kod, ad), tefasKategori(kod)])
      if (!gider) { atlanan++; return }
      mevcut[kod] = { unvan: ad, ...gider, kategori: kategori || "Diğer", t: Date.now() }
      basarili++
    } catch { atlanan++ }
    if (++islenen % 25 === 0) console.log(`  …${islenen}/${kodlar.length} işlendi (${basarili} ok)`)
    await sleep(350)
  })

  await cacheYaz("giderler", mevcut)
  console.log(`\nBitti: ${basarili} fon yazıldı, ${atlanan} atlandı. Toplam haritada ${Object.keys(mevcut).length} fon.`)
}

main().then(() => process.exit(0)).catch((e) => { console.error("HATA:", e.message); process.exit(1) })
