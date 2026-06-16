// TEFAS bağlantı teşhisi — uygulamanın kullandığı fetch yoluyla
const API = "https://www.tefas.gov.tr/api"

async function dene(ad, yol, govde) {
  const t0 = Date.now()
  try {
    const res = await fetch(`${API}${yol}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0",
        Origin: "https://www.tefas.gov.tr",
        Referer: "https://www.tefas.gov.tr/",
      },
      body: JSON.stringify(govde),
      cache: "no-store",
    })
    const txt = await res.text()
    console.log(`[${ad}] OK status=${res.status} ms=${Date.now() - t0} len=${txt.length}`)
    console.log(txt.slice(0, 300))
  } catch (e) {
    console.log(`[${ad}] ERR ms=${Date.now() - t0} msg=${e.message} cause=${e.cause?.code ?? "-"}`)
  }
  console.log("---")
}

console.log("node:", process.version)
await dene("fiyat", "/funds/fonFiyatBilgiGetir", { fonKodu: "AFA", dil: "TR", periyod: 1 })
await dene("bilgi", "/funds/fonBilgiGetir", { fonKodu: "AFA", dil: "TR" })
