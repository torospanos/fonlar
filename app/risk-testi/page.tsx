"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft, ChevronRight, CheckCircle, Brain } from "lucide-react"

interface Soru {
  id: number
  soru: string
  secenekler: { label: string; puan: number }[]
}

const SORULAR: Soru[] = [
  {
    id: 1,
    soru: "₺100.000 yatırımınızın bir ayda %20 düştüğünü görünce ne yaparsınız?",
    secenekler: [
      { label: "Hepsini satarım, daha fazla kaybetmek istemem", puan: 1 },
      { label: "Bir kısmını satarım, riski azaltırım", puan: 3 },
      { label: "Beklerim, piyasa toparlar", puan: 5 },
      { label: "Fırsat! Daha fazla alırım", puan: 7 },
    ],
  },
  {
    id: 2,
    soru: "Yatırım süreniz ne kadar?",
    secenekler: [
      { label: "6 aydan az — kısa vadeli ihtiyacım var", puan: 1 },
      { label: "6 ay – 2 yıl arası", puan: 3 },
      { label: "2 – 5 yıl arası", puan: 5 },
      { label: "5 yıldan fazla — uzun vadeli düşünüyorum", puan: 7 },
    ],
  },
  {
    id: 3,
    soru: "Yatırım geliriniz toplam gelirinizin ne kadarı?",
    secenekler: [
      { label: "Tek gelirim — kesinlikle kaybetmemeliyim", puan: 1 },
      { label: "Önemli bir kısmı (%30+)", puan: 3 },
      { label: "Küçük bir kısmı (%10-30)", puan: 5 },
      { label: "Çok küçük bir kısım, kaybetsem sorun olmaz", puan: 7 },
    ],
  },
  {
    id: 4,
    soru: "Geçmişte nasıl yatırımlar yaptınız?",
    secenekler: [
      { label: "Hiç yapmadım veya sadece mevduat", puan: 1 },
      { label: "Tahvil/bono veya düşük riskli fonlar", puan: 3 },
      { label: "Hisse senedi veya karma fonlar", puan: 5 },
      { label: "Kripto, kaldıraçlı işlemler veya agresif fonlar", puan: 7 },
    ],
  },
  {
    id: 5,
    soru: "%15 daha yüksek getiri için %30 kayıp riskini kabul eder misiniz?",
    secenekler: [
      { label: "Kesinlikle hayır", puan: 1 },
      { label: "Pek istemem", puan: 3 },
      { label: "Olabilir, düşünebilirim", puan: 5 },
      { label: "Evet, yüksek risk yüksek getiri demek", puan: 7 },
    ],
  },
  {
    id: 6,
    soru: "Acil durumlar için ne kadar nakit rezerviniz var?",
    secenekler: [
      { label: "Yok veya çok az", puan: 1 },
      { label: "1-3 aylık gider", puan: 3 },
      { label: "3-6 aylık gider", puan: 5 },
      { label: "6 aydan fazla", puan: 7 },
    ],
  },
  {
    id: 7,
    soru: "Piyasa haberleri sizi nasıl etkiler?",
    secenekler: [
      { label: "Çok kaygılanırım, uyuyamam", puan: 1 },
      { label: "Endişelenirim ama beklerim", puan: 3 },
      { label: "İzlerim, büyük tepki vermem", puan: 5 },
      { label: "Fırsatları aramaya başlarım", puan: 7 },
    ],
  },
  {
    id: 8,
    soru: "Yatırımda önceliğiniz nedir?",
    secenekler: [
      { label: "Sermayemi korumak, az da olsa kazanmak", puan: 1 },
      { label: "Enflasyonu yenmek ve stabil büyümek", puan: 3 },
      { label: "Piyasa ortalamasının üzerinde getiri", puan: 5 },
      { label: "Maksimum getiri, risk ikinci planda", puan: 7 },
    ],
  },
]

type Profil = "muhafazakar" | "dengeli" | "agresif"

function profilBelirle(toplamPuan: number): Profil {
  const ort = toplamPuan / SORULAR.length
  if (ort <= 2.5) return "muhafazakar"
  if (ort <= 4.5) return "dengeli"
  return "agresif"
}

const PROFIL_BILGI: Record<Profil, { label: string; aciklama: string; renk: string; bg: string; border: string }> = {
  muhafazakar: {
    label: "Muhafazakâr Yatırımcı",
    aciklama: "Sermaye koruması önceliğiniz. Para piyasası fonları, borçlanma araçları ve düşük volatiliteli fonlar size uygun. Getiri beklentinizi enflasyon üzerinde tutmaya çalışın.",
    renk: "text-blue-400",
    bg: "bg-blue-900/20",
    border: "border-blue-700",
  },
  dengeli: {
    label: "Dengeli Yatırımcı",
    aciklama: "Risk ve getiriyi dengeleyebilirsiniz. Karma fonlar, hisse + borçlanma karışımı portföyler size uygun. Orta vadeli hedefler için iyi bir profil.",
    renk: "text-yellow-400",
    bg: "bg-yellow-900/20",
    border: "border-yellow-700",
  },
  agresif: {
    label: "Agresif Yatırımcı",
    aciklama: "Yüksek risk toleransınız var. Hisse senedi fonları, yüksek volatiliteli varlıklar size uygun. Uzun vadeli düşündüğünüzde piyasa dalgalanmalarını görmezden gelebilirsiniz.",
    renk: "text-red-400",
    bg: "bg-red-900/20",
    border: "border-red-700",
  },
}

export default function RiskTesti() {
  const [mevcutSoru, setMevcutSoru] = useState(0)
  const [cevaplar, setCevaplar] = useState<number[]>([])
  const [secilen, setSecilen] = useState<number | null>(null)
  const [bitti, setBitti] = useState(false)

  const soru = SORULAR[mevcutSoru]
  const toplamPuan = cevaplar.reduce((s, p) => s + p, 0)
  const profil = profilBelirle(toplamPuan)
  const ilerleme = (mevcutSoru / SORULAR.length) * 100

  const sonrakiSoru = () => {
    if (secilen === null) return
    const yeniCevaplar = [...cevaplar, secilen]
    setCevaplar(yeniCevaplar)
    setSecilen(null)
    if (mevcutSoru + 1 >= SORULAR.length) {
      setBitti(true)
    } else {
      setMevcutSoru(mevcutSoru + 1)
    }
  }

  const bastan = () => {
    setMevcutSoru(0)
    setCevaplar([])
    setSecilen(null)
    setBitti(false)
  }

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Brain size={22} className="text-purple-400" /> Risk Toleransı Testi
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">8 soruda yatırım profilinizi keşfedin</p>
          </div>
        </div>

        {!bitti ? (
          <div>
            {/* İlerleme */}
            <div className="mb-6">
              <div className="flex justify-between text-xs text-gray-500 mb-2">
                <span>Soru {mevcutSoru + 1} / {SORULAR.length}</span>
                <span>%{Math.round(ilerleme)} tamamlandı</span>
              </div>
              <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
                <div className="h-full bg-purple-600 rounded-full transition-all duration-300" style={{ width: `${ilerleme}%` }} />
              </div>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <p className="text-white text-lg font-medium mb-6 leading-relaxed">{soru.soru}</p>
              <div className="space-y-3">
                {soru.secenekler.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => setSecilen(s.puan)}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-all ${secilen === s.puan ? "bg-purple-800/50 border-purple-500 text-white" : "border-gray-700 text-gray-300 hover:border-gray-500 hover:text-white"}`}
                  >
                    {secilen === s.puan && <CheckCircle size={14} className="inline mr-2 text-purple-400" />}
                    {s.label}
                  </button>
                ))}
              </div>
              <button
                onClick={sonrakiSoru}
                disabled={secilen === null}
                className="mt-5 w-full flex items-center justify-center gap-2 bg-purple-700 hover:bg-purple-600 disabled:opacity-40 py-3 rounded-xl text-sm font-semibold transition-colors"
              >
                {mevcutSoru + 1 === SORULAR.length ? "Sonucu Gör" : "Sonraki Soru"}
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className={`${PROFIL_BILGI[profil].bg} border ${PROFIL_BILGI[profil].border} rounded-2xl p-6 mb-4`}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-gray-900/50 border border-gray-700 flex items-center justify-center">
                  <Brain size={24} className={PROFIL_BILGI[profil].renk} />
                </div>
                <div>
                  <p className="text-gray-400 text-sm">Yatırım Profiliniz</p>
                  <h2 className={`text-xl font-bold ${PROFIL_BILGI[profil].renk}`}>{PROFIL_BILGI[profil].label}</h2>
                </div>
              </div>
              <p className="text-gray-300 text-sm leading-relaxed mb-4">{PROFIL_BILGI[profil].aciklama}</p>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span>Puan ortalaması: {(toplamPuan / SORULAR.length).toFixed(1)} / 7</span>
              </div>
            </div>

            <div className="grid gap-3">
              <Link
                href={`/tavsiye?profil=${profil}`}
                className="flex items-center justify-between bg-gray-900 border border-gray-700 hover:border-purple-600 rounded-xl px-5 py-4 transition-colors"
              >
                <div>
                  <p className="text-white font-medium">Profilinize Uygun Fonları Görün</p>
                  <p className="text-gray-500 text-sm">{PROFIL_BILGI[profil].label} için en iyi fonlar</p>
                </div>
                <ChevronRight size={18} className="text-gray-500" />
              </Link>
              <Link
                href="/portfoy-olustur"
                className="flex items-center justify-between bg-gray-900 border border-gray-700 hover:border-purple-600 rounded-xl px-5 py-4 transition-colors"
              >
                <div>
                  <p className="text-white font-medium">AI ile Portföy Oluştur</p>
                  <p className="text-gray-500 text-sm">Profilinize özel portföy önerisi alın</p>
                </div>
                <ChevronRight size={18} className="text-gray-500" />
              </Link>
              <button
                onClick={bastan}
                className="text-gray-500 hover:text-gray-300 text-sm py-2 transition-colors"
              >
                Testi Tekrarla
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
