import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import LogoutButton from "../dashboard/LogoutButton"
import { prisma } from "@/app/src/lib/prisma"

async function getCourseList(nrp: string) {
  // All courses that have a group entry for this student
  const groupEntries = await prisma.group.findMany({
    where: { nrp },
    select: { idkuliah: true, group_id: true },
  })

  const idkuliahList = groupEntries
    .map((g) => g.idkuliah)
    .filter(Boolean) as number[]

  const [courses, kriteriaList, groupsWithMembers, evaluations, submissions] = await Promise.all([
    prisma.kuliah.findMany({
      where: { idkuliah: { in: idkuliahList } },
      orderBy: { idkuliah: "asc" },
    }),
    prisma.kriteria.findMany(),
    prisma.group.findMany({
      where: { nrp, idkuliah: { in: idkuliahList } },
      select: { idkuliah: true, group_id: true },
    }),
    prisma.evaluations.findMany({
      where: { evaluator_nrp: nrp, idkuliah: { in: idkuliahList } },
      select: { idkuliah: true, idkriteria: true, evaluated_nrp: true, score: true },
    }),
    prisma.submission.findMany({
      where: { nrp, idkuliah: { in: idkuliahList } },
      select: { idkuliah: true },
    }),
  ])

  // Build set of submitted course IDs
  const submissionSet = new Set<number>(
    submissions.map((s) => s.idkuliah).filter((id) => id !== null && id !== undefined) as number[]
  )

  // Group evaluations by course
  const evaluationsByIdkuliah = new Map<number, typeof evaluations>()
  evaluations.forEach((ev) => {
    if (!evaluationsByIdkuliah.has(ev.idkuliah!)) {
      evaluationsByIdkuliah.set(ev.idkuliah!, [])
    }
    evaluationsByIdkuliah.get(ev.idkuliah!)!.push(ev)
  })

  // For each course, check if evaluation is complete
  const submittedSet = new Set<number>()
  for (const course of courses) {
    // Must have a submission record
    if (!submissionSet.has(course.idkuliah)) continue

    // Get peer list for this course
    const groupInfo = groupsWithMembers.find((g) => g.idkuliah === course.idkuliah)
    if (!groupInfo?.group_id) continue

    const groupMembers = await prisma.group.findMany({
      where: { group_id: groupInfo.group_id, idkuliah: course.idkuliah, NOT: { nrp } },
      select: { nrp: true },
    })
    const peerNrps = groupMembers.map((m) => m.nrp).filter(Boolean) as string[]

    // Check if all criteria sum to 100 for each peer
    const courseEvals = evaluationsByIdkuliah.get(course.idkuliah) || []
    const scoresMap = new Map<number, Map<string, number>>()
    
    courseEvals.forEach((ev) => {
      if (!scoresMap.has(ev.idkriteria!)) {
        scoresMap.set(ev.idkriteria!, new Map())
      }
      scoresMap.get(ev.idkriteria!)!.set(ev.evaluated_nrp!, ev.score || 0)
    })

    // Check if all criteria columns sum to 100
    const isComplete = kriteriaList.every((k) => {
      const total = peerNrps.reduce((sum, pnrp) => {
        return sum + (scoresMap.get(k.idkriteria)?.get(pnrp) ?? 0)
      }, 0)
      return total === 100
    })

    // Mark as submitted if: all criteria complete (AND submission exists from above check)
    if (peerNrps.length === 0 || isComplete) {
      submittedSet.add(course.idkuliah)
    }
  }

  return courses.map((c) => ({
    ...c,
    submitted: submittedSet.has(c.idkuliah),
  }))
}

export default async function EvaluateIndexPage() {
  const session = await getServerSession()
  if (!session?.user?.email) redirect("/login")

  const student = await prisma.userNilai.findUnique({
    where: { email: session.user.email },
  })

  if (!student) {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui", background: "#f5f4f0" }}>
        <p style={{ fontSize: 14, color: "#6b6b6b", textAlign: "center" }}>
          Data mahasiswa untuk <strong style={{ color: "#555" }}>{session.user.email}</strong> tidak ditemukan.<br />
          <span style={{ fontSize: 13 }}>Hubungi dosen pengampu agar email Anda didaftarkan.</span>
        </p>
      </div>
    )
  }

  const courses = await getCourseList(student.nrp)
  const userInitial = (session.user.email ?? "?").charAt(0).toUpperCase()

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .ev-root { min-height: 100dvh; background: #f5f4f0; font-family: 'Sora', system-ui, sans-serif; color: #111; }

        .ev-topbar {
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
        .ev-wordmark { font-family: 'Sora', system-ui, sans-serif; font-size: 19px; color: #111; letter-spacing: -0.3px; text-decoration: none; }
        .ev-user { display: flex; align-items: center; gap: 10px; }
        .ev-avatar { width: 30px; height: 30px; border-radius: 50%; background: #141414; color: #efefef; font-size: 12px; font-weight: 500; display: flex; align-items: center; justify-content: center; }
        .ev-email { font-size: 13px; color: #666666; }

        .ev-body { max-width: 640px; margin: 0 auto; padding: 48px 40px 80px; }
        .ev-heading { font-family: 'Sora', system-ui, sans-serif; font-size: 30px; font-weight: 600; color: #111; margin-bottom: 4px; }
        .ev-sub { font-size: 14px; color: #6b6b6b; font-weight: 300; margin-bottom: 36px; line-height: 1.5; }

        .ev-list { display: flex; flex-direction: column; gap: 10px; }

        .ev-course-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.07);
          border-radius: 12px;
          padding: 18px 22px;
          text-decoration: none;
          color: inherit;
          transition: border-color 0.15s, box-shadow 0.15s;
          gap: 16px;
        }
        .ev-course-card:hover { border-color: rgba(0,0,0,0.15); box-shadow: 0 2px 12px rgba(0,0,0,0.04); }
        .ev-course-card.done { opacity: 0.6; pointer-events: none; }

        .ev-course-left { display: flex; flex-direction: column; gap: 3px; }
        .ev-course-name { font-size: 15px; font-weight: 500; color: #111; }
        .ev-course-year { font-size: 12px; color: #6b6b6b; font-weight: 300; }

        .ev-badge {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 12px;
          font-weight: 500;
          padding: 4px 10px;
          border-radius: 20px;
          flex-shrink: 0;
          white-space: nowrap;
        }
        .ev-badge-pending {
          background: #fdf8ee;
          color: #8a6200;
          border: 0.5px solid #e8d08a;
        }
        .ev-badge-done {
          background: #f0faf5;
          color: #2d6e4e;
          border: 0.5px solid #a8d8bc;
        }
        .ev-badge-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
        }
        .ev-badge-pending .ev-badge-dot { background: #c97d10; }
        .ev-badge-done    .ev-badge-dot { background: #2d8a5e; }

        .ev-arrow { font-size: 16px; color: #6b6b6b; margin-left: 4px; }

        .ev-logout {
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
        .ev-logout:hover { color: #111; border-color: rgba(0,0,0,0.3); }

        .ev-empty {
          text-align: center;
          padding: 60px 24px;
          color: #6b6b6b;
          font-size: 14px;
          font-weight: 300;
        }

        @media (max-width: 640px) {
          .ev-body { padding: 28px 20px 60px; }
          .ev-topbar { padding: 0 20px; }
          .ev-email { display: none; }
        }
      `}</style>

      <div className="ev-root">
        <header className="ev-topbar">
          <Link href="/dashboard" className="ev-wordmark">evaluations</Link>
          <div className="ev-user">
            <span className="ev-email">{session.user.email}</span>
            <div className="ev-avatar">{userInitial}</div>
            <LogoutButton className="ev-logout" />
          </div>
        </header>

        <div className="ev-body">
          <h1 className="ev-heading">Evaluasi rekan kelompok</h1>
          <p className="ev-sub">
            Pilih mata kuliah untuk menilai anggota kelompok Anda. Setiap mata kuliah dinilai terpisah — kirim satu evaluasi per mata kuliah.
          </p>

          {courses.length === 0 ? (
            <p className="ev-empty">Anda belum terdaftar di kelompok mata kuliah mana pun.</p>
          ) : (
            <div className="ev-list">
              {courses.map((course) => (
                <Link
                  key={course.idkuliah}
                  href={`/evaluate/${course.idkuliah}`}
                  className={`ev-course-card${course.submitted ? " done" : ""}`}
                >
                  <div className="ev-course-left">
                    <span className="ev-course-name">{course.matkul ?? "Mata kuliah tanpa nama"}</span>
                    <span className="ev-course-year">{course.tahun ?? "—"}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {course.submitted ? (
                      <span className="ev-badge ev-badge-done">
                        <span className="ev-badge-dot" />
                        Terkirim
                      </span>
                    ) : (
                      <>
                        <span className="ev-badge ev-badge-pending">
                          <span className="ev-badge-dot" />
                          Belum diisi
                        </span>
                        <span className="ev-arrow">→</span>
                      </>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
