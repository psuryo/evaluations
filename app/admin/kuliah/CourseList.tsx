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
}

export default function CourseList({ initialCourses }: CourseListProps) {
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
        .cl-container { display: flex; flex-direction: column; gap: 20px; }

        .cl-controls {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 12px;
          padding: 16px 20px;
        }

        .cl-search-box {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #fafaf8;
          border: 0.5px solid rgba(0,0,0,0.12);
          border-radius: 8px;
          padding: 8px 14px;
          flex: 1;
          min-width: 260px;
        }
        .cl-search-input {
          border: none;
          background: transparent;
          outline: none;
          font-family: inherit;
          font-size: 13px;
          color: #111;
          width: 100%;
        }

        .cl-filter-tabs {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
        }
        .cl-tab-btn {
          font-family: inherit;
          font-size: 12px;
          padding: 6px 12px;
          border-radius: 20px;
          border: 0.5px solid rgba(0,0,0,0.1);
          background: #f4f3ef;
          color: #555;
          cursor: pointer;
          transition: all 0.15s;
        }
        .cl-tab-btn:hover { background: #e8e6e0; color: #111; }
        .cl-tab-btn.active {
          background: #111;
          color: #fff;
          border-color: #111;
        }

        .cl-cards-list {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .cl-card {
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 12px;
          overflow: hidden;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .cl-card:hover {
          border-color: rgba(0,0,0,0.15);
          box-shadow: 0 2px 8px rgba(0,0,0,0.03);
        }

        .cl-card-main {
          padding: 20px 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          cursor: pointer;
          user-select: none;
        }

        .cl-course-info {
          display: flex;
          flex-direction: column;
          gap: 6px;
          flex: 1;
        }
        .cl-course-title-row {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .cl-course-name {
          font-size: 16px;
          font-weight: 600;
          color: #111;
        }
        .cl-course-year {
          font-size: 12px;
          color: #5f5f5f;
          background: #f4f3ef;
          padding: 2px 8px;
          border-radius: 6px;
          font-weight: 400;
        }

        .cl-badges-row {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          margin-top: 2px;
        }
        .cl-badge {
          font-size: 11px;
          font-weight: 500;
          padding: 3px 8px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .cl-badge.ok {
          background: #f0faf5;
          color: #1f6b45;
          border: 0.5px solid #a8d8bc;
        }
        .cl-badge.published {
          background: #ecfdf5;
          color: #065f46;
          border: 0.5px solid #a7f3d0;
          font-weight: 600;
        }
        .cl-badge.draft {
          background: #fef3c7;
          color: #92400e;
          border: 0.5px solid #fde68a;
          font-weight: 600;
        }
        .cl-badge.warn {
          background: #fdf8ee;
          color: #8a6200;
          border: 0.5px solid #e8d08a;
        }
        .cl-badge.info {
          background: #f4f3ef;
          color: #555;
        }

        .cl-card-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }

        .cl-action-btn {
          font-family: inherit;
          font-size: 12px;
          font-weight: 500;
          color: #333;
          background: #fafaf8;
          border: 0.5px solid rgba(0,0,0,0.12);
          border-radius: 6px;
          padding: 6px 12px;
          text-decoration: none;
          transition: all 0.15s;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          cursor: pointer;
        }
        .cl-action-btn:hover {
          background: #111;
          color: #fff;
          border-color: #111;
        }
        .cl-action-btn.publish {
          color: #065f46;
          background: #ecfdf5;
          border-color: #a7f3d0;
          font-weight: 600;
        }
        .cl-action-btn.publish:hover {
          background: #059669;
          color: #fff;
          border-color: #059669;
        }
        .cl-action-btn.unpublish {
          color: #92400e;
          background: #fffbeb;
          border-color: #fde68a;
        }
        .cl-action-btn.unpublish:hover {
          background: #d97706;
          color: #fff;
          border-color: #d97706;
        }
        .cl-action-btn.delete {
          color: #b91c1c;
          border-color: rgba(185, 28, 28, 0.2);
        }
        .cl-action-btn.delete:hover {
          background: #b91c1c;
          color: #fff;
          border-color: #b91c1c;
        }

        /* Criteria Expandable Section */
        .cl-crit-panel {
          background: #fafaf8;
          border-top: 0.5px solid rgba(0,0,0,0.08);
          padding: 18px 24px;
        }
        .cl-crit-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
        }
        .cl-crit-title {
          font-size: 12px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #666;
        }

        .cl-crit-table {
          width: 100%;
          border-collapse: collapse;
          background: #fff;
          border-radius: 8px;
          overflow: hidden;
          border: 0.5px solid rgba(0,0,0,0.06);
        }
        .cl-crit-table th {
          font-size: 11px;
          font-weight: 600;
          color: #636363;
          text-align: left;
          padding: 10px 14px;
          background: #f4f3ef;
          border-bottom: 0.5px solid rgba(0,0,0,0.06);
        }
        .cl-crit-table td {
          font-size: 13px;
          color: #333;
          padding: 10px 14px;
          border-bottom: 0.5px solid rgba(0,0,0,0.04);
        }
        .cl-crit-table tr:last-child td { border-bottom: none; }

        .cl-bobot-pill {
          font-family: monospace;
          font-size: 12px;
          font-weight: 600;
          padding: 3px 8px;
          border-radius: 12px;
          background: #eef8f2;
          color: #1f6b45;
          display: inline-block;
        }

        .cl-empty {
          text-align: center;
          padding: 60px 24px;
          background: #fff;
          border-radius: 12px;
          border: 0.5px dashed rgba(0,0,0,0.15);
        }
        .cl-empty-title { font-size: 16px; font-weight: 600; color: #333; margin-bottom: 6px; }
        .cl-empty-sub { font-size: 13px; color: #636363; margin-bottom: 20px; }

        .cl-status-alert {
          padding: 12px 16px;
          border-radius: 8px;
          font-size: 13px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .cl-status-alert.success { background: #f0faf5; color: #1f6b45; border: 0.5px solid #a8d8bc; }
        .cl-status-alert.error { background: #fdf2f2; color: #b91c1c; border: 0.5px solid #f8b4b4; }

        @media (max-width: 640px) {
          .cl-card-main { flex-direction: column; align-items: flex-start; }
          .cl-card-actions { width: 100%; justify-content: flex-end; margin-top: 10px; }
        }
      `}</style>

      <div className="cl-container">
        {statusMsg && (
          <div className={`cl-status-alert ${statusMsg.type}`}>
            <span>{statusMsg.type === "success" ? "✓" : "⚠️"}</span>
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Filter and Search Controls */}
        <div className="cl-controls">
          <div className="cl-search-box">
            <span>🔍</span>
            <input
              type="text"
              className="cl-search-input"
              placeholder="Cari nama mata kuliah, tahun, atau kriteria..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                style={{ background: "none", border: "none", color: "#636363", cursor: "pointer" }}
              >
                ✕
              </button>
            )}
          </div>

          <div className="cl-filter-tabs">
            <button
              type="button"
              className={`cl-tab-btn ${selectedPublishStatus === "all" ? "active" : ""}`}
              onClick={() => setSelectedPublishStatus("all")}
            >
              Semua ({courses.length})
            </button>
            <button
              type="button"
              className={`cl-tab-btn ${selectedPublishStatus === "published" ? "active" : ""}`}
              onClick={() => setSelectedPublishStatus("published")}
              style={{ color: selectedPublishStatus === "published" ? "#fff" : "#065f46" }}
            >
              ✓ Dipublikasikan ({courses.filter((c) => c.is_published).length})
            </button>
            <button
              type="button"
              className={`cl-tab-btn ${selectedPublishStatus === "draft" ? "active" : ""}`}
              onClick={() => setSelectedPublishStatus("draft")}
              style={{ color: selectedPublishStatus === "draft" ? "#fff" : "#92400e" }}
            >
              🔒 Draft ({courses.filter((c) => !c.is_published).length})
            </button>
            <span style={{ color: "#6b6b6b", margin: "0 4px" }}>|</span>
            <button
              type="button"
              className={`cl-tab-btn ${selectedYear === "all" ? "active" : ""}`}
              onClick={() => setSelectedYear("all")}
            >
              Semua Tahun
            </button>
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                className={`cl-tab-btn ${selectedYear === yr ? "active" : ""}`}
                onClick={() => setSelectedYear(yr)}
              >
                {yr} ({courses.filter((c) => c.tahun === yr).length})
              </button>
            ))}
          </div>
        </div>

        {/* Courses List */}
        {filteredCourses.length === 0 ? (
          <div className="cl-empty">
            <p className="cl-empty-title">Tidak Ada Mata Kuliah yang Ditemukan</p>
            <p className="cl-empty-sub">
              {searchTerm || selectedYear !== "all"
                ? "Coba ubah kata kunci pencarian atau filter tahun akademik."
                : "Belum ada mata kuliah yang dibuat. Buat mata kuliah pertama Anda sekarang."}
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <Link
                href="/admin/nilai/new"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "10px 20px",
                  background: "#111",
                  color: "#fff",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                <span>+</span> Buat Nilai
              </Link>
              <Link
                href="/admin/kuliah/new"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "10px 20px",
                  background: "#f4f3ef",
                  color: "#111",
                  borderRadius: "8px",
                  textDecoration: "none",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                <span>+</span> Buat Kuliah Baru
              </Link>
            </div>
          </div>
        ) : (
          <div className="cl-cards-list">
            {filteredCourses.map((c) => {
              const isExpanded = expandedCourseId === c.idkuliah
              const is100 = c.totalBobot === 100

              return (
                <div key={c.idkuliah} className="cl-card">
                  <div className="cl-card-main" onClick={() => toggleExpand(c.idkuliah)}>
                    <div className="cl-course-info">
                      <div className="cl-course-title-row">
                        <span className="cl-course-name">{c.matkul}</span>
                        <span className="cl-course-year">{c.tahun}</span>
                      </div>

                      <div className="cl-badges-row">
                        <span
                          className={`cl-badge ${c.is_published ? "published" : "draft"}`}
                          title={
                            c.is_published
                              ? "Nilai kuliah ini telah dipublikasikan dan dapat dilihat oleh mahasiswa"
                              : "Nilai kuliah ini masih draft dan belum bisa dilihat oleh mahasiswa"
                          }
                        >
                          {c.is_published ? "✓ Dipublikasikan" : "🔒 Draft (Disembunyikan)"}
                        </span>
                        {c.totalCriteria > 0 ? (
                          <span className={`cl-badge ${is100 ? "ok" : "warn"}`}>
                            {is100 ? "✓ Bobot: 100%" : `⚠️ Bobot: ${c.totalBobot}%`}
                          </span>
                        ) : (
                          <span className="cl-badge info">
                            Belum ada nilai
                          </span>
                        )}
                        {c.kunci_jawaban && (
                          <span
                            className="cl-badge"
                            style={{
                              background: "#fef3c7",
                              color: "#92400e",
                              border: "0.5px solid #fde68a",
                              cursor: "pointer",
                            }}
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedAnswerKeyCourse({ idkuliah: c.idkuliah, matkul: c.matkul, tahun: c.tahun, content: c.kunci_jawaban! })
                            }}
                            title="Klik untuk melihat kunci jawaban (.md)"
                          >
                            🔑 Kunci Jawaban
                          </span>
                        )}
                        <span className="cl-badge info">
                          📋 {c.totalCriteria} Kriteria Penilaian
                        </span>
                        <span className="cl-badge info">
                          👥 {c.studentCount} Mahasiswa
                        </span>
                        {c.groupCount > 0 && (
                          <span className="cl-badge info">
                            🧩 {c.groupCount} Kelompok
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="cl-card-actions" onClick={(e) => e.stopPropagation()}>
                      {c.kunci_jawaban && (
                        <button
                          type="button"
                          className="cl-action-btn"
                          style={{ background: "#fef3c7", borderColor: "#fde68a", color: "#92400e" }}
                          onClick={() => setSelectedAnswerKeyCourse({ idkuliah: c.idkuliah, matkul: c.matkul, tahun: c.tahun, content: c.kunci_jawaban! })}
                          title="Lihat Kunci Jawaban Ujian (.md)"
                        >
                          🔑 Kunci
                        </button>
                      )}
                      <Link
                        href={
                          c.totalCriteria > 0
                            ? `/admin/kuliah/${c.idkuliah}/nilai`
                            : `/admin/nilai/new?idkuliah=${c.idkuliah}`
                        }
                        className="cl-action-btn"
                        style={{ background: "#111", color: "#fff", borderColor: "#111" }}
                        title={
                          c.totalCriteria > 0
                            ? "Input nilai mahasiswa per kriteria"
                            : "Buat kriteria & input nilai untuk mata kuliah ini"
                        }
                      >
                        {c.totalCriteria > 0 ? "📝 Input Nilai" : "📝 Buat Nilai"}
                      </Link>
                      <button
                        type="button"
                        className={`cl-action-btn ${c.is_published ? "unpublish" : "publish"}`}
                        disabled={togglingPublishId === c.idkuliah}
                        onClick={() => handleTogglePublish(c.idkuliah, c.is_published, c.matkul)}
                        title={
                          c.is_published
                            ? "Tarik publikasi nilai (sembunyikan nilai dari mahasiswa)"
                            : "Publikasikan nilai ke mahasiswa yang terdaftar"
                        }
                      >
                        {togglingPublishId === c.idkuliah
                          ? "..."
                          : c.is_published
                          ? "🔒 Tarik Publikasi"
                          : "🚀 Publikasikan"}
                      </button>
                      <Link
                        href={`/admin/kuliah/${c.idkuliah}/edit`}
                        className="cl-action-btn"
                        title="Edit kriteria dan bobot kuliah ini"
                      >
                        ⚙️ Kriteria &amp; Bobot
                      </Link>
                      <Link
                        href={`/grade`}
                        className="cl-action-btn"
                        title="Lihat rekap seluruh nilai"
                      >
                        📊 Rekap
                      </Link>
                      <button
                        type="button"
                        className="cl-action-btn delete"
                        disabled={deletingId === c.idkuliah}
                        onClick={() => handleDelete(c.idkuliah, c.matkul)}
                        title="Hapus mata kuliah ini"
                      >
                        {deletingId === c.idkuliah ? "Menghapus..." : "🗑️ Hapus"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleExpand(c.idkuliah)}
                        className="cl-action-btn"
                        style={{ padding: "6px 8px" }}
                        title="Lihat detail kriteria"
                      >
                        {isExpanded ? "▲" : "▼"}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Criteria Breakdown Panel */}
                  {isExpanded && (
                    <div className="cl-crit-panel">
                      <div className="cl-crit-header">
                        <span className="cl-crit-title">Rincian Kriteria &amp; Bobot Penilaian</span>
                        <span style={{ fontSize: "12px", color: is100 ? "#1f6b45" : "#8a6200", fontWeight: 600 }}>
                          Akumulasi Bobot: {c.totalBobot}% / 100% {is100 ? "✓" : "(Perlu Penyesuaian)"}
                        </span>
                      </div>

                      {c.criteriaList.length === 0 ? (
                        <p style={{ fontSize: "13px", color: "#666666", padding: "10px 0" }}>
                          Belum ada kriteria penilaian yang tersimpan untuk mata kuliah ini.
                        </p>
                      ) : (
                        <table className="cl-crit-table">
                          <thead>
                            <tr>
                              <th style={{ width: "35px" }}>#</th>
                              <th style={{ width: "30%" }}>Judul Kriteria</th>
                              <th style={{ width: "55%" }}>Deskripsi / Rubrik Penilaian</th>
                              <th style={{ width: "15%", textAlign: "right" }}>Bobot</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.criteriaList.map((crit, idx) => (
                              <tr key={idx}>
                                <td style={{ fontWeight: 600, color: "#636363" }}>{idx + 1}</td>
                                <td style={{ fontWeight: 500, color: "#111" }}>{crit.judulkriteria}</td>
                                <td style={{ color: "#555" }}>{crit.kriteria}</td>
                                <td style={{ textAlign: "right" }}>
                                  <span className="cl-bobot-pill">{crit.bobot}%</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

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
