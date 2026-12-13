import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/app/src/lib/prisma"
import LogoutButton from "../dashboard/LogoutButton"
import CourseCardCollapsible from "./CourseCardCollapsible"
import { isAdminEmail } from "@/app/src/lib/admin"

async function getAdminData() {
  const [groups, submissions, students, courses, gradesData] = await Promise.all([
    prisma.group.findMany({
      select: { nrp: true, idkuliah: true },
    }),
    prisma.submission.findMany({
      select: { nrp: true, idkuliah: true },
    }),
    prisma.userNilai.findMany({
      select: { nrp: true, nama: true, email: true },
    }),
    prisma.kuliah.findMany({
      select: { idkuliah: true, matkul: true, tahun: true },
      orderBy: { idkuliah: "asc" },
    }),
    prisma.nilai.findMany({
      select: { nrp: true, idkuliah: true },
      distinct: ['nrp', 'idkuliah'],
    }),
  ])

  const studentMap = new Map(students.map((s) => [s.nrp, s]))
  const submittedSet = new Set(submissions.map((s) => `${s.nrp}:${s.idkuliah}`))

  // Group members per course
  const courseGroups = new Map<number, Set<string>>()
  for (const g of groups) {
    if (!g.nrp || !g.idkuliah) continue
    if (!courseGroups.has(g.idkuliah)) courseGroups.set(g.idkuliah, new Set())
    courseGroups.get(g.idkuliah)!.add(g.nrp)
  }

  // Students with grades per course
  const courseGrades = new Map<number, Set<string>>()
  for (const grade of gradesData) {
    if (!grade.nrp || !grade.idkuliah) continue
    if (!courseGrades.has(grade.idkuliah)) courseGrades.set(grade.idkuliah, new Set())
    courseGrades.get(grade.idkuliah)!.add(grade.nrp)
  }

  const courseData = courses
    .map((c) => {
      const groupMembers = courseGroups.get(c.idkuliah) ?? new Set()
      const gradedStudents = courseGrades.get(c.idkuliah) ?? new Set()
      
      // All students: combine group members and graded students
      const allStudents = new Set([...groupMembers, ...gradedStudents])
      const members = Array.from(allStudents)

      const pending = Array.from(groupMembers).filter(
        (nrp) => !submittedSet.has(`${nrp}:${c.idkuliah}`)
      )
      const submitted = groupMembers.size - pending.length

      return {
        idkuliah: c.idkuliah,
        matkul: c.matkul ?? "Mata kuliah tanpa nama",
        tahun: c.tahun ?? "—",
        total: groupMembers.size,
        submitted,
        pending: pending.map((nrp) => ({
          nrp,
          nama: studentMap.get(nrp)?.nama ?? nrp,
          email: studentMap.get(nrp)?.email ?? "—",
        })),
        allMembers: members.map((nrp) => ({
          nrp,
          nama: studentMap.get(nrp)?.nama ?? nrp,
          email: studentMap.get(nrp)?.email ?? "—",
          submitted: submittedSet.has(`${nrp}:${c.idkuliah}`),
          inGroup: groupMembers.has(nrp),
        })),
      }
    })

  const totalPending = courseData.reduce((sum, c) => sum + c.pending.length, 0)
  const totalAssignments = courseData.reduce((sum, c) => sum + c.total, 0)
  const totalSubmitted = courseData.reduce((sum, c) => sum + c.submitted, 0)

  return { courseData, totalPending, totalAssignments, totalSubmitted }
}

export default async function AdminPage() {
  const session = await getServerSession()

  if (!session?.user?.email) redirect("/login")
  if (!isAdminEmail(session.user.email)) redirect("/dashboard")

  const { courseData, totalPending, totalAssignments, totalSubmitted } =
    await getAdminData()

  const userInitial = session.user.email.charAt(0).toUpperCase()

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .ad-root { min-height: 100dvh; background: #f5f4f0; font-family: 'Sora', system-ui, sans-serif; color: #111; }

        .ad-topbar {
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
        .ad-wordmark { font-family: 'Sora', system-ui, sans-serif; font-size: 19px; color: #111; letter-spacing: -0.3px; text-decoration: none; }
        .ad-nav { display: flex; align-items: center; gap: 20px; }
        .ad-nav-link { font-size: 13px; color: #666; text-decoration: none; transition: color 0.15s; }
        .ad-nav-link:hover { color: #111; }
        .ad-nav-link.active { color: #111; font-weight: 600; }

        .ad-user { display: flex; align-items: center; gap: 10px; }
        .ad-avatar { width: 30px; height: 30px; border-radius: 50%; background: #141414; color: #efefef; font-size: 12px; font-weight: 500; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .ad-email { font-size: 13px; color: #666666; }

        .ad-body { max-width: 860px; margin: 0 auto; padding: 48px 40px 80px; }

        .ad-title { font-family: 'Sora', system-ui, sans-serif; font-size: 30px; font-weight: 600; color: #111; margin-bottom: 4px; }
        .ad-subtitle { font-size: 14px; color: #6b6b6b; font-weight: 300; margin-bottom: 36px; }

        .stat-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 40px; }

        .stat-card { background: #fff; border: 0.5px solid rgba(0,0,0,0.07); border-radius: 12px; padding: 24px 26px 22px; }
        .stat-label { font-size: 11px; font-weight: 500; letter-spacing: 0.07em; text-transform: uppercase; color: #6b6b6b; margin-bottom: 14px; }
        .stat-value { font-family: 'Sora', system-ui, sans-serif; font-size: 48px; line-height: 1; margin-bottom: 6px; }
        .stat-value.neutral  { color: #111; }
        .stat-value.positive { color: #1f6b45; }
        .stat-value.warning  { color: #a05a00; }
        .stat-sub { font-size: 13px; color: #6b6b6b; font-weight: 300; }
        .stat-dot { display: inline-block; width: 7px; height: 7px; border-radius: 50%; margin-right: 6px; vertical-align: middle; position: relative; top: -1px; }
        .dot-positive { background: #2d8a5e; }
        .dot-warning  { background: #c97d10; }

        .ad-section-title { font-size: 12px; font-weight: 500; letter-spacing: 0.07em; text-transform: uppercase; color: #6b6b6b; margin-bottom: 14px; }

        .course-list { display: flex; flex-direction: column; gap: 12px; }

        .course-card { background: #fff; border: 0.5px solid rgba(0,0,0,0.07); border-radius: 12px; overflow: hidden; }

        .course-header { padding: 18px 22px; display: flex; align-items: center; justify-content: space-between; gap: 16px; cursor: pointer; transition: background-color 0.15s ease; }
        .course-header:hover { background-color: rgba(0,0,0,0.02); }
        .course-info { display: flex; flex-direction: column; gap: 3px; }
        .course-name { font-size: 15px; font-weight: 500; color: #111; }
        .course-year { font-size: 12px; color: #6b6b6b; font-weight: 300; }

        .course-stats { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }

        .progress-wrap { display: flex; align-items: center; gap: 8px; }
        .progress-bar { width: 80px; height: 5px; background: #f0f0f0; border-radius: 99px; overflow: hidden; }
        .progress-fill { height: 100%; border-radius: 99px; background: #2d8a5e; }
        .progress-text { font-size: 12px; color: #666666; white-space: nowrap; }

        .badge {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 11px;
          font-weight: 500;
          padding: 4px 10px;
          border-radius: 20px;
          white-space: nowrap;
        }
        .badge-ok      { background: #f0faf5; color: #2d6e4e; border: 0.5px solid #a8d8bc; }
        .badge-pending { background: #fdf8ee; color: #8a6200; border: 0.5px solid #e8d08a; }
        .badge-dot { width: 6px; height: 6px; border-radius: 50%; }
        .badge-ok .badge-dot      { background: #2d8a5e; }
        .badge-pending .badge-dot { background: #c97d10; }

        .student-list { border-top: 0.5px solid rgba(0,0,0,0.06); }

        .student-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 11px 22px;
          border-bottom: 0.5px solid rgba(0,0,0,0.04);
          gap: 12px;
        }
        .student-row:last-child { border-bottom: none; }

        .student-left { display: flex; align-items: center; gap: 10px; }
        .student-avatar { width: 26px; height: 26px; border-radius: 50%; background: #f0ede8; color: #636363; font-size: 11px; font-weight: 500; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .student-nama { font-size: 13px; font-weight: 500; color: #333; }
        .student-email { font-size: 12px; color: #6b6b6b; font-weight: 300; }
        .student-nrp { font-size: 11px; color: #6b6b6b; font-family: monospace; }

        .ad-all-done { text-align: center; padding: 60px 24px; color: #6b6b6b; font-size: 14px; font-weight: 300; }

        .ad-logout {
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
        .ad-logout:hover { color: #111; border-color: rgba(0,0,0,0.3); }

        @media (max-width: 640px) {
          .ad-body { padding: 28px 20px 60px; }
          .ad-topbar { padding: 0 20px; }
          .ad-email { display: none; }
          .stat-grid { grid-template-columns: 1fr; }
          .progress-wrap { display: none; }
          .student-email { display: none; }
        }
      `}</style>

      <div className="ad-root">
        <header className="ad-topbar">
          <Link href="/dashboard" className="ad-wordmark">evaluations</Link>
          <nav className="ad-nav">
            <Link href="/admin" className="ad-nav-link active">
              Dashboard
            </Link>
            <Link href="/admin/evaluations" className="ad-nav-link">
              Evaluations
            </Link>
            <Link href="/admin/kuliah" className="ad-nav-link">
              Kelola Kuliah
            </Link>
            <Link href="/admin/final-grades" className="ad-nav-link">
              Nilai Akhir
            </Link>
            <Link href="/admin/kelompok" className="ad-nav-link">
              Penilaian Kelompok
            </Link>
          </nav>
          <div className="ad-user">
            <span className="ad-email">{session.user.email}</span>
            <div className="ad-avatar">{userInitial}</div>
            <LogoutButton className="ad-logout" />
          </div>
        </header>

        <div className="ad-body">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
            <h1 className="ad-title">Admin &amp; Dosen</h1>
            <Link
              href="/admin/kuliah/new"
              style={{
                fontSize: "13px",
                color: "#fff",
                background: "#111",
                border: "none",
                borderRadius: "8px",
                padding: "8px 16px",
                textDecoration: "none",
                fontWeight: "600",
                whiteSpace: "nowrap",
                cursor: "pointer",
                boxShadow: "0 2px 6px rgba(0,0,0,0.08)",
              }}
            >
              + Buat Kuliah Baru (100%)
            </Link>
          </div>
          <p className="ad-subtitle">Status pengumpulan evaluasi di semua mata kuliah, kriteria penilaian, dan mahasiswa.</p>

          {/* Quick Access Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "12px", marginBottom: "36px" }}>
            <div style={{ padding: "20px", background: "#fff", borderRadius: "12px", border: "0.5px solid rgba(0,0,0,0.08)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: "15px", fontWeight: "600", color: "#111", marginBottom: "4px" }}>Kelola Kuliah &amp; Kriteria</div>
                  <div style={{ fontSize: "13px", color: "#636363", fontWeight: "300" }}>Buat kuliah baru dengan kriteria &amp; bobot 100%</div>
                </div>
                <Link href="/admin/kuliah" style={{ fontSize: "12px", color: "#fff", background: "#111", border: "none", borderRadius: "6px", padding: "7px 14px", textDecoration: "none", fontWeight: "500", whiteSpace: "nowrap" }}>
                  Kelola →
                </Link>
              </div>
            </div>

            <div style={{ padding: "20px", background: "#fff", borderRadius: "12px", border: "0.5px solid rgba(0,0,0,0.08)" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontSize: "15px", fontWeight: "600", color: "#111", marginBottom: "4px" }}>Pemantau Evaluasi Rekan</div>
                  <div style={{ fontSize: "13px", color: "#636363", fontWeight: "300" }}>Lihat status kelengkapan per kelompok &amp; anggota</div>
                </div>
                <Link href="/admin/evaluations" style={{ fontSize: "12px", color: "#fff", background: "#111", border: "none", borderRadius: "6px", padding: "7px 14px", textDecoration: "none", fontWeight: "500", whiteSpace: "nowrap" }}>
                  Buka Pemantau →
                </Link>
              </div>
            </div>
          </div>

          {/* Penilaian Kelompok */}
          <div style={{ padding: "20px", background: "#fff", borderRadius: "12px", border: "0.5px solid rgba(0,0,0,0.08)", marginBottom: "36px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <div style={{ fontSize: "15px", fontWeight: "600", color: "#111", marginBottom: "4px" }}>Penilaian Kelompok</div>
              <div style={{ fontSize: "13px", color: "#636363", fontWeight: "300" }}>Kelompok, kriteria kelompok &amp; individu, nilai total per mahasiswa</div>
            </div>
            <Link href="/admin/kelompok" style={{ fontSize: "12px", color: "#fff", background: "#111", border: "none", borderRadius: "6px", padding: "7px 14px", textDecoration: "none", fontWeight: "500", whiteSpace: "nowrap" }}>
              Buka →
            </Link>
          </div>

          <div className="stat-grid">
            <div className="stat-card">
              <p className="stat-label">Total penugasan</p>
              <p className="stat-value neutral">{totalAssignments}</p>
              <p className="stat-sub">pasangan mahasiswa × mata kuliah</p>
            </div>
            <div className="stat-card">
              <p className="stat-label">Terkirim</p>
              <p className="stat-value positive">{totalSubmitted}</p>
              <p className="stat-sub">
                <span className="stat-dot dot-positive" />
                evaluasi selesai
              </p>
            </div>
            <div className="stat-card">
              <p className="stat-label">Belum dikirim</p>
              <p className="stat-value warning">{totalPending}</p>
              <p className="stat-sub">
                <span className="stat-dot dot-warning" />
                evaluasi menunggu
              </p>
            </div>
          </div>

          <p className="ad-section-title">Menunggu per mata kuliah</p>

          {courseData.length === 0 ? (
            <p className="ad-all-done">Belum ada mata kuliah.</p>
          ) : (
            <div className="course-list">
              {courseData.map((course) => (
                <CourseCardCollapsible
                  key={course.idkuliah}
                  idkuliah={course.idkuliah}
                  matkul={course.matkul}
                  tahun={course.tahun}
                  total={course.total}
                  submitted={course.submitted}
                  allMembers={course.allMembers}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
