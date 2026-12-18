import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/app/src/lib/prisma"
import AppHeader from "@/app/src/components/AppHeader"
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

  const adminLinks = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/evaluations", label: "Evaluations" },
    { href: "/admin/kuliah", label: "Kelola Kuliah" },
    { href: "/admin/final-grades", label: "Nilai Akhir" },
    { href: "/admin/kelompok", label: "Penilaian Kelompok" },
  ]

  const pct = totalAssignments > 0 ? Math.round((totalSubmitted / totalAssignments) * 100) : 0
  const coursesWaiting = courseData.filter((c) => c.pending.length > 0).length

  let headline: string
  if (totalPending > 0) {
    headline =
      totalPending === 1
        ? "Satu mahasiswa belum mengirim evaluasi kelompok."
        : `${totalPending} mahasiswa belum mengirim evaluasi kelompok.`
  } else if (totalAssignments > 0) {
    headline = "Semua mahasiswa sudah mengirim evaluasi kelompok."
  } else {
    headline = "Belum ada kelompok yang perlu dievaluasi."
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Spectral:wght@400;500;600&family=Sora:wght@300;400;500;600&display=swap');

        .ad-root {
          --wine: #7A2340;
          --wine-deep: #611B33;
          --ink: #2B2522;
          --ink-soft: #645A55;
          --line: #E2DEDC;
          --line-strong: #CFC8C3;
          --ground: #F2F1F0;
          --paper: #FFFFFF;
          --blue: #0A6FB0;
          --green: #1F6B45;
          --red: #B42318;

          min-height: 100dvh;
          background: var(--ground);
          color: var(--ink);
          font-family: 'Sora', system-ui, sans-serif;
        }
        .ad-root *, .ad-root *::before, .ad-root *::after { box-sizing: border-box; margin: 0; padding: 0; }
        .ad-root :focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; border-radius: 4px; }

        /* Admin section tabs, under the shared wine header */
        .ad-tabs { background: var(--paper); border-bottom: 1px solid var(--line); }
        .ad-tabs-in { display: flex; gap: 28px; padding: 0 40px; overflow-x: auto; scrollbar-width: none; }
        .ad-tab {
          flex-shrink: 0;
          font-size: 14px;
          color: var(--ink-soft);
          text-decoration: none;
          padding: 15px 0 13px;
          border-bottom: 2px solid transparent;
        }
        .ad-tab:hover { color: var(--ink); }
        .ad-tab[aria-current="page"] { color: var(--wine); font-weight: 600; border-bottom-color: var(--wine); }
        .ad-root .ad-tab:focus-visible { outline-offset: -3px; }

        .ad-body { max-width: 1120px; padding: 56px 40px 96px; }

        /* Status: the one loud thing on the page, as on the student dashboard */
        .ad-status { max-width: 720px; margin-bottom: 56px; }
        .ad-hello { font-size: 15px; color: var(--ink-soft); margin-bottom: 12px; }
        .ad-headline {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: clamp(30px, 4.4vw, 44px);
          line-height: 1.12;
          letter-spacing: -0.01em;
          text-wrap: balance;
        }
        .ad-meter { margin-top: 28px; max-width: 420px; }
        .ad-meter-track { height: 8px; border-radius: 2px; background: var(--line-strong); overflow: hidden; }
        .ad-meter-fill { height: 100%; background: var(--wine); }
        .ad-meter-text { font-size: 13px; color: var(--ink-soft); margin-top: 10px; font-variant-numeric: tabular-nums; }

        .ad-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
        .ad-btn {
          display: inline-block;
          font-size: 15px;
          font-weight: 500;
          text-decoration: none;
          padding: 12px 20px;
          border-radius: 6px;
          border: 1px solid transparent;
        }
        .ad-root .ad-btn.primary { background: var(--wine); color: #fff; }
        .ad-root .ad-btn.primary:hover { background: var(--wine-deep); }
        .ad-root .ad-btn.secondary { background: var(--paper); color: var(--ink); border-color: var(--line-strong); }
        .ad-root .ad-btn.secondary:hover { border-color: var(--ink-soft); }

        /* Per-course sheet */
        .ad-sheet-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px 16px;
          flex-wrap: wrap;
          margin-bottom: 16px;
        }
        .ad-h2 { font-family: 'Spectral', Georgia, serif; font-weight: 600; font-size: 26px; line-height: 1.2; }
        .ad-sheet-note { font-size: 14px; color: var(--ink-soft); }

        .ad-list { background: var(--paper); border: 1px solid var(--line); border-radius: 8px; }
        .ad-course + .ad-course { border-top: 1px solid var(--line); }
        .ad-course-h { font: inherit; }
        .ad-course-row {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 20px;
          font: inherit;
          color: inherit;
          text-align: left;
          background: none;
          border: none;
          padding: 18px 24px;
          cursor: pointer;
        }
        .ad-course-row:hover { background: #FBFAFA; }
        .ad-course:first-child .ad-course-row { border-radius: 8px 8px 0 0; }
        .ad-course:last-child .ad-course-row[aria-expanded="false"] { border-radius: 0 0 8px 8px; }
        .ad-root .ad-course-row:focus-visible { outline-offset: -3px; }
        .ad-course-main { flex: 1; min-width: 0; }
        .ad-course-title {
          display: block;
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 20px;
          line-height: 1.25;
        }
        .ad-course-meta { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 4px; font-size: 13px; color: var(--ink-soft); }
        .ad-state { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; }
        .ad-state::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
        .ad-state.done { color: var(--green); }
        .ad-state.waiting { color: var(--wine); }
        .ad-course-bar { flex-shrink: 0; width: 96px; }
        .ad-course-bar .ad-meter-track { height: 6px; }
        .ad-course-bar span { display: block; font-size: 12px; color: var(--ink-soft); margin-top: 6px; text-align: right; font-variant-numeric: tabular-nums; }
        .ad-chev { flex-shrink: 0; color: var(--ink-soft); transition: transform .15s; }
        .ad-course-row[aria-expanded="true"] .ad-chev { transform: rotate(180deg); }

        /* Students in a course */
        .ad-table-wrap { overflow-x: auto; border-top: 1px solid var(--line); }
        .ad-table { width: 100%; border-collapse: collapse; font-size: 14px; }
        .ad-table th {
          text-align: left;
          font-size: 12px;
          font-weight: 500;
          color: var(--ink-soft);
          padding: 10px 12px 8px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
        }
        .ad-table td { padding: 11px 12px; border-bottom: 1px solid var(--line); vertical-align: middle; }
        .ad-table tbody tr:last-child td { border-bottom: none; }
        .ad-table tbody tr:hover td { background: #FBFAFA; }
        .ad-table th:first-child, .ad-table td:first-child { padding-left: 24px; }
        .ad-table th:last-child, .ad-table td:last-child { padding-right: 24px; }
        .ad-student { min-width: 200px; }
        .ad-student-name { display: block; font-weight: 500; line-height: 1.35; }
        .ad-student-nrp { display: block; font-size: 12px; color: var(--ink-soft); margin-top: 2px; font-variant-numeric: tabular-nums; }
        .ad-email { color: var(--ink-soft); font-size: 13px; white-space: nowrap; }
        .ad-muted { color: var(--ink-soft); font-size: 13px; }
        .ad-row-actions { display: flex; justify-content: flex-end; gap: 14px; white-space: nowrap; }
        .ad-link {
          font: inherit;
          font-size: 13px;
          font-weight: 500;
          color: var(--wine);
          background: none;
          border: none;
          padding: 2px 0;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 4px;
          text-decoration-color: rgba(122, 35, 64, .3);
          white-space: nowrap;
        }
        .ad-link:hover { text-decoration-color: var(--wine); }
        .ad-link:disabled { color: var(--ink-soft); text-decoration: none; cursor: not-allowed; }
        .ad-course-empty { padding: 4px 24px 20px; font-size: 14px; color: var(--ink-soft); }

        .ad-empty {
          background: var(--paper);
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 28px 24px;
          font-size: 15px;
          line-height: 1.6;
          color: var(--ink-soft);
        }

        @media (prefers-reduced-motion: reduce) { .ad-chev { transition: none; } }

        @media (max-width: 768px) {
          .ad-tabs-in { padding: 0 16px; gap: 22px; }
          .ad-body { padding: 36px 16px 64px; }
          .ad-status { margin-bottom: 44px; }
          .ad-course-row { padding: 16px; gap: 12px; }
          .ad-course-bar { display: none; }
          .ad-table th:first-child, .ad-table td:first-child { padding-left: 16px; }
          .ad-table th:last-child, .ad-table td:last-child { padding-right: 16px; }
          .ad-course-empty { padding: 4px 16px 18px; }
        }
      `}</style>

      <div className="ad-root">
        <AppHeader email={session.user.email} isAdmin />
        <nav className="ad-tabs" aria-label="Menu admin">
          <div className="ad-tabs-in">
            {adminLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="ad-tab"
                aria-current={l.href === "/admin" ? "page" : undefined}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </nav>

        <main className="ad-body">
          <section className="ad-status" aria-labelledby="ad-headline">
            <p className="ad-hello">Evaluasi kelompok di semua mata kuliah</p>
            <h1 id="ad-headline" className="ad-headline">
              {headline}
            </h1>

            {totalAssignments > 0 && (
              <div className="ad-meter">
                <div
                  className="ad-meter-track"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={totalAssignments}
                  aria-valuenow={totalSubmitted}
                  aria-label="Evaluasi kelompok terkirim"
                >
                  <div className="ad-meter-fill" style={{ width: `${pct}%` }} />
                </div>
                <p className="ad-meter-text">
                  {totalSubmitted} dari {totalAssignments} evaluasi terkirim
                  {coursesWaiting > 0 && `, ${coursesWaiting} mata kuliah masih menunggu`}
                </p>
              </div>
            )}

            <div className="ad-actions">
              <Link href="/admin/evaluations" className="ad-btn primary">
                Pantau evaluasi per kelompok
              </Link>
              <Link href="/admin/kuliah/new" className="ad-btn secondary">
                Buat mata kuliah
              </Link>
            </div>
          </section>

          <section aria-labelledby="ad-courses">
            <div className="ad-sheet-head">
              <h2 id="ad-courses" className="ad-h2">
                Per mata kuliah
              </h2>
              {courseData.length > 0 && (
                <p className="ad-sheet-note">Mata kuliah yang masih menunggu terbuka otomatis.</p>
              )}
            </div>

            {courseData.length === 0 ? (
              <p className="ad-empty">
                Belum ada mata kuliah. Buat mata kuliah di Kelola Kuliah, lalu bentuk kelompoknya.
              </p>
            ) : (
              <div className="ad-list">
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
          </section>
        </main>
      </div>
    </>
  )
}
