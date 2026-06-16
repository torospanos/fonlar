// PNG ikon üretici — harici paket gerektirmez
const fs = require("fs")
const zlib = require("zlib")

function crc32(buf) {
  const table = (() => {
    const t = new Uint32Array(256)
    for (let i = 0; i < 256; i++) {
      let c = i
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      t[i] = c
    }
    return t
  })()
  let crc = 0xffffffff
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type)
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}

function createPNG(size, bgR, bgG, bgB, text) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  const ihdrData = Buffer.alloc(13)
  ihdrData.writeUInt32BE(size, 0)
  ihdrData.writeUInt32BE(size, 4)
  ihdrData[8] = 8   // bit depth
  ihdrData[9] = 2   // RGB
  const ihdr = chunk("IHDR", ihdrData)

  // Her satır: filter byte (0) + RGB pixeller
  const rows = []
  const cx = size / 2
  const cy = size / 2
  const radius = size * 0.42

  for (let y = 0; y < size; y++) {
    const row = [0] // filter none
    for (let x = 0; x < size; x++) {
      const dx = x - cx, dy = y - cy
      const dist = Math.sqrt(dx * dx + dy * dy)
      const cornerR = size * 0.18

      // Yuvarlak köşe maskesi (basit yaklaşım)
      const inCornerTL = x < cornerR && y < cornerR && Math.sqrt(Math.pow(x - cornerR, 2) + Math.pow(y - cornerR, 2)) > cornerR
      const inCornerTR = x > size - cornerR && y < cornerR && Math.sqrt(Math.pow(x - (size - cornerR), 2) + Math.pow(y - cornerR, 2)) > cornerR
      const inCornerBL = x < cornerR && y > size - cornerR && Math.sqrt(Math.pow(x - cornerR, 2) + Math.pow(y - (size - cornerR), 2)) > cornerR
      const inCornerBR = x > size - cornerR && y > size - cornerR && Math.sqrt(Math.pow(x - (size - cornerR), 2) + Math.pow(y - (size - cornerR), 2)) > cornerR

      if (inCornerTL || inCornerTR || inCornerBL || inCornerBR) {
        row.push(15, 23, 42) // sayfa arka planı rengi
      } else {
        row.push(bgR, bgG, bgB)
      }
    }
    rows.push(...row)
  }

  const compressed = zlib.deflateSync(Buffer.from(rows))
  const idat = chunk("IDAT", compressed)
  const iend = chunk("IEND", Buffer.alloc(0))

  return Buffer.concat([sig, ihdr, idat, iend])
}

// Mavi (#1d4ed8 = 29,78,216) arka plan, yuvarlak köşe
const icon192 = createPNG(192, 29, 78, 216)
const icon512 = createPNG(512, 29, 78, 216)

fs.writeFileSync("public/icon-192.png", icon192)
fs.writeFileSync("public/icon-512.png", icon512)

console.log("✓ icon-192.png ve icon-512.png oluşturuldu")
