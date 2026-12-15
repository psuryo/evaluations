import type { HamiExpression } from "@/app/src/components/Hami"

export type GradeTier = "excellent" | "good" | "fair" | "low" | "veryLow"

export const hamiComments: Record<GradeTier, string[]> = {
  excellent: [
    "Wihhh! Otakmu lagi mode turbo! 🚀",
    "Beuh! Hami sampai minder! 🤣",
    "Nilai sekeren ini bikin Hami salto!",
    "Auto jadi hamster teladan! 🏆",
  ],
  good: [
    "Mantul! Tinggal poles dikit, jadi juara! 😎",
    "Cakep! Hami kasih jempol dua!",
    "Dikit lagi, kita pecahkan rekor!",
  ],
  fair: [
    "Roda hamster masih muter pelan nih! 🐹",
    "Ayo tambah sedikit gas!",
    "Lumayan! Tapi jangan cepat puas!",
  ],
  low: [
    "Kayaknya perlu ngemil ilmu lagi! 📚",
    "Ayo belajar lagi, jangan cuma ngemil!",
    "Hami yakin kamu bisa lebih baik!",
  ],
  veryLow: [
    "Hami sampai kehilangan biji bunga matahari! 😭",
    "Waduh, kita perlu latihan ekstra nih!",
    "Belum tamat kok! Ayo coba lagi!",
  ],
}

/** Hami's face for each tier. */
export const tierExpression: Record<GradeTier, HamiExpression> = {
  excellent: "proud",
  good: "thumbsup",
  fair: "grading",
  low: "thinking",
  veryLow: "sad",
}

/**
 * Score (0–100) to tier. Lower bounds are inclusive:
 * excellent ≥ 80, good 70–79.99, fair 60–69.99, low 40–59.99, veryLow < 40.
 */
export function gradeTier(score: number): GradeTier {
  if (score >= 80) return "excellent"
  if (score >= 70) return "good"
  if (score >= 60) return "fair"
  if (score >= 40) return "low"
  return "veryLow"
}
