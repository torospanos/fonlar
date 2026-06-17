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
export const AI_MODEL = "z-ai/glm-5.1"

/**
 * GLM-5.1 bir reasoning modeli. Buradaki `max_tokens` bütçeleri küçük (300–1800);
 * düşünme açık kalırsa reasoning token'ları bütçeyi tüketir ve `content` boş
 * döner. Bu yüzden düşünmeyi kapatıyoruz. (NVIDIA'ya özel gövde alanı; OpenAI
 * SDK bilinmeyen gövde alanlarını olduğu gibi iletir.)
 */
export const AI_THINKING = { chat_template_kwargs: { enable_thinking: false } } as const
