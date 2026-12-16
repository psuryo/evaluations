import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/app/src/lib/prisma"
import { isAdminEmail } from "@/app/src/lib/adminAuth"
import AppHeader from "@/app/src/components/AppHeader"
import FinalGradesClient, {
  CourseFinalGradesGroup,
  CourseOption,
  FinalGradeRow,
  StudentOption,
} from "./FinalGradesClient"

export const dynamic = "force-dynamic"

async function getFinalGradesData(): Promise<{
  courses: CourseFinalGradesGroup[]
  allCourses: CourseOption[]
  allStudents: StudentOption[]
}> {
  const [courses, finalGrades, students, weights] = await Promise.all([
    prisma.kuliah.findMany({
      select: {
        idkuliah: true,
        matkul: true,
        tahun: true,
        is_published: true,
      },
      orderBy: [{ tahun: "desc" }, { idkuliah: "desc" }],
    }),
    prisma.studentFinalGrade.findMany({
      orderBy: [{ idkuliah: "desc" }, { nrp: "asc" }],
    }),
    prisma.userNilai.findMany({
      select: { nrp: true, nama: true, email: true },
      orderBy: { nrp: "asc" },
    }),
    prisma.courseGradeWeights.findMany(),
  ])

  const studentMap = new Map(students.map((s) => [s.nrp, s]))
  const weightMap = new Map(weights.map((w) => [w.idkuliah, w]))

  const gradesByCourse = new Map<number, FinalGradeRow[]>()

  for (const g of finalGrades) {
    if (!g.idkuliah || !g.nrp) continue

    const w = weightMap.get(g.idkuliah)
    const midAssignW = (w?.mid_assignment_weight ?? 15) / 100
    const midExamW = (w?.mid_exam_weight ?? 25) / 100
    const finalAssignW = (w?.final_assignment_weight ?? 20) / 100
    const finalExamW = (w?.final_exam_weight ?? 40) / 100

    const midAssign =
      g.mid_assignment_grade !== null
        ? parseFloat(g.mid_assignment_grade.toString())
        : null
    const midExam =
      g.mid_exam_grade !== null ? parseFloat(g.mid_exam_grade.toString()) : null
    const finalAssign =
      g.final_assignment_grade !== null
        ? parseFloat(g.final_assignment_grade.toString())
        : null
    const finalExam =
      g.final_exam_grade !== null
        ? parseFloat(g.final_exam_grade.toString())
        : null
    const storedFinalGrade =
      g.final_grade !== null ? parseFloat(g.final_grade.toString()) : null

    const sts = (midAssign ?? 0) * midAssignW + (midExam ?? 0) * midExamW
    const sas = (finalAssign ?? 0) * finalAssignW + (finalExam ?? 0) * finalExamW
    const computedFinal = 0.5 * sts + 0.5 * sas
    const finalGrade =
      storedFinalGrade !== null
        ? storedFinalGrade
        : parseFloat(computedFinal.toFixed(2))

    const student = studentMap.get(g.nrp)

    if (!gradesByCourse.has(g.idkuliah)) {
      gradesByCourse.set(g.idkuliah, [])
    }

    gradesByCourse.get(g.idkuliah)!.push({
      id: g.id,
      nrp: g.nrp,
      nama: student?.nama ?? g.nrp,
      email: student?.email ?? "—",
      midAssignmentGrade: midAssign,
      midExamGrade: midExam,
      sts: parseFloat(sts.toFixed(2)),
      finalAssignmentGrade: finalAssign,
      finalExamGrade: finalExam,
      sas: parseFloat(sas.toFixed(2)),
      finalGrade: parseFloat(finalGrade.toFixed(2)),
      storedFinalGrade,
      updatedAt: g.updated_at.toISOString(),
    })
  }

  const courseGroups = courses
    .filter((c) => gradesByCourse.has(c.idkuliah))
    .map((c) => {
      const w = weightMap.get(c.idkuliah)
      return {
        idkuliah: c.idkuliah,
        matkul: c.matkul ?? "Untitled",
        tahun: c.tahun ?? "—",
        isPublished: c.is_published ?? false,
        weights: {
          midAssignment: w?.mid_assignment_weight ?? 15,
          midExam: w?.mid_exam_weight ?? 25,
          finalAssignment: w?.final_assignment_weight ?? 20,
          finalExam: w?.final_exam_weight ?? 40,
        },
        students: gradesByCourse.get(c.idkuliah) ?? [],
      }
    })

  const allCourses: CourseOption[] = courses.map((c) => ({
    idkuliah: c.idkuliah,
    matkul: c.matkul ?? "Untitled",
    tahun: c.tahun ?? "—",
    hasFinalGrades: gradesByCourse.has(c.idkuliah),
  }))

  const allStudents: StudentOption[] = students.map((s) => ({
    nrp: s.nrp,
    nama: s.nama ?? s.nrp,
  }))

  return { courses: courseGroups, allCourses, allStudents }
}

export default async function FinalGradesPage() {
  const session = await getServerSession()

  if (!session?.user?.email) redirect("/login")
  if (!isAdminEmail(session.user.email)) redirect("/dashboard")

  const { courses, allCourses, allStudents } = await getFinalGradesData()

  const adminLinks = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/evaluations", label: "Evaluations" },
    { href: "/admin/kuliah", label: "Kelola Kuliah" },
    { href: "/admin/final-grades", label: "Nilai Akhir" },
    { href: "/admin/kelompok", label: "Penilaian Kelompok" },
  ]

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Spectral:wght@400;500;600&family=Sora:wght@300;400;500;600&display=swap');

        .fg-root {
          --wine: #7A2340;
          --wine-deep: #611B33;
          --wine-tint: #F7EEF1;
          --ink: #2B2522;
          --ink-soft: #645A55;
          --line: #E2DEDC;
          --line-strong: #CFC8C3;
          --ground: #F2F1F0;
          --paper: #FFFFFF;
          --blue: #0A6FB0;
          --red: #B42318;

          min-height: 100dvh;
          background: var(--ground);
          color: var(--ink);
          font-family: 'Sora', system-ui, sans-serif;
        }
        .fg-root *, .fg-root *::before, .fg-root *::after { box-sizing: border-box; margin: 0; padding: 0; }
        .fg-root :focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; border-radius: 4px; }

        /* Admin section tabs, under the shared wine header */
        .fg-tabs { background: var(--paper); border-bottom: 1px solid var(--line); }
        .fg-tabs-in {
          display: flex;
          gap: 28px;
          padding: 0 40px;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .fg-tab {
          flex-shrink: 0;
          font-size: 14px;
          color: var(--ink-soft);
          text-decoration: none;
          padding: 15px 0 13px;
          border-bottom: 2px solid transparent;
        }
        .fg-tab:hover { color: var(--ink); }
        .fg-tab[aria-current="page"] { color: var(--wine); font-weight: 600; border-bottom-color: var(--wine); }
        .fg-tab:focus-visible { outline-offset: -3px; }

        .fg-body { max-width: 1280px; padding: 40px 40px 96px; }
        .fg-title {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: clamp(32px, 4vw, 40px);
          line-height: 1.1;
          letter-spacing: -0.01em;
        }
        .fg-lede {
          font-size: 15px;
          line-height: 1.6;
          color: var(--ink-soft);
          margin: 10px 0 28px;
          max-width: 44em;
        }

        /* Toolbar: filters on the left, page actions on the right */
        .fg-toolbar {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px 24px;
          flex-wrap: wrap;
          margin-bottom: 20px;
        }
        .fg-filters { display: flex; gap: 12px; flex-wrap: wrap; flex: 1 1 560px; }
        .fg-filter-group { display: flex; flex-direction: column; gap: 6px; flex: 0 1 150px; min-width: 130px; }
        .fg-filter-course { flex: 2 1 240px; }
        .fg-filter-search { flex: 1.5 1 200px; }
        .fg-filter-label { font-size: 13px; font-weight: 500; color: var(--ink); }
        .fg-hint { font-weight: 400; color: var(--ink-soft); }
        .fg-select, .fg-input {
          font: inherit;
          font-size: 14px;
          color: var(--ink);
          background: var(--paper);
          border: 1px solid var(--line-strong);
          border-radius: 6px;
          padding: 9px 12px;
          width: 100%;
          min-height: 40px;
        }
        .fg-select:hover, .fg-input:hover { border-color: var(--ink-soft); }
        .fg-root .fg-select:focus-visible, .fg-root .fg-input:focus-visible { outline-offset: 0; border-color: var(--blue); }
        .fg-input::placeholder { color: #8C827D; }

        .fg-page-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .fg-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font: inherit;
          font-size: 14px;
          font-weight: 500;
          min-height: 40px;
          padding: 8px 16px;
          border-radius: 6px;
          border: 1px solid var(--line-strong);
          background: var(--paper);
          color: var(--ink);
          cursor: pointer;
          white-space: nowrap;
        }
        .fg-btn:hover { border-color: var(--ink-soft); }
        .fg-btn.primary { background: var(--wine); border-color: var(--wine); color: #fff; }
        .fg-btn.primary:hover { background: var(--wine-deep); border-color: var(--wine-deep); }
        .fg-btn:disabled { opacity: .5; cursor: not-allowed; }
        .fg-btn svg { flex-shrink: 0; }

        /* Summary line in place of stat cards */
        .fg-summary {
          display: flex;
          flex-wrap: wrap;
          align-items: baseline;
          gap: 8px 32px;
          padding: 14px 0 18px;
          margin-bottom: 8px;
          border-top: 1px solid var(--line-strong);
          font-size: 14px;
          color: var(--ink-soft);
        }
        .fg-summary-item { display: flex; align-items: baseline; gap: 8px; }
        .fg-summary-val {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 22px;
          line-height: 1;
          color: var(--ink);
          font-variant-numeric: lining-nums tabular-nums;
        }
        .fg-summary-item.avg .fg-summary-val { color: var(--wine); }

        /* Course list: one sheet, each course a collapsible row */
        .fg-toggle-all { margin-left: auto; }
        .fg-course-list { background: var(--paper); border: 1px solid var(--line); border-radius: 8px; }
        .fg-course-card + .fg-course-card { border-top: 1px solid var(--line); }
        .fg-course-h { font: inherit; }
        .fg-course-row {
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
        .fg-course-row:hover { background: #FBFAFA; }
        .fg-course-card:first-child .fg-course-row { border-radius: 8px 8px 0 0; }
        .fg-course-card:last-child .fg-course-row[aria-expanded="false"] { border-radius: 0 0 8px 8px; }
        .fg-root .fg-course-row:focus-visible { outline-offset: -3px; }
        .fg-course-main { flex: 1; min-width: 0; }
        .fg-course-title {
          display: block;
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 20px;
          line-height: 1.25;
        }
        .fg-course-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 4px 16px;
          margin-top: 4px;
          font-size: 13px;
          color: var(--ink-soft);
        }
        .fg-course-meta .fg-state { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; }
        .fg-state::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
        .fg-state.published { color: #1F6B45; }
        .fg-state.draft { color: var(--wine); }
        .fg-chev { flex-shrink: 0; color: var(--ink-soft); transition: transform .15s; }
        .fg-course-row[aria-expanded="true"] .fg-chev { transform: rotate(180deg); }

        .fg-panel { padding-bottom: 4px; }
        .fg-course-actions {
          display: flex;
          align-items: center;
          gap: 6px 18px;
          flex-wrap: wrap;
          padding: 0 24px 16px;
        }

        .fg-link {
          font: inherit;
          font-size: 14px;
          font-weight: 500;
          color: var(--wine);
          background: none;
          border: none;
          padding: 4px 0;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 4px;
          text-decoration-color: rgba(122, 35, 64, .3);
          white-space: nowrap;
        }
        .fg-link:hover { text-decoration-color: var(--wine); }
        .fg-course-actions .fg-btn { min-height: 36px; padding: 6px 14px; font-size: 13px; }

        /* Ledger table */
        .fg-table-wrap { overflow-x: auto; border-top: 1px solid var(--line); }
        .fg-table {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          font-size: 14px;
          font-variant-numeric: tabular-nums;
        }
        .fg-table th {
          text-align: left;
          font-size: 12px;
          font-weight: 500;
          color: var(--ink-soft);
          padding: 8px 12px;
          white-space: nowrap;
          border-bottom: 1px solid var(--line);
          background: var(--paper);
          vertical-align: bottom;
        }
        .fg-table td {
          padding: 11px 12px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
          background: var(--paper);
        }
        .fg-table tbody tr:last-child td { border-bottom: none; }
        .fg-table tbody tr:hover td { background: #FBFAFA; }
        .fg-table th.num, .fg-table td.num { text-align: right; }
        .fg-table td.muted { color: var(--ink-soft); font-size: 13px; }
        .fg-table td.mono { color: var(--ink-soft); }
        .fg-table th:first-child, .fg-table td:first-child { padding-left: 24px; }
        .fg-table th:last-child, .fg-table td:last-child { padding-right: 24px; }

        .fg-table .fg-group th { border-bottom: none; padding-top: 12px; padding-bottom: 0; }
        .fg-table .fg-group th.fg-band {
          text-align: center;
          font-weight: 600;
          color: var(--ink);
          font-size: 12px;
        }
        .fg-band span { display: block; padding-bottom: 6px; border-bottom: 1px solid var(--line-strong); }
        .fg-col-w { display: block; font-weight: 400; color: #8C827D; margin-top: 2px; }
        .fg-table .sub { color: var(--ink-soft); background: #FAF8F7; }
        .fg-table tbody tr:hover td.sub { background: #F5F2F1; }
        .fg-table th.sub { background: #FAF8F7; }
        .fg-table .gap-l { border-left: 1px solid var(--line); }

        .fg-student { min-width: 200px; white-space: normal; }
        .fg-student-name { display: block; font-weight: 500; color: var(--ink); line-height: 1.35; }
        .fg-student-nrp { display: block; font-size: 12px; color: var(--ink-soft); margin-top: 2px; }

        .fg-table td.final {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 18px;
          color: var(--wine);
          font-variant-numeric: lining-nums tabular-nums;
          border-left: 1px solid var(--line);
        }
        .fg-table th.final-h { border-left: 1px solid var(--line); color: var(--wine); font-weight: 600; }
        .fg-manual {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 11px;
          font-weight: 500;
          color: var(--ink-soft);
          margin-right: 6px;
          vertical-align: 2px;
        }

        .fg-sort {
          font: inherit;
          color: inherit;
          background: none;
          border: none;
          padding: 2px 0;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .fg-sort:hover { color: var(--ink); }
        .fg-sort[data-active="true"] { color: var(--ink); font-weight: 600; }
        .fg-sort-sep { margin: 0 8px; color: var(--line-strong); }

        .fg-row-actions { display: flex; align-items: center; justify-content: flex-end; gap: 14px; }
        .fg-row-actions .fg-link { font-size: 13px; }
        .fg-row-actions .fg-link.danger { color: var(--red); text-decoration-color: rgba(180, 35, 24, .3); }
        .fg-row-actions .fg-link:disabled { opacity: .5; cursor: not-allowed; }

        .fg-empty {
          background: var(--paper);
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 28px 24px;
          font-size: 15px;
          line-height: 1.6;
          color: var(--ink-soft);
        }
        .fg-course-empty { padding: 4px 24px 24px; font-size: 14px; color: var(--ink-soft); }

        /* Small buttons (also used by the import modal) */
        .fg-btn-sm {
          font: inherit;
          font-size: 13px;
          font-weight: 500;
          border-radius: 6px;
          padding: 6px 12px;
          cursor: pointer;
          border: 1px solid var(--line-strong);
          background: var(--paper);
          color: var(--ink);
        }
        .fg-btn-sm:hover { border-color: var(--ink-soft); }
        .fg-btn-sm:disabled { opacity: .5; cursor: not-allowed; }

        /* Dialogs */
        .fg-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(43, 37, 34, .45);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 50;
          padding: 20px;
        }
        .fg-modal {
          background: var(--paper);
          border-radius: 10px;
          width: 100%;
          max-width: 540px;
          max-height: calc(100dvh - 40px);
          overflow-y: auto;
          padding: 24px 28px 28px;
          box-shadow: 0 18px 48px rgba(58, 18, 32, .22);
        }
        .fg-modal-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 20px;
        }
        .fg-modal-title {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 22px;
          line-height: 1.2;
        }
        .fg-modal-close {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          display: grid;
          place-items: center;
          font-size: 22px;
          line-height: 1;
          color: var(--ink-soft);
          background: none;
          border: none;
          border-radius: 6px;
          cursor: pointer;
        }
        .fg-modal-close:hover { background: var(--ground); color: var(--ink); }

        .fg-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .fg-form-full { grid-column: 1 / -1; }
        .fg-form-field { display: flex; flex-direction: column; gap: 6px; }
        .fg-form-section {
          grid-column: 1 / -1;
          font-size: 13px;
          font-weight: 600;
          color: var(--ink);
          border-top: 1px solid var(--line);
          padding-top: 14px;
        }
        .fg-form-divider { border-top: 1px solid var(--line); padding-top: 14px; }
        .fg-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
        .fg-form-help { font-size: 12px; color: var(--ink-soft); line-height: 1.5; }
        .fg-check { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; color: var(--ink-soft); cursor: pointer; margin-top: 4px; }
        .fg-check input { margin-top: 3px; accent-color: var(--wine); }
        .fg-readout {
          font-size: 14px;
          background: var(--ground);
          border-radius: 6px;
          padding: 10px 12px;
        }
        .fg-readout strong { font-weight: 600; }
        .fg-readout span { display: block; font-size: 13px; color: var(--ink-soft); margin-top: 2px; }
        .fg-total { font-size: 14px; color: var(--ink-soft); }
        .fg-total strong { color: var(--ink); font-variant-numeric: tabular-nums; }
        .fg-total.off strong { color: var(--red); }
        .fg-form-error {
          background: #FEF3F2;
          color: var(--red);
          border-left: 3px solid var(--red);
          border-radius: 4px;
          padding: 10px 12px;
          font-size: 13px;
          line-height: 1.5;
          margin-bottom: 16px;
        }
        .fg-modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 24px;
        }
        .fg-btn-cancel, .fg-btn-save {
          font: inherit;
          font-size: 14px;
          font-weight: 500;
          min-height: 40px;
          padding: 8px 18px;
          border-radius: 6px;
          cursor: pointer;
        }
        .fg-btn-cancel { color: var(--ink); background: var(--paper); border: 1px solid var(--line-strong); }
        .fg-btn-cancel:hover { border-color: var(--ink-soft); }
        .fg-btn-save { color: #fff; background: var(--wine); border: 1px solid var(--wine); }
        .fg-btn-save:hover { background: var(--wine-deep); }
        .fg-btn-save:disabled, .fg-btn-cancel:disabled { opacity: .5; cursor: not-allowed; }

        @media (prefers-reduced-motion: reduce) { .fg-chev { transition: none; } }

        @media (max-width: 768px) {
          .fg-tabs-in { padding: 0 16px; gap: 22px; }
          .fg-body { padding: 28px 16px 64px; }
          .fg-filter-group, .fg-filter-course, .fg-filter-search { flex: 1 1 100%; }
          .fg-page-actions { width: 100%; }
          .fg-page-actions .fg-btn { flex: 1 1 auto; justify-content: center; }
          .fg-summary { gap: 8px 20px; }
          .fg-toggle-all { margin-left: 0; }
          .fg-course-row { padding: 16px; gap: 12px; }
          .fg-course-actions { padding: 0 16px 14px; }
          .fg-course-empty { padding: 4px 16px 20px; }
          .fg-table th:first-child, .fg-table td:first-child { padding-left: 16px; }
          .fg-table th:last-child, .fg-table td:last-child { padding-right: 16px; }
          .fg-form-grid { grid-template-columns: 1fr; }
          .fg-modal { padding: 20px 18px 22px; }
          /* Keep the student's name in view while scrolling across grades */
          .fg-table .fg-student-h, .fg-table td.fg-student {
            position: sticky;
            left: 0;
            z-index: 1;
            min-width: 150px;
            box-shadow: 1px 0 0 var(--line);
          }
        }
      `}</style>

      <div className="fg-root">
        <AppHeader email={session.user.email} isAdmin />
        <nav className="fg-tabs" aria-label="Menu admin">
          <div className="fg-tabs-in">
            {adminLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="fg-tab"
                aria-current={l.href === "/admin/final-grades" ? "page" : undefined}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </nav>

        <main className="fg-body">
          <h1 className="fg-title">Nilai akhir</h1>
          <p className="fg-lede">
            Nilai akhir dihitung dari tugas dan ujian tengah serta akhir semester sesuai bobot
            tiap mata kuliah. Mahasiswa baru bisa melihatnya setelah mata kuliah dipublikasikan.
          </p>

          <FinalGradesClient
            courses={courses}
            allCourses={allCourses}
            allStudents={allStudents}
          />
        </main>
      </div>
    </>
  )
}
