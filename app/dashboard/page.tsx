import { isAdminEmail } from "@/app/src/lib/admin"
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { prisma } from "@/app/src/lib/prisma"
import Link from "next/link"
import AppHeader from "@/app/src/components/AppHeader"
import HamsterGreeter from "@/app/src/components/HamsterGreeter"
import { getImpersonatedEmail } from "@/app/src/lib/impersonate"

async function getDashboardStats(nrp: string) {
  // Only courses where the student has an actual group_id require evaluation
  const studentGroups = await prisma.group.findMany({
    where: { nrp },
    select: { idkuliah: true, group_id: true },
  })

  const allCourseIds = studentGroups
    .map((g) => g.idkuliah)
    .filter(Boolean) as number[]

  // Courses without a group_id are auto-submitted — only those with group_id need evaluation
  const requiresEvalIds = studentGroups
    .filter((g) => g.group_id)
    .map((g) => g.idkuliah)
    .filter(Boolean) as number[]

  const totalAssignedCourses = requiresEvalIds.length

  const [submissions, coursesWithGrades] = await Promise.all([
    prisma.submission.findMany({
      where: { nrp, idkuliah: { in: requiresEvalIds } },
      select: { idkuliah: true, nrp: true },
    }),
    prisma.kuliah.count({
      where: { nilai: { some: {} }, is_published: true },
    }),
  ])

  // Check which submissions are actually COMPLETE by verifying they evaluated all group members
  let completedCount = 0
  const completedIds = new Set<number>()
  for (const submission of submissions) {
    const group = await prisma.group.findFirst({
      where: {
        nrp: submission.nrp,
        idkuliah: submission.idkuliah,
      },
      select: { group_id: true },
    })

    if (!group?.group_id) continue

    // Get all group members
    const groupMembers = await prisma.group.findMany({
      where: {
        group_id: group.group_id,
        idkuliah: submission.idkuliah,
      },
      select: { nrp: true },
    })

    // Get all evaluations they made and count unique evaluees
    const evaluations = await prisma.evaluations.findMany({
      where: {
        evaluator_nrp: submission.nrp,
        idkuliah: submission.idkuliah,
      },
      select: { evaluated_nrp: true },
    })

    // Count evaluations per person (must be at least 3 per kriteria)
    const evaluationCounts: Record<string, number> = {}
    for (const evaluation of evaluations) {
      if (evaluation.evaluated_nrp) {
        evaluationCounts[evaluation.evaluated_nrp] = (evaluationCounts[evaluation.evaluated_nrp] || 0) + 1
      }
    }

    // Check if all group members were evaluated at least 3 times
    const allGroupMembersEvaluated = groupMembers.every(member => {
      if (!member.nrp || member.nrp === submission.nrp) return true // Skip self or null nrp
      return (evaluationCounts[member.nrp] || 0) >= 3 // Must have at least 3 evaluations
    })

    // If all group members evaluated 3 times, mark as complete
    if (allGroupMembersEvaluated) {
      completedCount++
      if (submission.idkuliah) completedIds.add(submission.idkuliah)
    }
  }

  const pendingEvaluations = Math.max(0, totalAssignedCourses - completedCount)

  // Names of the courses still waiting for an evaluation, so the UI can say
  // exactly what blocks access to grades instead of a silent redirect.
  const pendingIds = requiresEvalIds.filter((id) => !completedIds.has(id))
  const pendingCourses =
    pendingIds.length > 0
      ? await prisma.kuliah.findMany({
          where: { idkuliah: { in: pendingIds } },
          select: { idkuliah: true, matkul: true },
          orderBy: { idkuliah: "desc" },
        })
      : []

  return {
    completedSubmissions: completedCount,
    pendingEvaluations,
    coursesWithGrades,
    totalAssignedCourses,
    allCourseIds,
    pendingCourses,
  }
}

async function getStudentGrades(nrp: string) {
  try {
    const grades = await prisma.studentFinalGrade.findMany({
      where: { nrp },
    })

    if (!grades || grades.length === 0) {
      return []
    }

    const gradesWithCourseInfo = await Promise.all(
      grades.map(async (grade) => {
        const [course, weights] = await Promise.all([
          prisma.kuliah.findUnique({
            where: { idkuliah: grade.idkuliah ?? 0 },
            select: { matkul: true, is_published: true },
          }),
          prisma.courseGradeWeights.findUnique({
            where: { idkuliah: grade.idkuliah ?? 0 },
          }),
        ])

        if (!course?.is_published) {
          return null
        }

        const midAssignmentGradeNum = grade.mid_assignment_grade ? parseFloat(grade.mid_assignment_grade.toString()) : 0
        const midExamGradeNum = grade.mid_exam_grade ? parseFloat(grade.mid_exam_grade.toString()) : 0
        const finalAssignmentGradeNum = grade.final_assignment_grade ? parseFloat(grade.final_assignment_grade.toString()) : 0
        const finalExamGradeNum = grade.final_exam_grade ? parseFloat(grade.final_exam_grade.toString()) : 0

        const midAssignmentWeight = (weights?.mid_assignment_weight ?? 15) / 100
        const midExamWeight = (weights?.mid_exam_weight ?? 25) / 100
        const finalAssignmentWeight = (weights?.final_assignment_weight ?? 20) / 100
        const finalExamWeight = (weights?.final_exam_weight ?? 40) / 100

        const sts = midAssignmentGradeNum * midAssignmentWeight + midExamGradeNum * midExamWeight
        const sas = finalAssignmentGradeNum * finalAssignmentWeight + finalExamGradeNum * finalExamWeight
        const finalGrade = 0.5 * sts + 0.5 * sas

        return {
          idkuliah: grade.idkuliah,
          courseName: course?.matkul ?? "Unknown",
          midAssignmentGrade: grade.mid_assignment_grade ? parseFloat(grade.mid_assignment_grade.toString()) : 0,
          midExamGrade: grade.mid_exam_grade ? parseFloat(grade.mid_exam_grade.toString()) : 0,
          finalAssignmentGrade: grade.final_assignment_grade ? parseFloat(grade.final_assignment_grade.toString()) : 0,
          finalExamGrade: grade.final_exam_grade ? parseFloat(grade.final_exam_grade.toString()) : 0,
          sts: parseFloat(sts.toFixed(2)),
          sas: parseFloat(sas.toFixed(2)),
          finalGrade: parseFloat(finalGrade.toFixed(2)),
        }
      })
    )

    return gradesWithCourseInfo.filter((g): g is NonNullable<typeof g> => g !== null)
  } catch (error) {
    console.error("Error fetching student grades:", error)
    return []
  }
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ viewAs?: string; notice?: string }>
}) {
  const session = await getServerSession()

  if (!session) {
    redirect("/login")
  }

  const userEmail = session.user?.email ?? ""
  const isAdmin = isAdminEmail(userEmail)
  const { viewAs, notice } = await searchParams
  
  // Check for impersonation cookie first, then fall back to viewAs parameter
  const impersonatedEmail = await getImpersonatedEmail(session.user?.email)
  const isImpersonating = !!impersonatedEmail
  const legacyViewingAs = isAdmin && viewAs ? viewAs : null
  
  let nrp: string | null = null
  let viewingStudent: { nrp: string; nama: string | null } | null = null
  let ownName: string | null = null

  if (impersonatedEmail) {
    // Using impersonation cookie
    viewingStudent = await prisma.userNilai.findUnique({
      where: { email: impersonatedEmail },
      select: { nrp: true, nama: true },
    })
    nrp = viewingStudent?.nrp ?? null
  } else if (legacyViewingAs) {
    // Using viewAs parameter (legacy)
    viewingStudent = await prisma.userNilai.findUnique({
      where: { nrp: legacyViewingAs },
      select: { nrp: true, nama: true },
    })
    nrp = legacyViewingAs
  } else {
    // Normal user view
    const student = await prisma.userNilai.findUnique({
      where: { email: userEmail },
      select: { nrp: true, nama: true },
    })
    nrp = student?.nrp ?? null
    ownName = student?.nama ?? null
  }

  // Define viewingAs for JSX: either the impersonated/legacy viewed NRP or null
  const viewingAs = isImpersonating || legacyViewingAs ? viewingStudent?.nrp ?? legacyViewingAs : null

  const stats = await getDashboardStats(nrp ?? "")
  const studentGrades = await getStudentGrades(nrp ?? "")

  const isViewing = isImpersonating || !!viewingAs
  const withViewAs = (href: string) => (viewingAs ? `${href}${href.includes("?") ? "&" : "?"}viewAs=${viewingAs}` : href)
  const notRegistered = notice === "not-registered" || (!nrp && !isAdmin && !viewingAs)
  const adminWithoutRecord = !nrp && isAdmin && !isViewing
  const displayName = isViewing ? viewingStudent?.nama : ownName
  const { totalAssignedCourses: total, completedSubmissions: done, pendingEvaluations: pending } = stats

  let headline: string
  if (pending > 0) {
    headline =
      pending === 1
        ? "Tinggal satu evaluasi kelompok lagi sebelum nilai Anda bisa dilihat."
        : `Tinggal ${pending} evaluasi kelompok lagi sebelum nilai Anda bisa dilihat.`
  } else if (total > 0) {
    headline = "Semua evaluasi kelompok sudah selesai. Nilai Anda bisa dilihat."
  } else {
    headline = "Tidak ada evaluasi kelompok yang perlu diisi. Nilai Anda bisa dilihat."
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Spectral:wght@400;500;600&family=Sora:wght@300;400;500;600&display=swap');

        .db {
          --red: #7A2340;
          --red-deep: #611B33;
          --blue: #0A6FB0;
          --blue-tint: #EAF2F9;
          --ink: #2B2522;
          --ink-soft: #645A55;
          --paper: #FFFFFF;
          --ground: #F2F1F0;
          --line: #E2DEDC;
          --line-strong: #CFC8C3;

          min-height: 100dvh;
          background: var(--ground);
          color: var(--ink);
          font-family: 'Sora', system-ui, sans-serif;
        }
        .db *, .db *::before, .db *::after { box-sizing: border-box; margin: 0; padding: 0; }
        .db a { color: inherit; }
        .db :focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; border-radius: 4px; }

        /* ── Body ── */
        .db-body {
          max-width: 1120px;
          padding: 56px 40px 80px;
        }

        /* Status: the one loud thing on the page */
        .db-status { max-width: 720px; margin-bottom: 64px; }
        .db-hello { font-size: 15px; color: var(--ink-soft); margin-bottom: 12px; }
        .db-locked {
          font-size: 14px;
          font-weight: 500;
          color: var(--red-deep);
          padding-left: 12px;
          border-left: 3px solid var(--red);
          margin-bottom: 18px;
        }
        .db-headline {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: clamp(30px, 4.4vw, 44px);
          line-height: 1.12;
          letter-spacing: -0.01em;
          text-wrap: balance;
        }
        .db-lede {
          font-size: 15px;
          line-height: 1.65;
          color: var(--ink-soft);
          margin-top: 16px;
          max-width: 34em;
        }
        .db-lede strong { color: var(--ink); font-weight: 600; word-break: break-all; }

        .db-meter { margin-top: 28px; }
        .db-meter-track { display: flex; gap: 4px; max-width: 420px; }
        .db-meter-seg { flex: 1; height: 8px; border-radius: 2px; background: var(--line-strong); }
        .db-meter-seg.done { background: var(--red); }
        .db-meter-text { font-size: 13px; color: var(--ink-soft); margin-top: 10px; font-variant-numeric: tabular-nums; }

        .db-todo { list-style: none; margin-top: 28px; border-top: 1px solid var(--line-strong); }
        .db-todo li { border-bottom: 1px solid var(--line-strong); }
        .db-todo a {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 16px 4px;
          text-decoration: none;
        }
        .db-todo-name { font-size: 16px; font-weight: 500; }
        .db-todo-act {
          font-size: 14px;
          font-weight: 500;
          color: var(--red);
          white-space: nowrap;
          text-decoration: underline;
          text-underline-offset: 4px;
          text-decoration-color: rgba(122, 35, 64, .35);
        }
        .db-todo a:hover .db-todo-act { text-decoration-color: var(--red); }
        .db-todo a:hover { background: rgba(255,255,255,.6); }

        .db-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
        .db-btn {
          display: inline-block;
          font-size: 15px;
          font-weight: 500;
          text-decoration: none;
          padding: 12px 20px;
          border-radius: 6px;
          border: 1px solid transparent;
        }
        .db .db-btn.primary { background: var(--red); color: #fff; }
        .db .db-btn.primary:hover { background: var(--red-deep); }
        .db .db-btn.secondary { background: var(--paper); color: var(--ink); border-color: var(--line-strong); }
        .db .db-btn.secondary:hover { border-color: var(--ink-soft); }

        /* ── Grade sheet ── */
        .db-sheet {
          background: var(--paper);
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 28px 28px 8px;
        }
        .db-sheet-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 20px;
        }
        .db-h2 {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 26px;
          line-height: 1.2;
        }
        .db-scroll { overflow-x: auto; margin: 0 -28px; padding: 0 28px; }
        .db-table {
          width: 100%;
          min-width: 680px;
          border-collapse: collapse;
          font-size: 14px;
        }
        .db-table th {
          font-weight: 500;
          color: var(--ink-soft);
          text-align: right;
          padding: 6px 10px;
          white-space: nowrap;
        }
        .db-table thead tr:first-child th { font-size: 13px; color: var(--ink); padding-bottom: 2px; }
        .db-table thead tr:first-child th.grp { text-align: center; border-bottom: 2px solid var(--line-strong); }
        .db-table thead tr:last-child th { font-size: 13px; padding-top: 8px; padding-bottom: 10px; border-bottom: 1px solid var(--line-strong); }
        .db-table th.course, .db-table td.course { text-align: left; padding-left: 0; }
        .db-table th.sum, .db-table td.sum { color: var(--ink); font-weight: 600; }
        .db-table th.gap, .db-table td.gap { width: 14px; padding: 0; }
        .db-table th.final { color: var(--ink); }
        .db-table td {
          padding: 14px 10px;
          text-align: right;
          border-bottom: 1px solid var(--line);
          font-variant-numeric: tabular-nums;
        }
        .db-table tbody tr:last-child td { border-bottom: none; }
        .db-table td.course { font-weight: 500; min-width: 180px; }
        .db-table td.final {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 19px;
          font-variant-numeric: lining-nums tabular-nums;
          padding-right: 0;
        }
        .db-table th.final { padding-right: 0; }
        .db-table th.course, .db-table td.course {
          position: sticky;
          left: 0;
          background: var(--paper);
        }

        @media (max-width: 640px) {
          .db-body { padding: 36px 16px 56px; }
          .db-status { margin-bottom: 44px; }
          .db-sheet { padding: 22px 16px 4px; border-radius: 6px; }
          .db-scroll { margin: 0 -16px; padding: 0 16px; }
        }
      `}</style>

      <div className="db">
        <AppHeader
          email={userEmail}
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

        <main className="db-body">
          {notRegistered ? (
            <section className="db-status" role="alert">
              <HamsterGreeter notRegistered />
              <h1 className="db-headline">Email ini belum terdaftar sebagai mahasiswa.</h1>
              <p className="db-lede">
                <strong>{userEmail}</strong> tidak ada di daftar peserta mata kuliah. Minta dosen pengampu
                mendaftarkan email ini, lalu masuk lagi.
              </p>
            </section>
          ) : adminWithoutRecord ? (
            <section className="db-status">
              <h1 className="db-headline">Akun ini tidak punya data mahasiswa.</h1>
              <p className="db-lede">Kelola mata kuliah, kelompok, dan nilai dari panel dosen dan admin.</p>
              <div className="db-actions">
                <Link href="/admin/kuliah" className="db-btn primary">
                  Buka panel dosen dan admin
                </Link>
              </div>
            </section>
          ) : (
            <section className="db-status" aria-labelledby="db-headline">
              {displayName && <p className="db-hello">Halo, {displayName}</p>}
              <HamsterGreeter
                name={displayName}
                grades={studentGrades.map((g) => ({ course: g.courseName, score: g.finalGrade }))}
              />
              {notice === "grades-locked" && pending > 0 && (
                <p className="db-locked" role="alert">
                  Halaman nilai masih terkunci.
                </p>
              )}
              <h1 id="db-headline" className="db-headline">
                {headline}
              </h1>

              {total > 0 && (
                <div className="db-meter">
                  <div
                    className="db-meter-track"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={total}
                    aria-valuenow={done}
                    aria-label="Evaluasi kelompok selesai"
                  >
                    {Array.from({ length: total }, (_, i) => (
                      <span key={i} className={`db-meter-seg${i < done ? " done" : ""}`} />
                    ))}
                  </div>
                  <p className="db-meter-text">
                    {done} dari {total} evaluasi kelompok selesai
                  </p>
                </div>
              )}

              {pending > 0 ? (
                <>
                  <ul className="db-todo">
                    {stats.pendingCourses.map((c) => (
                      <li key={c.idkuliah}>
                        <Link href={withViewAs(`/evaluate/${c.idkuliah}`)}>
                          <span className="db-todo-name">{c.matkul ?? "Mata kuliah"}</span>
                          <span className="db-todo-act">Isi evaluasi</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="db-actions">
                    <Link href={withViewAs("/final-grades")} className="db-btn secondary">
                      Lihat nilai akhir
                    </Link>
                  </div>
                </>
              ) : (
                <div className="db-actions">
                  <Link href={withViewAs("/grade")} className="db-btn primary">
                    Lihat nilai per soal
                  </Link>
                  <Link href={withViewAs("/final-grades")} className="db-btn secondary">
                    Lihat nilai akhir
                  </Link>
                </div>
              )}
            </section>
          )}

          {studentGrades.length > 0 && (
            <section className="db-sheet" aria-labelledby="db-grades">
              <div className="db-sheet-head">
                <h2 id="db-grades" className="db-h2">
                  Nilai per mata kuliah
                </h2>
              </div>
              <div className="db-scroll">
                <table className="db-table">
                  <thead>
                    <tr>
                      <th className="course" rowSpan={2} style={{ verticalAlign: "bottom", paddingBottom: 10, borderBottom: "1px solid var(--line-strong)" }}>
                        Mata kuliah
                      </th>
                      <th className="grp" colSpan={3} scope="colgroup">
                        Tengah semester
                      </th>
                      <th className="gap" />
                      <th className="grp" colSpan={3} scope="colgroup">
                        Akhir semester
                      </th>
                      <th
                        className="final"
                        rowSpan={2}
                        style={{ verticalAlign: "bottom", paddingBottom: 10, borderBottom: "1px solid var(--line-strong)" }}
                      >
                        Nilai akhir
                      </th>
                    </tr>
                    <tr>
                      <th scope="col">Tugas</th>
                      <th scope="col">Ujian</th>
                      <th scope="col" className="sum">STS</th>
                      <th className="gap" />
                      <th scope="col">Tugas</th>
                      <th scope="col">Ujian</th>
                      <th scope="col" className="sum">SAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentGrades.map((grade) => (
                      <tr key={grade.idkuliah}>
                        <td className="course">{grade.courseName}</td>
                        <td>{grade.midAssignmentGrade.toFixed(2)}</td>
                        <td>{grade.midExamGrade.toFixed(2)}</td>
                        <td className="sum">{grade.sts.toFixed(2)}</td>
                        <td className="gap" />
                        <td>{grade.finalAssignmentGrade.toFixed(2)}</td>
                        <td>{grade.finalExamGrade.toFixed(2)}</td>
                        <td className="sum">{grade.sas.toFixed(2)}</td>
                        <td className="final">{grade.finalGrade.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </>
  )
}
