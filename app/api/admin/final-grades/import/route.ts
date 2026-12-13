import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/app/src/lib/prisma"
import { requireAdmin } from "@/app/src/lib/adminAuth"

function parseOptionalGrade(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    throw new Error("Nilai harus berupa angka antara 0 dan 100")
  }
  return Math.round(num * 100) / 100
}

const GRADE_FIELDS = [
  "mid_assignment_grade",
  "mid_exam_grade",
  "final_assignment_grade",
  "final_exam_grade",
  "final_grade",
] as const
type GradeField = (typeof GRADE_FIELDS)[number]
type CleanRow = { nrp: string } & Record<GradeField, number | null>

function pickGrades(row: CleanRow): Record<GradeField, number | null> {
  return {
    mid_assignment_grade: row.mid_assignment_grade,
    mid_exam_grade: row.mid_exam_grade,
    final_assignment_grade: row.final_assignment_grade,
    final_exam_grade: row.final_exam_grade,
    final_grade: row.final_grade,
  }
}

export async function POST(req: NextRequest) {
  const authError = await requireAdmin()
  if (authError) return authError

  try {
    const body = await req.json()
    const idkuliah = Number(body.idkuliah)
    const rows = Array.isArray(body.rows) ? body.rows : []
    const mode: "fill_empty" | "overwrite" = body.mode === "fill_empty" ? "fill_empty" : "overwrite"

    if (!Number.isInteger(idkuliah) || idkuliah <= 0) {
      return NextResponse.json({ error: "Mata kuliah tidak valid" }, { status: 400 })
    }
    if (rows.length === 0) {
      return NextResponse.json({ error: "Tidak ada baris data untuk diimpor" }, { status: 400 })
    }

    const course = await prisma.kuliah.findUnique({
      where: { idkuliah },
      select: { idkuliah: true },
    })
    if (!course) {
      return NextResponse.json({ error: "Mata kuliah tidak ditemukan" }, { status: 404 })
    }

    const nrps = Array.from(
      new Set(
        rows
          .map((r: { nrp?: unknown }) => (typeof r.nrp === "string" ? r.nrp.trim() : ""))
          .filter(Boolean)
      )
    ) as string[]

    const validStudents = await prisma.userNilai.findMany({
      where: { nrp: { in: nrps } },
      select: { nrp: true },
    })
    const validNrpSet = new Set(validStudents.map((s) => s.nrp))

    const missingNrps = nrps.filter((n) => !validNrpSet.has(n))
    if (missingNrps.length > 0) {
      return NextResponse.json(
        {
          error: `NRP berikut tidak ditemukan di database mahasiswa: ${missingNrps.slice(0, 10).join(", ")}${
            missingNrps.length > 10 ? ` (+${missingNrps.length - 10} lainnya)` : ""
          }`,
        },
        { status: 400 }
      )
    }

    const cleanRows = rows.map(
      (r: {
        nrp: string
        mid_assignment_grade?: unknown
        mid_exam_grade?: unknown
        final_assignment_grade?: unknown
        final_exam_grade?: unknown
        final_grade?: unknown
      }) => ({
        nrp: r.nrp.trim(),
        mid_assignment_grade: parseOptionalGrade(r.mid_assignment_grade),
        mid_exam_grade: parseOptionalGrade(r.mid_exam_grade),
        final_assignment_grade: parseOptionalGrade(r.final_assignment_grade),
        final_exam_grade: parseOptionalGrade(r.final_exam_grade),
        final_grade: parseOptionalGrade(r.final_grade),
      })
    )

    if (mode === "fill_empty") {
      const existing = await prisma.studentFinalGrade.findMany({
        where: { idkuliah, nrp: { in: cleanRows.map((r: CleanRow) => r.nrp) } },
      })
      const existingByNrp = new Map(existing.map((e) => [e.nrp ?? "", e]))

      let created = 0
      let updated = 0
      let filledFields = 0
      let skipped = 0
      const ops = []

      // Gabungkan NRP duplikat di file: nilai pertama yang terisi dipakai
      const merged = new Map<string, CleanRow>()
      for (const row of cleanRows as CleanRow[]) {
        const prev = merged.get(row.nrp)
        if (!prev) {
          merged.set(row.nrp, { ...row })
          continue
        }
        for (const field of GRADE_FIELDS) {
          if (prev[field] === null) prev[field] = row[field]
        }
      }

      for (const row of merged.values()) {
        const current = existingByNrp.get(row.nrp)
        if (!current) {
          ops.push(
            prisma.studentFinalGrade.create({
              data: { nrp: row.nrp, idkuliah, ...pickGrades(row) },
            })
          )
          created++
          continue
        }

        const data: Partial<Record<GradeField, number>> = {}
        for (const field of GRADE_FIELDS) {
          if (current[field] === null && row[field] !== null) {
            data[field] = row[field] as number
          }
        }
        const count = Object.keys(data).length
        if (count === 0) {
          skipped++
          continue
        }
        ops.push(prisma.studentFinalGrade.update({ where: { id: current.id }, data }))
        updated++
        filledFields += count
      }

      if (ops.length > 0) await prisma.$transaction(ops)

      return NextResponse.json({
        message: `${created} mahasiswa baru ditambahkan, ${filledFields} nilai kosong diisi pada ${updated} mahasiswa, ${skipped} baris tanpa perubahan`,
        created,
        updated,
        filledFields,
        skipped,
      })
    }

    await prisma.$transaction(
      (cleanRows as CleanRow[]).map((row) =>
        prisma.studentFinalGrade.upsert({
          where: { nrp_idkuliah: { nrp: row.nrp, idkuliah } },
          create: { nrp: row.nrp, idkuliah, ...pickGrades(row) },
          update: pickGrades(row),
        })
      )
    )

    return NextResponse.json({
      message: `${cleanRows.length} data final grade berhasil diimpor`,
      count: cleanRows.length,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengimpor final grades"
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
