// Reel (enflasyona göre düzeltilmiş) getiri — saf, client-güvenli yardımcılar.
//
// Sunucu tarafı TÜFE çekimi (TEFAS + dosya önbelleği, node:fs) için bkz.
// lib/enflasyon-server.ts. Bu dosya bilerek node bağımlılığı içermez ki
// "use client" sayfalar reelGetiri'yi sorunsuz import edebilsin.

export type Donem = "1A" | "3A" | "6A" | "1Y"

export type EnflasyonDonem = Record<Donem, number | null>

/** Dönem etiketini, fonKiyasGetir'in beklediği gün penceresine eşler. */
export const DONEM_GUN: Record<Donem, number> = { "1A": 30, "3A": 90, "6A": 180, "1Y": 365 }

/**
 * Nominal getiriyi enflasyona göre düzelterek reel getiriyi (%) döndürür.
 * Fisher: (1 + nominal) / (1 + enflasyon) - 1. Eksik veri varsa null.
 */
export function reelGetiri(
  nominal: number | null | undefined,
  enflasyon: number | null | undefined
): number | null {
  if (nominal == null || enflasyon == null) return null
  return ((1 + nominal / 100) / (1 + enflasyon / 100) - 1) * 100
}
