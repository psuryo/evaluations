import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { prisma } from "@/app/src/lib/prisma"
import AppHeader from "@/app/src/components/AppHeader"
import Link from "next/link"
import { getImpersonatedEmail } from "@/app/src/lib/impersonate"
import CollapsibleGradeList, { SubjectGrade } from "./CollapsibleGradeList"
import { isAdminEmail } from "@/app/src/lib/admin"

async function getGradesBySubject(nrp: string | null, isAdmin: boolean): Promise<SubjectGrade[]> {
  // Only the global admin view may list every student. For everyone else a
  // missing NRP must yield nothing — never `{ nrp: undefined }`, which Prisma
  // treats as "no filter" and would return all students' grades.
  if (!isAdmin && !nrp) return []
  const whereClause = isAdmin && !nrp ? {} : { nrp: nrp as string }

  const nilaiRecords = await prisma.nilai.findMany({
    where: whereClause,
    include: {
      kuliah: { select: { matkul: true, tahun: true, kunci_jawaban: true, is_published: true } },
      usernilai: { select: { nama: true, nrp: true } },
    },
    // Order courses by idkuliah desc (most recent first)
    // and order criteria by idnilai asc (exact creation order)
    orderBy: [{ idkuliah: "desc" }, { nrp: "asc" }, { idnilai: "asc" }],
  })

  // Group by idkuliah
  const subjectMap = new Map<
    number,
    {
      idkuliah: number
      matkul: string
      tahun: string
      kunci_jawaban: string | null
      is_published: boolean
      students: Map<
        string,
        {
          nrp: string
          nama: string
          criteria: {
            idnilai?: number
            judulkriteria: string
            kriteria: string
            bobot: number | null
            grade: number | null
          }[]
        }
      >
    }
  >()

  for (const n of nilaiRecords) {
    if (!n.idkuliah) continue

    const isPublished = n.kuliah?.is_published ?? false

    if (!subjectMap.has(n.idkuliah)) {
      subjectMap.set(n.idkuliah, {
        idkuliah: n.idkuliah,
        matkul: n.kuliah?.matkul ?? "Untitled",
        tahun: n.kuliah?.tahun ?? "—",
        // Never send the answer key to the browser before the course is
        // published: hiding it in the UI is not enough, the RSC payload is visible.
        kunci_jawaban: isAdmin || isPublished ? n.kuliah?.kunci_jawaban ?? null : null,
        is_published: isPublished,
        students: new Map(),
      })
    }

    const subject = subjectMap.get(n.idkuliah)!
    const nrpKey = n.nrp ?? "unknown"

    if (!subject.students.has(nrpKey)) {
      subject.students.set(nrpKey, {
        nrp: nrpKey,
        nama: n.usernilai?.nama ?? nrpKey,
        criteria: [],
      })
    }

    // Only reveal grade numbers if viewer is admin or course has been published by lecturer
    const shouldRevealGrade = isAdmin || isPublished

    subject.students.get(nrpKey)!.criteria.push({
      idnilai: n.idnilai,
      judulkriteria: n.judulkriteria ?? "—",
      kriteria: n.kriteria ?? "—",
      bobot: n.bobot,
      grade: shouldRevealGrade && n.grade !== null ? Number(n.grade) : null,
    })
  }

  return Array.from(subjectMap.values())
    .sort((a, b) => b.idkuliah - a.idkuliah)
    .map((s) => ({
      ...s,
      students: Array.from(s.students.values()).map((st) => {
        // Ensure criteria are strictly sorted by creation order (idnilai asc) with natural sort fallback
        const sortedCriteria = [...st.criteria].sort((a, b) => {
          if (a.idnilai !== undefined && b.idnilai !== undefined && a.idnilai !== b.idnilai) {
            return a.idnilai - b.idnilai
          }
          return a.judulkriteria.localeCompare(b.judulkriteria, undefined, { numeric: true, sensitivity: "base" })
        })
        const gradesWithValue = sortedCriteria.filter((c) => c.grade !== null)
        const finalGrade =
          (isAdmin || s.is_published) && gradesWithValue.length > 0
            ? gradesWithValue.reduce((acc, c) => acc + c.grade!, 0)
            : null

        return { ...st, criteria: sortedCriteria, finalGrade }
      }),
    }))
}

export default async function GradePage({
  searchParams,
}: {
  searchParams: Promise<{ viewAs?: string }>
}) {
  const session = await getServerSession()
  if (!session?.user?.email) redirect("/login")

  const isAdmin = isAdminEmail(session.user.email)
  const { viewAs } = await searchParams
  
  // Check for impersonation cookie
  const impersonatedEmail = await getImpersonatedEmail(session.user?.email)
  const isImpersonating = !!impersonatedEmail

  // Admin can pass ?viewAs=NRP to see a specific student's view
  const legacyViewingAs = isAdmin && viewAs ? viewAs : null

  let nrp: string | null = null
  let viewingStudentEmail: string | null = null
  let ownName: string | null = null
  
  if (impersonatedEmail) {
    // Using impersonation cookie
    const student = await prisma.userNilai.findUnique({
      where: { email: impersonatedEmail },
      select: { nrp: true },
    })
    nrp = student?.nrp ?? null
    viewingStudentEmail = impersonatedEmail
  } else if (legacyViewingAs) {
    nrp = legacyViewingAs
  } else if (!isAdmin) {
    const student = await prisma.userNilai.findUnique({
      where: { email: session.user.email },
      select: { nrp: true, nama: true },
    })
    if (!student) redirect("/dashboard?notice=not-registered")
    nrp = student.nrp
    ownName = student.nama

    // Block access until all evaluations are submitted
    // Courses without a group_id are auto-submitted — only those with group_id require evaluation
    const groupEntries = await prisma.group.findMany({
      where: { nrp },
      select: { idkuliah: true, group_id: true },
    })

    const requiresEvalIds = groupEntries
      .filter((g) => g.group_id)
      .map((g) => g.idkuliah)
      .filter(Boolean) as number[]

    const submittedCount = await prisma.submission.count({
      where: { nrp, idkuliah: { in: requiresEvalIds } },
    })

    if (submittedCount < requiresEvalIds.length) redirect("/dashboard?notice=grades-locked")
  }

  // Fetch viewing student info
  let viewingStudent: { nrp: string; nama: string | null } | null = null
  if (isImpersonating && nrp) {
    viewingStudent = await prisma.userNilai.findUnique({
      where: { nrp },
      select: { nrp: true, nama: true },
    })
  } else if (legacyViewingAs) {
    viewingStudent = await prisma.userNilai.findUnique({
      where: { nrp: legacyViewingAs },
      select: { nrp: true, nama: true },
    })
  }

  // Define viewingAs for JSX: either the impersonated/legacy viewed NRP or null
  const viewingAs = isImpersonating || legacyViewingAs ? viewingStudent?.nrp ?? legacyViewingAs : null
  const isGlobalAdminView = isAdmin && !legacyViewingAs && !isImpersonating

  const subjects = await getGradesBySubject(nrp, isGlobalAdminView)
  const isViewing = isImpersonating || !!viewingAs

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Spectral:wght@400;500;600&family=Sora:wght@300;400;500;600&display=swap');

        .gr {
          min-height: 100dvh;
          background: #F2F1F0;
          color: #2B2522;
          font-family: 'Sora', system-ui, sans-serif;
        }
        .gr *, .gr *::before, .gr *::after { box-sizing: border-box; margin: 0; padding: 0; }
        .gr-body { max-width: 1120px; padding: 40px 40px 80px; }
        .gr-back {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 14px;
          font-weight: 500;
          color: #645A55;
          text-decoration: none;
          margin-bottom: 20px;
        }
        .gr-back:hover { color: #2B2522; }
        .gr-back:focus-visible { outline: 3px solid #0A6FB0; outline-offset: 2px; border-radius: 4px; }
        .gr-title {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: clamp(32px, 4vw, 40px);
          line-height: 1.1;
          letter-spacing: -0.01em;
        }
        .gr-lede {
          font-size: 15px;
          line-height: 1.6;
          color: #645A55;
          margin: 10px 0 32px;
          max-width: 40em;
        }
        @media (max-width: 640px) {
          .gr-body { padding: 28px 16px 56px; }
        }
      `}</style>

      <div className="gr">
        <AppHeader
          email={session.user.email}
          name={ownName}
          isAdmin={isAdmin}
          viewing={
            isViewing
              ? {
                  name: viewingStudent?.nama ?? viewingAs ?? "mahasiswa",
                  nrp: viewingStudent?.nrp,
                  impersonating: isImpersonating,
                }
              : null
          }
        />

        <main className="gr-body">
          <Link href={viewingAs ? `/dashboard?viewAs=${viewingAs}` : "/dashboard"} className="gr-back">
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M10 3.5 5.5 8l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Dashboard
          </Link>
          <h1 className="gr-title">{isGlobalAdminView ? "Nilai semua mahasiswa" : "Nilai per soal"}</h1>
          <p className="gr-lede">
            {isGlobalAdminView
              ? "Rincian nilai setiap mahasiswa per mata kuliah. Mata kuliah berstatus draf belum terlihat oleh mahasiswa."
              : "Buka mata kuliah untuk melihat poin yang Anda dapat di setiap soal dan kriteria penilaiannya."}
          </p>

          <CollapsibleGradeList subjects={subjects} isAdminView={isGlobalAdminView} />
        </main>
      </div>
    </>
  )
}
