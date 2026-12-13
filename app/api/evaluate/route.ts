import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/src/lib/auth"
import { prisma } from "@/app/src/lib/prisma"

// scores[idkriteria][evaluated_nrp] = points
// each criteria column must sum to 100
type ScoreMap = Record<string, Record<string, unknown>>

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status })
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) return bad("Unauthorized", 401)

  // The evaluator is ALWAYS the logged-in user. Any `evaluatorNrp` sent by the
  // client is ignored, so nobody can submit or overwrite evaluations for others.
  const evaluator = await prisma.userNilai.findFirst({
    where: { email: { equals: session.user.email, mode: "insensitive" } },
    select: { nrp: true },
  })
  if (!evaluator) return bad("Akun Anda tidak terdaftar sebagai mahasiswa", 403)
  const evaluatorNrp = evaluator.nrp

  let body: { scores?: unknown; idkuliah?: unknown }
  try {
    body = await req.json()
  } catch {
    return bad("Body request tidak valid")
  }

  const idkuliah = Number(body.idkuliah)
  if (!Number.isInteger(idkuliah) || idkuliah <= 0) return bad("idkuliah tidak valid")

  const scores = body.scores
  if (!scores || typeof scores !== "object" || Array.isArray(scores)) {
    return bad("Format skor tidak valid")
  }

  // Evaluator must belong to a group in this course
  const membership = await prisma.group.findFirst({
    where: { nrp: evaluatorNrp, idkuliah },
    select: { group_id: true },
  })
  if (!membership?.group_id) return bad("Anda tidak terdaftar dalam kelompok pada mata kuliah ini", 403)

  const groupMembers = await prisma.group.findMany({
    where: { group_id: membership.group_id, idkuliah, NOT: { nrp: evaluatorNrp } },
    select: { nrp: true },
  })
  const peerNrps = new Set(groupMembers.map((m) => m.nrp).filter((n): n is string => !!n))
  if (peerNrps.size === 0) return bad("Tidak ada anggota kelompok untuk dinilai")

  const kriteriaIds = new Set(
    (await prisma.kriteria.findMany({ select: { idkriteria: true } })).map((k) => String(k.idkriteria))
  )

  const scoreMap = scores as ScoreMap
  const submittedKriteria = Object.keys(scoreMap)

  // Every criterion must be present, and nothing else
  if (
    submittedKriteria.length !== kriteriaIds.size ||
    submittedKriteria.some((id) => !kriteriaIds.has(id))
  ) {
    return bad("Semua kriteria harus dinilai")
  }

  const evaluationRows: {
    evaluator_nrp: string
    evaluated_nrp: string
    idkuliah: number
    idkriteria: number
    score: number
  }[] = []

  for (const idkriteria of submittedKriteria) {
    const peerScores = scoreMap[idkriteria]
    if (!peerScores || typeof peerScores !== "object" || Array.isArray(peerScores)) {
      return bad(`Format skor kriteria ${idkriteria} tidak valid`)
    }

    const submitted = peerScores as Record<string, unknown>
    // Only the evaluator's own group peers — no outsiders, no self-evaluation
    if (Object.keys(submitted).some((nrp) => !peerNrps.has(nrp))) {
      return bad(`Kriteria ${idkriteria}: daftar anggota kelompok tidak sesuai`)
    }

    let total = 0
    for (const evaluatedNrp of peerNrps) {
      // A peer left blank in the form counts as 0
      const score = submitted[evaluatedNrp] ?? 0
      if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 100) {
        return bad(`Kriteria ${idkriteria}: skor harus bilangan bulat 0–100`)
      }
      total += score
      evaluationRows.push({
        evaluator_nrp: evaluatorNrp,
        evaluated_nrp: evaluatedNrp,
        idkuliah,
        idkriteria: parseInt(idkriteria, 10),
        score,
      })
    }

    if (total !== 100) {
      return bad(`Kriteria ${idkriteria}: total ${total}, harus tepat 100`)
    }
  }

  // All-or-nothing: never leave a submission with partial evaluations
  await prisma.$transaction([
    prisma.evaluations.deleteMany({ where: { evaluator_nrp: evaluatorNrp, idkuliah } }),
    prisma.evaluations.createMany({ data: evaluationRows }),
    prisma.submission.upsert({
      where: { nrp_idkuliah: { nrp: evaluatorNrp, idkuliah } },
      update: {},
      create: { nrp: evaluatorNrp, idkuliah },
    }),
  ])

  return NextResponse.json({ ok: true })
}
