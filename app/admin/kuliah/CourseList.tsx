"use client"

import { useState } from "react"
import Link from "next/link"
import { confirmDialog } from "@/app/src/components/ConfirmDialog"
import AnswerKeyModal from "@/app/src/components/AnswerKeyModal"

interface Criteria {
  judulkriteria: string
  kriteria: string
  bobot: number
}

interface CourseItem {
  idkuliah: number
  matkul: string
  tahun: string
  kunci_jawaban?: string | null
  is_published: boolean
  criteriaList: Criteria[]
  totalBobot: number
  totalCriteria: number
  studentCount: number
  groupCount: number
  submissionCount: number
}

interface CourseListProps {
  initialCourses: CourseItem[]
  totalStudents: number
}

export default function CourseList({ initialCourses, totalStudents }: CourseListProps) {
  const [courses, setCourses] = useState<CourseItem[]>(initialCourses)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedYear, setSelectedYear] = useState<string>("all")
  const [selectedPublishStatus, setSelectedPublishStatus] = useState<"all" | "published" | "draft">("all")
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [togglingPublishId, setTogglingPublishId] = useState<number | null>(null)
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [selectedAnswerKeyCourse, setSelectedAnswerKeyCourse] = useState<{
    idkuliah: number
    matkul: string
    tahun: string
    content: string
  } | null>(null)

  // Extract unique years for filter tabs
  const availableYears = Array.from(new Set(courses.map((c) => c.tahun).filter(Boolean))).sort().reverse()

  // Filter courses
  const filteredCourses = courses.filter((c) => {
    const matchesSearch =
      c.matkul.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.tahun.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.criteriaList.some((crit) =>
        crit.judulkriteria.toLowerCase().includes(searchTerm.toLowerCase()) ||
        crit.kriteria.toLowerCase().includes(searchTerm.toLowerCase())
      )

    const matchesYear = selectedYear === "all" || c.tahun === selectedYear
    const matchesPublish =
      selectedPublishStatus === "all" ||
      (selectedPublishStatus === "published" && c.is_published) ||
      (selectedPublishStatus === "draft" && !c.is_published)

    return matchesSearch && matchesYear && matchesPublish
  })

  const publishedCount = courses.filter((c) => c.is_published).length
  const completeWeightCount = courses.filter((c) => c.totalCriteria > 0 && c.totalBobot === 100).length
  const isFiltering = searchTerm.trim() !== "" || selectedYear !== "all" || selectedPublishStatus !== "all"

  // Toggle criteria breakdown expansion
  const toggleExpand = (idkuliah: number) => {
    setExpandedCourseId(expandedCourseId === idkuliah ? null : idkuliah)
  }

  // Handle toggle publish/draft
  const handleTogglePublish = async (idkuliah: number, currentPublished: boolean, matkulName: string) => {
    const confirmed = await confirmDialog(
      currentPublished
        ? {
            title: "Tarik publikasi nilai?",
            message: `Nilai "${matkulName}" akan disembunyikan.\n\nMahasiswa tidak akan dapat melihat nilai mereka lagi sampai Anda mempublikasikannya kembali.`,
            confirmText: "Tarik publikasi",
            danger: true,
          }
        : {
            title: "Publikasikan nilai?",
            message: `Nilai "${matkulName}" akan dipublikasikan.\n\nMahasiswa yang terdaftar akan dapat langsung melihat rincian nilai dan nilai akhir mereka.`,
            confirmText: "Publikasikan",
          }
    )
    if (!confirmed) return

    setTogglingPublishId(idkuliah)
    setStatusMsg(null)

    try {
      const res = await fetch(`/api/admin/kuliah/${idkuliah}/publish`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: !currentPublished }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Gagal mengubah status publikasi.")
      }

      const data = await res.json()
      setCourses((prev) =>
        prev.map((c) => (c.idkuliah === idkuliah ? { ...c, is_published: data.is_published } : c))
      )
      setStatusMsg({
        type: "success",
        text: data.message || `Status publikasi nilai "${matkulName}" berhasil diperbarui.`,
      })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal mengubah status publikasi nilai."
      setStatusMsg({ type: "error", text: message })
    } finally {
      setTogglingPublishId(null)
    }
  }

  // Handle delete course
  const handleDelete = async (idkuliah: number, matkulName: string) => {
    const confirmed = await confirmDialog({
      title: "Hapus mata kuliah?",
      message: `Mata kuliah "${matkulName}" akan dihapus.\n\nSemua kriteria, data nilai, kelompok, dan evaluasi terkait akan ikut terhapus.`,
      confirmText: "Hapus",
      danger: true,
    })
    if (!confirmed) return

    setDeletingId(idkuliah)
    setStatusMsg(null)

    try {
      const res = await fetch(`/api/admin/kuliah/${idkuliah}`, {
        method: "DELETE",
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Gagal menghapus kuliah.")
      }

      setCourses(courses.filter((c) => c.idkuliah !== idkuliah))
      setStatusMsg({ type: "success", text: `Kuliah "${matkulName}" berhasil dihapus.` })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menghapus mata kuliah."
      setStatusMsg({ type: "error", text: message })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <style>{`
        .kc-toolbar {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px 24px;
          flex-wrap: wrap;
          margin-bottom: 20px;
        }
        .kc-filters { display: flex; gap: 12px; flex-wrap: wrap; flex: 1 1 520px; }
        .kc-field { display: flex; flex-direction: column; gap: 6px; flex: 0 1 170px; min-width: 140px; }
        .kc-field.search { flex: 2 1 260px; }
        .kc-label { font-size: 13px; font-weight: 500; color: var(--ink); }
        .kc-select, .kc-input {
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
        .kc-select:hover, .kc-input:hover { border-color: var(--ink-soft); }
        .km-root .kc-select:focus-visible, .km-root .kc-input:focus-visible { outline-offset: 0; border-color: var(--blue); }
        .kc-input::placeholder { color: #8C827D; }

        .kc-page-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .kc-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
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
          text-decoration: none;
          white-space: nowrap;
        }
        .kc-btn:hover { border-color: var(--ink-soft); }
        .kc-btn.primary { background: var(--wine); border-color: var(--wine); color: #fff; }
        .kc-btn.primary:hover { background: var(--wine-deep); border-color: var(--wine-deep); }
        .kc-btn:disabled { opacity: .5; cursor: not-allowed; }
        .kc-btn.sm { min-height: 36px; padding: 6px 14px; font-size: 13px; }

        /* Summary line in place of stat cards */
        .kc-summary {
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
        .kc-summary-item { display: flex; align-items: baseline; gap: 8px; }
        .kc-summary-val {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 22px;
          line-height: 1;
          color: var(--ink);
          font-variant-numeric: lining-nums tabular-nums;
        }
        .kc-summary-item.published .kc-summary-val { color: var(--wine); }

        .kc-alert {
          font-size: 14px;
          line-height: 1.5;
          padding: 10px 14px;
          border-radius: 4px;
          border-left: 3px solid;
          margin-bottom: 16px;
        }
        .kc-alert.success { background: #EEF6F1; color: var(--green); border-left-color: var(--green); }
        .kc-alert.error { background: #FEF3F2; color: var(--red); border-left-color: var(--red); }

        /* Course list: one sheet, each course a collapsible row */
        .kc-list { background: var(--paper); border: 1px solid var(--line); border-radius: 8px; }
        .kc-course + .kc-course { border-top: 1px solid var(--line); }
        .kc-course-head { display: flex; align-items: center; gap: 12px; padding-right: 24px; }
        .kc-course-h { font: inherit; flex: 1; min-width: 0; }
        .kc-course-row {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 20px;
          font: inherit;
          color: inherit;
          text-align: left;
          background: none;
          border: none;
          padding: 18px 8px 18px 24px;
          cursor: pointer;
        }
        .kc-course:hover .kc-course-head { background: #FBFAFA; }
        .kc-course:first-child .kc-course-head { border-radius: 8px 8px 0 0; }
        .kc-course:last-child .kc-course-head:has([aria-expanded="false"]) { border-radius: 0 0 8px 8px; }
        .km-root .kc-course-row:focus-visible { outline-offset: -3px; }
        .kc-course-main { flex: 1; min-width: 0; }
        .kc-course-title {
          display: block;
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 20px;
          line-height: 1.25;
        }
        .kc-course-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 4px 16px;
          margin-top: 4px;
          font-size: 13px;
          color: var(--ink-soft);
        }
        .kc-state { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; }
        .kc-state::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
        .kc-state.published { color: var(--green); }
        .kc-state.draft { color: var(--wine); }
        .kc-weight-off { color: var(--red); font-weight: 500; }
        .kc-chev { flex-shrink: 0; color: var(--ink-soft); transition: transform .15s; }
        .kc-course-row[aria-expanded="true"] .kc-chev { transform: rotate(180deg); }

        .kc-panel { padding-bottom: 8px; }
        .kc-actions {
          display: flex;
          align-items: center;
          gap: 6px 18px;
          flex-wrap: wrap;
          padding: 0 24px 16px;
        }
        .kc-link {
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
        .kc-link:hover { text-decoration-color: var(--wine); }
        .kc-link.danger { color: var(--red); text-decoration-color: rgba(180, 35, 24, .3); }
        .kc-link.danger:hover { text-decoration-color: var(--red); }
        .kc-link:disabled { opacity: .5; cursor: not-allowed; }
        .kc-actions .kc-push { margin-left: auto; }

        /* Criteria table */
        .kc-table-wrap { overflow-x: auto; border-top: 1px solid var(--line); }
        .kc-table { width: 100%; border-collapse: collapse; font-size: 14px; }
        .kc-table th {
          text-align: left;
          font-size: 12px;
          font-weight: 500;
          color: var(--ink-soft);
          padding: 10px 12px 8px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
        }
        .kc-table td {
          padding: 12px;
          border-bottom: 1px solid var(--line);
          vertical-align: top;
          line-height: 1.5;
        }
        .kc-table th:first-child, .kc-table td:first-child { padding-left: 24px; }
        .kc-table th:last-child, .kc-table td:last-child { padding-right: 24px; }
        .kc-table .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .kc-table td.idx { color: var(--ink-soft); width: 48px; font-variant-numeric: tabular-nums; }
        .kc-table td.name { font-weight: 500; min-width: 160px; }
        .kc-table td.desc { color: var(--ink-soft); min-width: 260px; }
        .kc-table tfoot td { border-bottom: none; font-weight: 600; }
        .kc-table tfoot .kc-total {
          font-family: 'Spectral', Georgia, serif;
          font-size: 18px;
          font-variant-numeric: lining-nums tabular-nums;
        }
        .kc-table tfoot .kc-total.off { color: var(--red); }
        .kc-total-note { display: block; font-family: 'Sora', system-ui, sans-serif; font-size: 12px; font-weight: 400; color: var(--red); }
        .kc-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
        .kc-panel-empty { padding: 4px 24px 20px; font-size: 14px; color: var(--ink-soft); }

        .kc-empty {
          background: var(--paper);
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 28px 24px;
          font-size: 15px;
          line-height: 1.6;
          color: var(--ink-soft);
        }
        .kc-empty .kc-page-actions { margin-top: 16px; }

        @media (prefers-reduced-motion: reduce) { .kc-chev { transition: none; } }

        @media (max-width: 768px) {
          .kc-field, .kc-field.search { flex: 1 1 100%; }
          .kc-page-actions { width: 100%; }
          .kc-page-actions .kc-btn { flex: 1 1 auto; }
          .kc-summary { gap: 8px 20px; }
          .kc-course-head { padding-right: 16px; }
          .kc-course-row { padding: 16px 4px 16px 16px; gap: 12px; }
          .kc-actions { padding: 0 16px 14px; }
          .kc-actions .kc-push { margin-left: 0; }
          .kc-panel-empty { padding: 4px 16px 18px; }
          .kc-table th:first-child, .kc-table td:first-child { padding-left: 16px; }
          .kc-table th:last-child, .kc-table td:last-child { padding-right: 16px; }
        }
        @media (max-width: 520px) {
          .kc-course-head { flex-wrap: wrap; padding: 0 16px 14px 0; }
          .kc-course-head > .kc-btn { margin-left: 16px; }
        }
      `}</style>

      <div className="kc-toolbar">
        <div className="kc-filters" role="search">
          <div className="kc-field search">
            <label htmlFor="kc-search" className="kc-label">
              Cari
            </label>
            <input
              id="kc-search"
              type="search"
              className="kc-input"
              placeholder="Nama mata kuliah, tahun, atau kriteria"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="kc-field">
            <label htmlFor="kc-status" className="kc-label">
              Status
            </label>
            <select
              id="kc-status"
              className="kc-select"
              value={selectedPublishStatus}
              onChange={(e) => setSelectedPublishStatus(e.target.value as "all" | "published" | "draft")}
            >
              <option value="all">Semua ({courses.length})</option>
              <option value="published">Dipublikasikan ({publishedCount})</option>
              <option value="draft">Draf ({courses.length - publishedCount})</option>
            </select>
          </div>
          <div className="kc-field">
            <label htmlFor="kc-tahun" className="kc-label">
              Tahun
            </label>
            <select
              id="kc-tahun"
              className="kc-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
            >
              <option value="all">Semua tahun</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} ({courses.filter((c) => c.tahun === yr).length})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="kc-page-actions">
          <Link href="/admin/nilai/new" className="kc-btn">
            Buat nilai
          </Link>
          <Link href="/admin/kuliah/new" className="kc-btn primary">
            Buat mata kuliah
          </Link>
        </div>
      </div>

      <div className="kc-summary" aria-live="polite">
        <span className="kc-summary-item">
          <span className="kc-summary-val">{courses.length}</span>
          mata kuliah
        </span>
        <span className="kc-summary-item published">
          <span className="kc-summary-val">{publishedCount}</span>
          dipublikasikan
        </span>
        <span className="kc-summary-item">
          <span className="kc-summary-val">{completeWeightCount}</span>
          bobot lengkap 100%
        </span>
        <span className="kc-summary-item">
          <span className="kc-summary-val">{totalStudents}</span>
          mahasiswa terdaftar
        </span>
      </div>

      {statusMsg && (
        <p className={`kc-alert ${statusMsg.type}`} role={statusMsg.type === "error" ? "alert" : "status"}>
          {statusMsg.text}
        </p>
      )}

      {filteredCourses.length === 0 ? (
        <div className="kc-empty">
          {courses.length === 0 || !isFiltering ? (
            <>
              <p>Belum ada mata kuliah. Buat mata kuliah, lalu tambahkan kriteria penilaian dan nilai mahasiswa.</p>
              <div className="kc-page-actions">
                <Link href="/admin/kuliah/new" className="kc-btn primary">
                  Buat mata kuliah
                </Link>
              </div>
            </>
          ) : (
            <>
              <p>Tidak ada mata kuliah yang cocok dengan filter ini. Ubah kata pencarian, status, atau tahun.</p>
              <div className="kc-page-actions">
                <button
                  type="button"
                  className="kc-btn"
                  onClick={() => {
                    setSearchTerm("")
                    setSelectedYear("all")
                    setSelectedPublishStatus("all")
                  }}
                >
                  Hapus filter
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="kc-list">
          {filteredCourses.map((c) => {
            const isExpanded = expandedCourseId === c.idkuliah
            const hasCriteria = c.totalCriteria > 0
            const is100 = c.totalBobot === 100
            const titleId = `kc-course-${c.idkuliah}`
            const panelId = `kc-panel-${c.idkuliah}`

            return (
              <section key={c.idkuliah} className="kc-course" aria-labelledby={titleId}>
                <div className="kc-course-head">
                  <h2 className="kc-course-h">
                    <button
                      type="button"
                      id={titleId}
                      className="kc-course-row"
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      onClick={() => toggleExpand(c.idkuliah)}
                    >
                      <span className="kc-course-main">
                        <span className="kc-course-title">{c.matkul}</span>
                        <span className="kc-course-meta">
                          <span>{c.tahun}</span>
                          <span className={`kc-state ${c.is_published ? "published" : "draft"}`}>
                            {c.is_published ? "Terlihat oleh mahasiswa" : "Draf, belum terlihat"}
                          </span>
                          {hasCriteria ? (
                            <span className={is100 ? undefined : "kc-weight-off"}>
                              {c.totalCriteria} kriteria, bobot {c.totalBobot}%
                            </span>
                          ) : (
                            <span>Belum ada kriteria</span>
                          )}
                          <span>{c.studentCount} mahasiswa</span>
                          {c.groupCount > 0 && <span>{c.groupCount} kelompok</span>}
                        </span>
                      </span>
                      <svg className="kc-chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </h2>
                  <Link
                    href={hasCriteria ? `/admin/kuliah/${c.idkuliah}/nilai` : `/admin/nilai/new?idkuliah=${c.idkuliah}`}
                    className="kc-btn sm"
                  >
                    {hasCriteria ? "Isi nilai" : "Buat nilai"}
                  </Link>
                </div>

                {isExpanded && (
                  <div id={panelId} className="kc-panel">
                    <div className="kc-actions">
                      <button
                        type="button"
                        className={`kc-btn sm ${c.is_published ? "" : "primary"}`}
                        disabled={togglingPublishId === c.idkuliah}
                        onClick={() => handleTogglePublish(c.idkuliah, c.is_published, c.matkul)}
                      >
                        {togglingPublishId === c.idkuliah
                          ? "Menyimpan…"
                          : c.is_published
                          ? "Tarik publikasi"
                          : "Publikasikan"}
                      </button>
                      <Link href={`/admin/kuliah/${c.idkuliah}/edit`} className="kc-link">
                        Ubah kriteria dan bobot
                      </Link>
                      {c.kunci_jawaban && (
                        <button
                          type="button"
                          className="kc-link"
                          onClick={() =>
                            setSelectedAnswerKeyCourse({
                              idkuliah: c.idkuliah,
                              matkul: c.matkul,
                              tahun: c.tahun,
                              content: c.kunci_jawaban!,
                            })
                          }
                        >
                          Lihat kunci jawaban
                        </button>
                      )}
                      <Link href="/grade" className="kc-link">
                        Rekap nilai
                      </Link>
                      <button
                        type="button"
                        className="kc-link danger kc-push"
                        disabled={deletingId === c.idkuliah}
                        onClick={() => handleDelete(c.idkuliah, c.matkul)}
                      >
                        {deletingId === c.idkuliah ? "Menghapus…" : "Hapus mata kuliah"}
                      </button>
                    </div>

                    {c.criteriaList.length === 0 ? (
                      <p className="kc-panel-empty">
                        Mata kuliah ini belum punya kriteria penilaian. Pilih Buat nilai untuk menambahkannya.
                      </p>
                    ) : (
                      <div className="kc-table-wrap">
                        <table className="kc-table">
                          <caption className="kc-sr">
                            Kriteria penilaian {c.matkul}
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">No.</th>
                              <th scope="col">Kriteria</th>
                              <th scope="col">Rubrik</th>
                              <th scope="col" className="num">Bobot</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.criteriaList.map((crit, idx) => (
                              <tr key={idx}>
                                <td className="idx">{idx + 1}</td>
                                <td className="name">{crit.judulkriteria}</td>
                                <td className="desc">{crit.kriteria || "—"}</td>
                                <td className="num">{crit.bobot}%</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr>
                              <td />
                              <td colSpan={2}>Total bobot</td>
                              <td className={`num kc-total${is100 ? "" : " off"}`}>
                                {c.totalBobot}%
                                {!is100 && <span className="kc-total-note">harus 100%</span>}
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      <AnswerKeyModal
        isOpen={!!selectedAnswerKeyCourse}
        onClose={() => setSelectedAnswerKeyCourse(null)}
        matkul={selectedAnswerKeyCourse?.matkul ?? ""}
        tahun={selectedAnswerKeyCourse?.tahun ?? ""}
        content={selectedAnswerKeyCourse?.content ?? null}
        idkuliah={selectedAnswerKeyCourse?.idkuliah ?? null}
      />
    </>
  )
}
