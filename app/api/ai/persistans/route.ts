import { NextRequest, NextResponse } from "next/server"
import { aiTamamla } from "@/lib/ai"
import { fonGecmisGetir } from "@/lib/tefas"
import { usFonGecmisGetir } from "@/lib/yahoo"
import { performansPersistansHesapla } from "@/lib/analysis"
import { FonTipi, Piyasa } from "@/lib/types"
export const dynamic = "force-dynamic"
// AI üretimi uzun sürebilir; Vercel'in 10 sn'lik varsayılan limitini aşar.
export const maxDuration = 60

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "API key ayarlanmamış" }, { status: 400 })
  }

  const { kod, unvan, fontip = "YAT", piyasa = "TR" } = await req.json() as {
    kod: string
    unvan?: string
    fontip?: FonTipi
    piyasa?: Piyasa
  }

  if (!kod) {
    return NextResponse.json({ error: "Fon kodu gerekli" }, { status: 400 })
  }

  try {
    let veriler
    if (piyasa === "US") {
      // Yahoo 2 yıllık günlük seri döner — çeyreklik dönem analizi için yeterli.
      const sonucUs = await usFonGecmisGetir(kod.toUpperCase())
      if (!sonucUs) {
        return NextResponse.json({ error: "ABD fonu bulunamadı" }, { status: 404 })
      }
      veriler = sonucUs.veriler
    } else {
      // 3 yıllık (periyoda yuvarlanır: 36 ay) geçmiş — çeyreklik dönem analizi için.
      veriler = await fonGecmisGetir(kod.toUpperCase(), 1095, fontip)
    }
    const sonuc = performansPersistansHesapla(veriler)

    if (!sonuc) {
      return NextResponse.json(
        { error: "Tutarlılık analizi için yeterli geçmiş veri yok (en az ~6 aylık fiyat serisi gerekli)" },
        { status: 400 }
      )
    }

    const donemMetni = sonuc.donemGetirileri
      .map((g, i) => `Çeyrek ${i + 1}: ${g >= 0 ? "+" : ""}${g.toFixed(2)}%`)
      .join("\n")

    const prompt = `Sen bir yatırım fonu performans analistisin.

FON: ${unvan || kod} (${kod})

Fonun geçmişteki ~90 günlük dönemlere bölünmüş getiri serisi ve türetilmiş tutarlılık metrikleri:

${donemMetni}

METRİKLER:
- Toplam dönem sayısı: ${sonuc.donemSayisi}
- Kazandıran dönem oranı: %${sonuc.kazandiranDonemOrani.toFixed(0)}
- Ardışık dönem otokorelasyonu: ${sonuc.otokorelasyon !== null ? sonuc.otokorelasyon.toFixed(2) : "hesaplanamadı"}
- Değişkenlik katsayısı: ${sonuc.degiskenlikKatsayisi !== null ? sonuc.degiskenlikKatsayisi.toFixed(2) : "hesaplanamadı"}
- Tutarlılık Skoru: ${sonuc.tutarlilikSkoru.toFixed(0)} / 100

Şu başlıklar altında değerlendir:

**TUTARLILIK YORUMU**
Bu skor neden bu seviyede? Fon zaman içinde istikrarlı bir performans mı sergiliyor, yoksa birkaç iyi/kötü döneme mi dayanıyor?

**RİSK SİNYALİ**
Yüksek getiri ama düşük tutarlılık varsa bunun anlamı ne? Yatırımcı neye dikkat etmeli?

**KARŞILAŞTIRMA NOTU**
Bu skorun tek başına yeterli olmadığını, kategori ortalaması ve kıyas ölçütleriyle birlikte değerlendirilmesi gerektiğini belirt.

Türkçe yaz, 200 kelimeyi geçme. "Bu yatırım tavsiyesi değildir ve geçmiş performans gelecek getiriyi garanti etmez." uyarısını ekle.`

    const yorum = await aiTamamla(prompt, 1024, "ai/persistans")

    return NextResponse.json({ sonuc, yorum })
  } catch (e: unknown) {
    const mesaj = e instanceof Error ? e.message : "Tutarlılık analizi oluşturulamadı"
    console.error("[/api/ai/persistans]", mesaj)
    return NextResponse.json({ error: `Tutarlılık analizi oluşturulamadı: ${mesaj}` }, { status: 500 })
  }
}
