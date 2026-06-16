/**
 * Fon varlık dağılımı kazıyıcı (scraper).
 *
 * TEFAS varlık dağılımını artık açık bir API'den vermiyor; yalnızca SSR fon
 * detay sayfasında (F5/TSPD bot kalkanı arkasında) render ediliyor. Bu script
 * gerçek (headful) Chrome'u sürerek kalkanı geçer, "Fon Varlık Dağılımı"
 * tablosunu okur ve lib/cache.ts ile AYNI biçim/anahtarla (`dagilim:<KOD>`)
 * önbelleğe yazar. lib/tefas.ts'teki fonDagılımGetir bu önbelleği okur.
 *
 * Kullanım:
 *   node scripts/dagilim-cek.mjs AFA TTE IPB ...
 *
 * Zamanlama (öneri): dağılım aylık değiştiği için en çok bakılan fonları
 * haftada/ayda bir Windows Task Scheduler veya cron ile çalıştırın.
 */
import { spawn } from "node:child_process"
import { promises as fs } from "node:fs"
import { existsSync, mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createHash } from "node:crypto"

// --- lib/cache.ts ile birebir aynı önbellek konumu/biçimi ---
const CACHE_DIZIN = join(tmpdir(), "fonlar-tefas-cache")
const cacheYolu = (anahtar) =>
  join(CACHE_DIZIN, createHash("sha1").update(anahtar).digest("hex") + ".json")
async function cacheYaz(anahtar, veri) {
  await fs.mkdir(CACHE_DIZIN, { recursive: true })
  await fs.writeFile(cacheYolu(anahtar), JSON.stringify({ t: Date.now(), v: veri }), "utf-8")
}

const CHROME_ADAYLARI = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
]
function chromeBul() {
  const p = CHROME_ADAYLARI.find((x) => existsSync(x))
  if (!p) throw new Error("Chrome/Edge bulunamadı")
  return p
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const PORT = 9233 + Math.floor(Math.random() * 300)

async function wsUrl() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://localhost:${PORT}/json/version`)
      const j = await r.json()
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl
    } catch {}
    await sleep(250)
  }
  throw new Error("CDP başlamadı")
}

// Sayfadaki "Fon Varlık Dağılımı" tablosunu yapılandırılmış olarak okur.
const CIKARIM = `(()=>{
  const tbl=[...document.querySelectorAll('table')].find(t=>/Varl[\\u0131i]k T[\\u00FCu]r/i.test((t.querySelector('thead')||{}).textContent||""));
  if(!tbl) return null;
  const out={};
  for(const tr of tbl.querySelectorAll('tbody tr')){
    const td=tr.querySelectorAll('td'); if(td.length<2) continue;
    const ad=td[0].innerText.trim();
    const oran=parseFloat(td[1].innerText.trim().replace('%','').replace(/\\./g,'').replace(',','.'));
    if(ad && !isNaN(oran)) out[ad]=oran;
  }
  return Object.keys(out).length ? out : null;
})()`

async function main() {
  const kodlar = process.argv.slice(2).map((k) => k.toUpperCase()).filter(Boolean)
  if (!kodlar.length) {
    console.log("Kullanım: node scripts/dagilim-cek.mjs <FONKODU> [FONKODU ...]")
    process.exit(1)
  }

  const udd = mkdtempSync(join(tmpdir(), "dagilim-"))
  const chrome = spawn(chromeBul(), [
    `--remote-debugging-port=${PORT}`, `--user-data-dir=${udd}`,
    "--no-first-run", "--no-default-browser-check", "--disable-gpu",
    "--disable-blink-features=AutomationControlled", "--window-size=1366,1000", "about:blank",
  ], { stdio: "ignore" })

  let ws, sid
  let id = 0
  const bekleyen = new Map()
  const cmd = (method, params = {}) =>
    new Promise((res) => { const i = ++id; bekleyen.set(i, res); ws.send(JSON.stringify({ id: i, method, params, sessionId: sid })) })

  try {
    ws = new WebSocket(await wsUrl())
    await new Promise((res) => (ws.onopen = res))
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && bekleyen.has(m.id)) { bekleyen.get(m.id)(m); bekleyen.delete(m.id) } }

    const t = await cmd("Target.createTarget", { url: "about:blank" })
    const at = await cmd("Target.attachToTarget", { targetId: t.result.targetId, flatten: true })
    sid = at.result.sessionId
    await cmd("Page.enable")

    // Kalkanı bir kez ısıt
    await cmd("Page.navigate", { url: "https://www.tefas.gov.tr/" })
    await sleep(10000)

    let basarili = 0
    for (const kod of kodlar) {
      await cmd("Page.navigate", { url: `https://www.tefas.gov.tr/tr/fon-detayli-analiz/${kod}` })
      // Tablo render olana kadar ~22sn boyunca yokla
      let dagilim = null
      for (let i = 0; i < 11; i++) {
        await sleep(2000)
        const ev = await cmd("Runtime.evaluate", { expression: CIKARIM, returnByValue: true })
        dagilim = ev.result?.result?.value
        if (dagilim) break
      }
      if (dagilim) {
        await cacheYaz(`dagilim:${kod}`, dagilim)
        const ozet = Object.entries(dagilim).map(([a, o]) => `${a} %${o}`).join(", ")
        console.log(`✓ ${kod}: ${ozet}`)
        basarili++
      } else {
        console.log(`✗ ${kod}: dağılım bulunamadı (fon yok olabilir veya sayfa değişti)`)
      }
    }
    console.log(`\nBitti: ${basarili}/${kodlar.length} fon önbelleğe yazıldı.`)
  } finally {
    try { chrome.kill() } catch {}
    try { ws?.close() } catch {}
  }
}

main().then(() => process.exit(0)).catch((e) => { console.error("HATA:", e.message); process.exit(1) })
