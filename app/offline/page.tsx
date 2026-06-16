"use client"

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex items-center justify-center px-4 py-12">
      <div className="max-w-lg rounded-3xl border border-gray-800 bg-gray-900/95 p-8 text-center shadow-xl shadow-black/20">
        <h1 className="text-2xl font-bold text-white mb-4">Çevrimdışı Mod</h1>
        <p className="text-gray-400 mb-6">
          İnternet bağlantınız yok veya içerik yüklenemiyor. Bağlantıyı kontrol edip tekrar deneyebilirsiniz.
        </p>
        <div className="flex justify-center gap-3">
          <a
            href="/"
            className="inline-flex rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            Ana Sayfaya Dön
          </a>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex rounded-full border border-gray-700 bg-transparent px-4 py-2 text-sm font-semibold text-gray-300 hover:bg-gray-800"
          >
            Yeniden Dene
          </button>
        </div>
      </div>
    </div>
  )
}
