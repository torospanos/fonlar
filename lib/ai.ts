import OpenAI from "openai"

/**
 * Merkezi AI istemcisi.
 *
 * OpenAI-uyumlu istemci; `GROQ_BASE_URL` ile NVIDIA NIM endpoint'ine
 * (https://integrate.api.nvidia.com/v1) yönlendirilir. Anahtar ve baz URL
 * `.env.local`'den okunur. `GROQ_BASE_URL` boşsa OpenAI varsayılanı kullanılır.
 *
 * Not: Çağıran route'lar zaten `process.env.GROQ_API_KEY` kontrolü yapıyor,
 * bu yüzden istemci yalnızca anahtar mevcutken oluşturulur.
 */
export function getAIClient(): OpenAI {
  return new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: process.env.GROQ_BASE_URL || undefined,
  })
}

/** Aktif model. Sağlayıcı/model değişimi tek yerden yapılır. */
export const AI_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b"

/**
 * Nemotron bir reasoning modeli. Buradaki `max_tokens` bütçeleri küçük (300–1800);
 * düşünme açık kalırsa reasoning token'ları bütçeyi tüketir ve `content` boş
 * döner. Bu yüzden düşünmeyi kapatıyoruz. (NVIDIA'ya özel gövde alanı; OpenAI
 * SDK bilinmeyen gövde alanlarını olduğu gibi iletir.)
 */
export const AI_THINKING = { chat_template_kwargs: { enable_thinking: false } } as const

/**
 * Tek bir kullanıcı istemini AI'ya gönderir, metni döner.
 * Ücretsiz NVIDIA NIM ucu ara sıra throttle/5xx verdiği için geçici hatalarda
 * bir kez yeniden dener. Hatalar `etiket` ile loglanır (route'larda 500 ayıklama).
 */
export async function aiTamamla(
  prompt: string,
  maxTokens: number,
  etiket = "ai"
): Promise<string> {
  const client = getAIClient()
  let sonHata: unknown
  for (let deneme = 1; deneme <= 2; deneme++) {
    try {
      const completion = await client.chat.completions.create({
        model: AI_MODEL,
        ...AI_THINKING,
        messages: [{ role: "user", content: prompt }],
        max_tokens: maxTokens,
      })
      return completion.choices[0]?.message?.content ?? ""
    } catch (e) {
      sonHata = e
      console.error(`[${etiket}] AI çağrısı başarısız (deneme ${deneme}/2):`, e instanceof Error ? e.message : e)
      if (deneme < 2) await new Promise((r) => setTimeout(r, 1000))
    }
  }
  throw sonHata instanceof Error ? sonHata : new Error("AI çağrısı başarısız")
}
