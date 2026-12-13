import { Fragment, ReactNode } from "react"

/**
 * AI yanıtlarındaki hafif markdown'ı işler: başlıklar (`**Başlık**` satırı,
 * `#`/`##`/`###`), madde işaretleri (`-`, `*`, `•`, `1.`) ve satır içi `**kalın**`.
 * Modeller tam markdown üretmediği için harici kütüphane yerine bu alt küme yeterli.
 */

function satirIci(metin: string): ReactNode {
  // **kalın** parçalarını <strong> yap; eşleşmeyen tek ** olduğu gibi kalır.
  const parcalar = metin.split(/(\*\*[^*]+\*\*)/g)
  return parcalar.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
      <strong key={i} className="text-white font-semibold">{p.slice(2, -2)}</strong>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    )
  )
}

export default function AiMetni({ metin, kucuk = false }: { metin: string; kucuk?: boolean }) {
  const boyut = kucuk ? "text-xs" : "text-sm"
  return (
    <div className="space-y-1.5">
      {metin.split("\n").map((ham, i) => {
        const satir = ham.trim()
        if (satir === "") return <div key={i} className="h-1" />

        const baslik = satir.match(/^#{1,3}\s+(.*)$/) || satir.match(/^\*\*([^*]+)\*\*:?$/)
        if (baslik)
          return (
            <h3 key={i} className={`text-white font-bold mt-4 mb-1 first:mt-0 ${boyut}`}>
              {baslik[1].replace(/\*\*/g, "").replace(/:$/, "")}
            </h3>
          )

        const madde = satir.match(/^([-*•]|\d+[.)])\s+(.*)$/)
        if (madde) {
          const isaret = /^\d/.test(madde[1]) ? madde[1].replace(")", ".") : "•"
          return (
            <p key={i} className={`text-gray-300 ${boyut} ml-3 leading-relaxed`}>
              {isaret} {satirIci(madde[2])}
            </p>
          )
        }

        return (
          <p key={i} className={`text-gray-300 ${boyut} leading-relaxed`}>
            {satirIci(satir)}
          </p>
        )
      })}
    </div>
  )
}
