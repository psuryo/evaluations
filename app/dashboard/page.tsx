import { isAdminEmail } from "@/app/src/lib/admin"
import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { prisma } from "@/app/src/lib/prisma"
import Link from "next/link"
import LogoutButton from "./LogoutButton"
import { getImpersonatedEmail } from "@/app/src/lib/impersonate"
import ImpersonationBackButton from "./ImpersonationBackButton"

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
      select: { nrp: true },
    })
    nrp = student?.nrp ?? null
  }

  // Define viewingAs for JSX: either the impersonated/legacy viewed NRP or null
  const viewingAs = isImpersonating || legacyViewingAs ? viewingStudent?.nrp ?? legacyViewingAs : null

  const stats = await getDashboardStats(nrp ?? "")
  const studentGrades = await getStudentGrades(nrp ?? "")
  const userInitial = userEmail.charAt(0).toUpperCase()

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .db-root {
          min-height: 100dvh;
          background: #f5f4f0;
          font-family: 'Sora', system-ui, sans-serif;
          color: #111;
        }

        .db-topbar {
          background: #fff;
          border-bottom: 0.5px solid rgba(0,0,0,0.08);
          padding: 0 40px;
          height: 56px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          position: sticky;
          top: 0;
          z-index: 10;
        }

        .db-wordmark {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 19px;
          color: #111;
          letter-spacing: -0.3px;
        }

        .db-user {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .db-avatar {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: #141414;
          color: #efefef;
          font-size: 12px;
          font-weight: 500;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .db-email {
          font-size: 13px;
          color: #666666;
        }

        .db-body {
          max-width: 860px;
          margin: 0 auto;
          padding: 48px 40px 80px;
        }

        .db-title {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 30px;
          font-weight: 600;
          color: #111;
          margin-bottom: 4px;
          line-height: 1.2;
        }

        .db-subtitle {
          font-size: 14px;
          color: #6b6b6b;
          font-weight: 300;
          margin-bottom: 24px;
          line-height: 1.4;
        }

        .stat-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
          margin-bottom: 24px;
        }

        .stat-card {
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.07);
          border-radius: 12px;
          padding: 24px 26px 22px;
        }

        .stat-label {
          font-size: 12px;
          font-weight: 500;
          letter-spacing: 0.07em;
          text-transform: uppercase;
          color: #6b6b6b;
          margin-bottom: 14px;
        }

        .stat-value {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 48px;
          line-height: 1;
          margin-bottom: 6px;
        }

        .stat-value.neutral  { color: #111; }
        .stat-value.positive { color: #1f6b45; }
        .stat-value.warning  { color: #a05a00; }

        .stat-sub {
          font-size: 13px;
          color: #6b6b6b;
          font-weight: 300;
        }

        .stat-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          margin-right: 6px;
          vertical-align: middle;
          position: relative;
          top: -1px;
        }

        .dot-positive { background: #2d8a5e; }
        .dot-warning  { background: #c97d10; }

        .db-nav-link {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 13px;
          font-weight: 500;
          color: #fff;
          background: #111;
          border-radius: 6px;
          padding: 6px 14px;
          text-decoration: none;
          transition: opacity 0.15s;
        }
        .db-nav-link:hover { opacity: 0.8; }

        .db-grades-card {
          margin-top: 20px;
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.07);
          border-radius: 12px;
          padding: 20px 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .db-grades-card-info { display: flex; flex-direction: column; gap: 4px; }
        .db-grades-card-title { font-size: 14px; font-weight: 500; color: #111; }
        .db-grades-card-sub { font-size: 12px; color: #6b6b6b; font-weight: 300; }

        .db-grades-btn {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 13px;
          font-weight: 500;
          color: #fff;
          background: #111;
          border-radius: 6px;
          padding: 6px 14px;
          text-decoration: none;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .db-grades-btn:hover { opacity: 0.8; }

        .db-grades-locked {
          font-size: 12px;
          color: #6b6b6b;
          background: #f5f5f5;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 6px;
          padding: 6px 14px;
          white-space: nowrap;
          flex-shrink: 0;
          cursor: not-allowed;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .db-notice {
          background: #fff8ec;
          border: 0.5px solid #e8c96a;
          border-radius: 10px;
          padding: 14px 18px;
          margin-bottom: 24px;
          font-size: 13px;
          color: #5c3d00;
          line-height: 1.6;
        }
        .db-notice strong { font-weight: 600; }
        .db-notice.error { background: #fdf0ef; border-color: #f0b0a8; color: #7a2018; }
        .db-pending-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
        .db-pending-chip {
          font-size: 12px;
          color: #5c3d00;
          background: #fff;
          border: 0.5px solid #e8c96a;
          border-radius: 99px;
          padding: 3px 10px;
          text-decoration: none;
        }
        .db-pending-chip:hover { background: #fff3d0; }
        .db-impersonate-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          background: #fff8ec;
          border: 0.5px solid #e8c96a;
          border-radius: 10px;
          padding: 12px 18px;
          margin-bottom: 28px;
          font-size: 13px;
          color: #7a5200;
        }
        .db-impersonate-banner strong { font-weight: 600; }
        .db-back-link {
          font-size: 12px;
          color: #7a5200;
          text-decoration: none;
          border: 0.5px solid #e8c96a;
          border-radius: 6px;
          padding: 4px 10px;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .db-back-link:hover { background: #fff3d0; }

        .db-logout {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 13px;
          color: #666666;
          background: none;
          border: 0.5px solid rgba(0,0,0,0.12);
          border-radius: 6px;
          padding: 5px 12px;
          cursor: pointer;
          transition: color 0.15s, border-color 0.15s;
        }
        .db-logout:hover { color: #111; border-color: rgba(0,0,0,0.3); }

        .grades-table {
          margin-top: 36px;
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.07);
          border-radius: 12px;
          overflow: hidden;
        }

        .grades-table-header {
          background: #f9f8f5;
          border-bottom: 0.5px solid rgba(0,0,0,0.07);
        }

        .grades-table-header tr {
          display: grid;
          grid-template-columns: 1.5fr 0.8fr 0.8fr 0.8fr 0.8fr 0.8fr 0.8fr 0.8fr;
          gap: 0;
        }

        .grades-table-header th {
          padding: 14px 12px;
          text-align: left;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: #666666;
        }

        .grades-table tbody tr {
          display: grid;
          grid-template-columns: 1.5fr 0.8fr 0.8fr 0.8fr 0.8fr 0.8fr 0.8fr 0.8fr;
          gap: 0;
          border-bottom: 0.5px solid rgba(0,0,0,0.05);
        }

        .grades-table tbody tr:last-child {
          border-bottom: none;
        }

        .grades-table td {
          padding: 14px 12px;
          font-size: 13px;
          color: #333;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .grades-table td:first-child {
          white-space: normal;
          max-width: 200px;
        }

        .grades-table .numeric {
          text-align: left;
          font-family: 'Monaco', 'Courier', monospace;
          font-size: 12px;
        }

        .grades-table-empty {
          padding: 32px;
          text-align: center;
          color: #6b6b6b;
          font-size: 14px;
        }

        @media (max-width: 640px) {
          .stat-grid { grid-template-columns: 1fr; margin-bottom: 20px; }
          .db-body { padding: 28px 20px 60px; }
          .db-topbar { padding: 0 20px; }
          .db-email { display: none; }
          
          .grades-table {
            margin-top: 20px;
            border-radius: 12px;
            overflow: hidden;
          }
          
          .grades-table-header {
            display: none;
          }
          
          .grades-table tbody tr {
            display: grid;
            grid-template-columns: 1fr 1fr;
            column-gap: 12px;
            row-gap: 8px;
            padding: 16px;
            border-bottom: 1px solid rgba(0,0,0,0.07);
            align-content: start;
          }
          
          .grades-table tbody tr:last-child {
            border-bottom: none;
          }
          
          .grades-table td {
            display: flex;
            flex-direction: column;
            padding: 0;
            font-size: 12px;
            white-space: normal;
            overflow: visible;
          }
          
          .grades-table td:first-child {
            grid-column: 1 / -1;
            font-weight: 600;
            color: #111;
            font-size: 13px;
            margin-bottom: 8px;
            padding-bottom: 8px;
            border-bottom: 1px solid rgba(0,0,0,0.05);
          }
          
          .grades-table td::before {
            content: '';
            font-weight: 500;
            color: #666666;
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            margin-bottom: 2px;
          }
          
          .grades-table tbody tr td:nth-child(2)::before { content: 'Tugas UTS'; }
          .grades-table tbody tr td:nth-child(3)::before { content: 'UTS'; }
          .grades-table tbody tr td:nth-child(4)::before { content: 'STS'; }
          .grades-table tbody tr td:nth-child(5)::before { content: 'Tugas UAS'; }
          .grades-table tbody tr td:nth-child(6)::before { content: 'UAS'; }
          .grades-table tbody tr td:nth-child(7)::before { content: 'SAS'; }
          .grades-table tbody tr td:nth-child(8)::before { content: 'Final Grade'; font-weight: 600; }
          
          .grades-table .numeric {
            color: #333;
            font-family: 'Monaco', 'Courier', monospace;
            font-size: 13px;
          }
          
          .db-grades-card {
            display: grid;
            grid-template-columns: 1fr;
            gap: 12px;
          }
          
          .db-grades-card-info {
            gap: 6px;
          }
          
          .db-grades-btn,
          .db-grades-locked {
            width: 100%;
            text-align: center;
            justify-self: stretch;
          }
          
          .db-impersonate-banner {
            flex-direction: column;
            align-items: flex-start;
            gap: 10px;
          }
        }
      `}</style>

      <div className="db-root">
        <header className="db-topbar">
          <p className="db-wordmark">evaluations</p>
          <div className="db-user">
            {isAdmin && (
              <Link
                href="/admin/kuliah"
                style={{
                  fontSize: "12px",
                  color: "#111",
                  background: "#f4f3ef",
                  border: "0.5px solid rgba(0,0,0,0.15)",
                  borderRadius: "6px",
                  padding: "5px 12px",
                  textDecoration: "none",
                  fontWeight: 600,
                  marginRight: "4px",
                }}
              >
                Panel Dosen / Admin →
              </Link>
            )}
            <span className="db-email">{userEmail}</span>
            <div className="db-avatar">{userInitial}</div>
            <LogoutButton />
          </div>
        </header>

        <div className="db-body">
          {(isImpersonating || viewingAs) && (
            <div className="db-impersonate-banner">
              <span>
                Melihat dashboard milik{" "}
                <strong>{viewingStudent?.nama ?? viewingAs ?? "user"}</strong>{" "}
                <span style={{ opacity: 0.6, fontFamily: "monospace", fontSize: "12px" }}>({viewingStudent?.nrp})</span>
              </span>
              {isImpersonating ? (
                <ImpersonationBackButton />
              ) : (
                <Link href="/admin" className="db-back-link">← Kembali ke admin</Link>
              )}
            </div>
          )}
          {(notice === "not-registered" || (!nrp && !isAdmin && !viewingAs)) && (
            <div className="db-notice error" role="alert">
              <strong>Akun Anda belum terdaftar sebagai mahasiswa.</strong> Email <strong>{userEmail}</strong> tidak
              ditemukan di daftar peserta mata kuliah. Hubungi dosen pengampu agar email Anda didaftarkan.
            </div>
          )}
          {notice === "grades-locked" && stats.pendingEvaluations > 0 && (
            <div className="db-notice" role="alert">
              <strong>Nilai masih terkunci.</strong> Selesaikan evaluasi rekan kelompok untuk mata kuliah berikut
              agar nilai Anda dapat dilihat:
              <div className="db-pending-list">
                {stats.pendingCourses.map((c) => (
                  <Link key={c.idkuliah} href={`/evaluate/${c.idkuliah}`} className="db-pending-chip">
                    {c.matkul ?? "Mata kuliah"} →
                  </Link>
                ))}
              </div>
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4, gap: 12, flexWrap: "wrap" }}>
            <h1 className="db-title">{isImpersonating || viewingAs ? "Dashboard Mahasiswa" : "Dashboard"}</h1>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Link
                href={viewingAs ? `/final-grades?viewAs=${viewingAs}` : "/final-grades"}
                className="db-nav-link"
                style={{ background: "#fff", color: "#111", border: "0.5px solid rgba(0,0,0,0.14)" }}
              >
                Nilai Akhir →
              </Link>
              {!isImpersonating && !viewingAs && <Link href="/evaluate" className="db-nav-link">Mulai evaluasi →</Link>}
            </div>
          </div>
          <p className="db-subtitle">Ringkasan evaluasi kelompok dan nilai Anda.</p>

          <div className="stat-grid">
            <div className="stat-card">
              <p className="stat-label">Mata kuliah bernilai</p>
              <p className="stat-value neutral">{stats.coursesWithGrades}</p>
              <p className="stat-sub">mata kuliah sudah dipublikasikan</p>
            </div>

            <div className="stat-card">
              <p className="stat-label">Sudah dievaluasi</p>
              <p className="stat-value positive">{stats.completedSubmissions}</p>
              <p className="stat-sub">
                <span className="stat-dot dot-positive" />
                dari {stats.totalAssignedCourses} mata kuliah
              </p>
            </div>

            <div className="stat-card">
              <p className="stat-label">Belum dievaluasi</p>
              <p className="stat-value warning">{stats.pendingEvaluations}</p>
              <p className="stat-sub">
                <span className="stat-dot dot-warning" />
                mata kuliah menunggu
              </p>
            </div>
          </div>

          <div className="db-grades-card">
            <div className="db-grades-card-info">
              <span className="db-grades-card-title">Nilai Anda</span>
              {stats.pendingEvaluations > 0 ? (
                <span className="db-grades-card-sub">
                  Nilai terkunci sampai semua evaluasi selesai ({stats.pendingEvaluations} tersisa):{" "}
                  {stats.pendingCourses.map((c) => c.matkul ?? "Mata kuliah").join(", ")}
                </span>
              ) : (
                <span className="db-grades-card-sub">Semua evaluasi sudah dikirim — nilai dapat dilihat</span>
              )}
            </div>
            {stats.pendingEvaluations > 0 ? (
              <Link
                href={viewingAs ? `/evaluate?viewAs=${viewingAs}` : "/evaluate"}
                className="db-grades-btn"
                style={{ background: "#c97d10" }}
              >
                Selesaikan evaluasi →
              </Link>
            ) : (
              <Link
                href={viewingAs ? `/grade?viewAs=${viewingAs}` : "/grade"}
                className="db-grades-btn"
              >
                Lihat nilai →
              </Link>
            )}
          </div>

          {studentGrades.length > 0 && (
            <div className="grades-table">
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead className="grades-table-header">
                  <tr>
                    <th>Mata Kuliah</th>
                    <th>Tugas UTS</th>
                    <th>UTS</th>
                    <th>STS</th>
                    <th>Tugas UAS</th>
                    <th>UAS</th>
                    <th>SAS</th>
                    <th>Nilai Akhir</th>
                  </tr>
                </thead>
                <tbody>
                  {studentGrades.map((grade) => (
                    <tr key={grade.idkuliah}>
                      <td>{grade.courseName}</td>
                      <td className="numeric">{grade.midAssignmentGrade.toFixed(2)}</td>
                      <td className="numeric">{grade.midExamGrade.toFixed(2)}</td>
                      <td className="numeric">{grade.sts.toFixed(2)}</td>
                      <td className="numeric">{grade.finalAssignmentGrade.toFixed(2)}</td>
                      <td className="numeric">{grade.finalExamGrade.toFixed(2)}</td>
                      <td className="numeric">{grade.sas.toFixed(2)}</td>
                      <td className="numeric" style={{ fontWeight: 600, color: "#1f6b45" }}>
                        {grade.finalGrade.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  )
}