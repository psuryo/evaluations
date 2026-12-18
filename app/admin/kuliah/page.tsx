import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/app/src/lib/prisma"
import AppHeader from "@/app/src/components/AppHeader"
import CourseList from "./CourseList"
import { isAdminEmail } from "@/app/src/lib/admin"

async function getKuliahManagementData() {
  const [courses, totalStudentsCount, totalNilaiCount] = await Promise.all([
    prisma.kuliah.findMany({
      where: {
        nilai: { some: {} },
      },
      include: {
        nilai: {
          select: {
            idnilai: true,
            judulkriteria: true,
            kriteria: true,
            bobot: true,
            nrp: true,
          },
          orderBy: { idnilai: "asc" },
        },
        groups: {
          select: {
            id: true,
            nrp: true,
            group_id: true,
          },
        },
        submissions: {
          select: {
            id: true,
            nrp: true,
          },
        },
      },
      orderBy: { idkuliah: "desc" },
    }),
    prisma.userNilai.count(),
    prisma.nilai.count(),
  ])

  const formattedCourses = courses.map((c) => {
    // Unique criteria breakdown
    const criteriaMap = new Map<string, { judulkriteria: string; kriteria: string; bobot: number; minIdnilai: number }>()
    for (const n of c.nilai) {
      if (!n.judulkriteria) continue
      const existing = criteriaMap.get(n.judulkriteria)
      if (!existing) {
        criteriaMap.set(n.judulkriteria, {
          judulkriteria: n.judulkriteria,
          kriteria: n.kriteria ?? "",
          bobot: n.bobot ?? 0,
          minIdnilai: n.idnilai,
        })
      } else {
        if (n.idnilai < existing.minIdnilai) {
          existing.minIdnilai = n.idnilai
        }
      }
    }

    const criteriaList = Array.from(criteriaMap.values())
      .sort((a, b) => {
        if (a.minIdnilai !== b.minIdnilai) {
          return a.minIdnilai - b.minIdnilai
        }
        return a.judulkriteria.localeCompare(b.judulkriteria, undefined, { numeric: true, sensitivity: "base" })
      })
      .map(({ judulkriteria, kriteria, bobot }) => ({ judulkriteria, kriteria, bobot }))
    const totalBobot = criteriaList.reduce((sum, item) => sum + (item.bobot || 0), 0)

    const studentNrps = new Set<string>()
    for (const n of c.nilai) {
      if (n.nrp) studentNrps.add(n.nrp)
    }
    for (const g of c.groups) {
      if (g.nrp) studentNrps.add(g.nrp)
    }

    return {
      idkuliah: c.idkuliah,
      matkul: c.matkul ?? "Untitled",
      tahun: c.tahun ?? "—",
      kunci_jawaban: c.kunci_jawaban ?? null,
      is_published: c.is_published ?? false,
      criteriaList,
      totalBobot,
      totalCriteria: criteriaList.length,
      studentCount: studentNrps.size,
      groupCount: new Set(c.groups.map((g) => g.group_id).filter(Boolean)).size,
      submissionCount: c.submissions.length,
    }
  })

  const totalCriteriaDefinitions = formattedCourses.reduce((sum, c) => sum + c.totalCriteria, 0)
  const valid100CoursesCount = formattedCourses.filter((c) => c.totalBobot === 100).length
  const publishedCoursesCount = formattedCourses.filter((c) => c.is_published).length

  return {
    courses: formattedCourses,
    totalCourses: formattedCourses.length,
    totalStudentsCount,
    totalCriteriaDefinitions,
    valid100CoursesCount,
    publishedCoursesCount,
    totalNilaiCount,
  }
}

export default async function KuliahAdminPage() {
  const session = await getServerSession()

  if (!session?.user?.email) redirect("/login")
  if (!isAdminEmail(session.user.email)) redirect("/dashboard")

  const data = await getKuliahManagementData()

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

        .km-root {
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
          --green: #1F6B45;
          --red: #B42318;

          min-height: 100dvh;
          background: var(--ground);
          color: var(--ink);
          font-family: 'Sora', system-ui, sans-serif;
        }
        .km-root *, .km-root *::before, .km-root *::after { box-sizing: border-box; margin: 0; padding: 0; }
        .km-root :focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; border-radius: 4px; }

        /* Admin section tabs, under the shared wine header */
        .km-tabs { background: var(--paper); border-bottom: 1px solid var(--line); }
        .km-tabs-in {
          display: flex;
          gap: 28px;
          padding: 0 40px;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .km-tab {
          flex-shrink: 0;
          font-size: 14px;
          color: var(--ink-soft);
          text-decoration: none;
          padding: 15px 0 13px;
          border-bottom: 2px solid transparent;
        }
        .km-tab:hover { color: var(--ink); }
        .km-tab[aria-current="page"] { color: var(--wine); font-weight: 600; border-bottom-color: var(--wine); }
        .km-tab:focus-visible { outline-offset: -3px; }

        .km-body { max-width: 1120px; padding: 40px 40px 96px; }
        .km-title {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: clamp(32px, 4vw, 40px);
          line-height: 1.1;
          letter-spacing: -0.01em;
        }
        .km-lede {
          font-size: 15px;
          line-height: 1.6;
          color: var(--ink-soft);
          margin: 10px 0 28px;
          max-width: 44em;
        }

        @media (max-width: 768px) {
          .km-tabs-in { padding: 0 16px; gap: 22px; }
          .km-body { padding: 28px 16px 64px; }
        }
      `}</style>

      <div className="km-root">
        <AppHeader email={session.user.email} isAdmin />
        <nav className="km-tabs" aria-label="Menu admin">
          <div className="km-tabs-in">
            {adminLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="km-tab"
                aria-current={l.href === "/admin/kuliah" ? "page" : undefined}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </nav>

        <main className="km-body">
          <h1 className="km-title">Kelola mata kuliah</h1>
          <p className="km-lede">
            Atur kriteria dan bobot penilaian, isi nilai mahasiswa, lalu publikasikan. Mahasiswa baru
            bisa melihat nilainya setelah mata kuliah dipublikasikan.
          </p>

          <CourseList initialCourses={data.courses} totalStudents={data.totalStudentsCount} />
        </main>
      </div>
    </>
  )
}
