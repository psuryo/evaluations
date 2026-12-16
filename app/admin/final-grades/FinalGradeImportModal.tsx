"use client"

import { useState, useRef, useMemo } from "react"
import {
  FinalGradeParseSummary,
  FinalGradeTemplateRow,
  downloadFinalGradeTemplateBrowser,
  parseFinalGradeExcel,
} from "@/app/src/lib/excelFinalGradeUtils"

type ImportMode = "fill_empty" | "overwrite"

type GradeKey =
  | "mid_assignment_grade"
  | "mid_exam_grade"
  | "final_assignment_grade"
  | "final_exam_grade"
  | "final_grade"

const GRADE_KEYS: { key: GradeKey; existingKey: keyof FinalGradeTemplateRow }[] = [
  { key: "mid_assignment_grade", existingKey: "midAssignmentGrade" },
  { key: "mid_exam_grade", existingKey: "midExamGrade" },
  { key: "final_assignment_grade", existingKey: "finalAssignmentGrade" },
  { key: "final_exam_grade", existingKey: "finalExamGrade" },
  { key: "final_grade", existingKey: "finalGrade" },
]

type CellState = "new" | "fill" | "keep" | "empty"

interface CourseOption {
  idkuliah: number
  matkul: string
  tahun: string
  hasFinalGrades: boolean
}

interface FinalGradeImportModalProps {
  isOpen: boolean
  onClose: () => void
  onImported: () => void
  allCourses: CourseOption[]
  existingRowsByCourse: Record<number, FinalGradeTemplateRow[]>
  defaultCourseId?: string
}

export default function FinalGradeImportModal({
  isOpen,
  onClose,
  onImported,
  allCourses,
  existingRowsByCourse,
  defaultCourseId,
}: FinalGradeImportModalProps) {
  const unusedCourses = useMemo(
    () => allCourses.filter((c) => !c.hasFinalGrades),
    [allCourses]
  )

  const [onlyUnused, setOnlyUnused] = useState<boolean>(
    !defaultCourseId && unusedCourses.length > 0
  )

  const courseOptions = onlyUnused ? unusedCourses : allCourses

  const [selectedCourseId, setSelectedCourseId] = useState<string>(() => {
    if (defaultCourseId && defaultCourseId !== "ALL") return defaultCourseId
    if (unusedCourses.length > 0) return String(unusedCourses[0].idkuliah)
    return allCourses[0] ? String(allCourses[0].idkuliah) : ""
  })

  const [summary, setSummary] = useState<FinalGradeParseSummary | null>(null)
  const [parsing, setParsing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")
  const [resultMsg, setResultMsg] = useState("")
  const [mode, setMode] = useState<ImportMode>("fill_empty")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const activeCourse = allCourses.find(
    (c) => String(c.idkuliah) === selectedCourseId
  )

  const existingByNrp = useMemo(() => {
    const map = new Map<string, FinalGradeTemplateRow>()
    const list = activeCourse ? (existingRowsByCourse[activeCourse.idkuliah] ?? []) : []
    for (const r of list) map.set(r.nrp, r)
    return map
  }, [activeCourse, existingRowsByCourse])

  // Hitung per baris: sel mana yang akan diisi (mode isi kosong)
  const preview = useMemo(() => {
    if (!summary) return null
    let changedRows = 0
    let newRows = 0
    let filledCells = 0
    const rows = summary.rows.map((r) => {
      const existing = existingByNrp.get(r.nrp)
      const cells = {} as Record<GradeKey, { value: number | null; state: CellState }>
      let fills = 0
      for (const { key, existingKey } of GRADE_KEYS) {
        const incoming = r[key]
        const current = existing ? (existing[existingKey] as number | null | undefined) ?? null : null
        let state: CellState
        if (!existing) state = incoming === null ? "empty" : "new"
        else if (current !== null) state = "keep"
        else if (incoming !== null) state = "fill"
        else state = "empty"
        if (state === "fill") fills++
        cells[key] = { value: state === "keep" ? current : incoming, state }
      }
      const status = !existing ? "baru" : fills > 0 ? "isi" : "tetap"
      if (r.isValid) {
        if (status === "baru") newRows++
        if (status === "isi") filledCells += fills
        if (status !== "tetap") changedRows++
      }
      return { row: r, cells, status, fills }
    })
    return { rows, changedRows, newRows, filledCells }
  }, [summary, existingByNrp])

  if (!isOpen) return null

  const submitCount =
    mode === "fill_empty" ? (preview?.changedRows ?? 0) : (summary?.validCount ?? 0)

  const handleFileChange = async (file: File) => {
    setParsing(true)
    setErrorMsg("")
    setResultMsg("")
    setSummary(null)
    try {
      const buffer = await file.arrayBuffer()
      const result = parseFinalGradeExcel(buffer, file.name)
      setSummary(result)
      if (result.hasErrors && result.errors.length > 0) {
        setErrorMsg(result.errors.join("\n"))
      }
    } catch {
      setErrorMsg("Gagal membaca file Excel. Pastikan format .xlsx, .xls, atau .csv valid.")
    } finally {
      setParsing(false)
    }
  }

  const handleDownloadTemplate = () => {
    if (!activeCourse) return
    downloadFinalGradeTemplateBrowser({
      matkul: activeCourse.matkul,
      tahun: activeCourse.tahun,
      students: existingRowsByCourse[activeCourse.idkuliah] ?? [],
    })
  }

  const handleSubmit = async () => {
    if (!selectedCourseId || !summary) return
    const validRows = summary.rows.filter((r) => r.isValid)
    if (validRows.length === 0) {
      setErrorMsg("Tidak ada baris valid untuk diimpor.")
      return
    }

    setSaving(true)
    setErrorMsg("")
    try {
      const res = await fetch("/api/admin/final-grades/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idkuliah: Number(selectedCourseId),
          mode,
          rows: validRows.map((r) => ({
            nrp: r.nrp,
            mid_assignment_grade: r.mid_assignment_grade,
            mid_exam_grade: r.mid_exam_grade,
            final_assignment_grade: r.final_assignment_grade,
            final_exam_grade: r.final_exam_grade,
            final_grade: r.final_grade,
          })),
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal mengimpor nilai akhir")
        setSaving(false)
        return
      }
      setSaving(false)
      onImported()
      if (mode === "fill_empty") {
        setResultMsg(json.message ?? "Import selesai")
        setSummary(null)
      } else {
        onClose()
      }
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat mengimpor data.")
      setSaving(false)
    }
  }

  return (
    <div
      className="fg-modal-backdrop"
      onClick={() => !saving && onClose()}
    >
      <div
        className="fg-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fg-import-title"
        style={{ maxWidth: 720 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fg-modal-header">
          <h3 id="fg-import-title" className="fg-modal-title">Impor nilai akhir dari Excel</h3>
          <button
            type="button"
            className="fg-modal-close"
            aria-label="Tutup"
            onClick={() => !saving && onClose()}
          >
            ×
          </button>
        </div>

        {errorMsg && (
          <div className="fg-form-error" style={{ whiteSpace: "pre-line" }}>
            {errorMsg}
          </div>
        )}

        {resultMsg && (
          <div
            style={{
              padding: "10px 12px",
              background: "#ecf7f0",
              border: "0.5px solid #9fd3b4",
              borderRadius: 8,
              color: "#1f6b45",
              fontSize: 13,
              marginBottom: 14,
            }}
          >
            {resultMsg}
          </div>
        )}

        <div className="fg-form-field" style={{ marginBottom: 14 }}>
          <span className="fg-filter-label">Cara impor</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start", cursor: "pointer" }}>
              <input
                type="radio"
                name="fg-import-mode"
                checked={mode === "fill_empty"}
                onChange={() => setMode("fill_empty")}
                disabled={saving}
              />
              <span>
                <strong>Isi nilai kosong saja</strong>
                <span style={{ display: "block", fontSize: 12, color: "#666" }}>
                  Hanya kolom yang masih kosong di database yang diisi. Nilai yang sudah ada tidak
                  diubah. Mahasiswa yang belum terdaftar akan ditambahkan.
                </span>
              </span>
            </label>
            <label style={{ display: "flex", gap: 8, alignItems: "flex-start", cursor: "pointer" }}>
              <input
                type="radio"
                name="fg-import-mode"
                checked={mode === "overwrite"}
                onChange={() => setMode("overwrite")}
                disabled={saving}
              />
              <span>
                <strong>Timpa semua</strong>
                <span style={{ display: "block", fontSize: 12, color: "#666" }}>
                  Semua nilai diganti sesuai isi Excel, termasuk sel kosong (nilai lama dihapus).
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="fg-form-field" style={{ marginBottom: 14 }}>
          <label htmlFor="fg-import-course" className="fg-filter-label">Mata kuliah tujuan</label>
          <select
            id="fg-import-course"
            className="fg-select"
            value={selectedCourseId}
            onChange={(e) => {
              setSelectedCourseId(e.target.value)
              setResultMsg("")
            }}
          >
            {courseOptions.map((c) => (
              <option key={c.idkuliah} value={String(c.idkuliah)}>
                {c.matkul} ({c.tahun}){c.hasFinalGrades ? ", sudah ada nilai" : ""}
              </option>
            ))}
          </select>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              color: "#666",
              marginTop: 4,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={onlyUnused}
              onChange={(e) => {
                const next = e.target.checked
                setOnlyUnused(next)
                const nextList = next ? unusedCourses : allCourses
                if (!nextList.some((c) => String(c.idkuliah) === selectedCourseId)) {
                  setSelectedCourseId(nextList[0] ? String(nextList[0].idkuliah) : "")
                }
              }}
            />
            <span>
              Hanya mata kuliah yang belum punya nilai akhir ({unusedCourses.length})
            </span>
          </label>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            padding: "12px 14px",
            background: "#faf9f6",
            border: "0.5px solid rgba(0,0,0,0.08)",
            borderRadius: 8,
            marginBottom: 14,
            flexWrap: "wrap",
          }}
        >
          <div style={{ fontSize: 12.5, color: "#555" }}>
            Belum punya format Excel? Unduh template sesuai mata kuliah terpilih.
          </div>
          <button
            type="button"
            className="fg-btn-sm"
            onClick={handleDownloadTemplate}
            disabled={!activeCourse}
          >
            Unduh templat
          </button>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            const dropped = e.dataTransfer.files?.[0]
            if (dropped) handleFileChange(dropped)
          }}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: "1.5px dashed rgba(0,0,0,0.2)",
            borderRadius: 10,
            padding: "24px 16px",
            textAlign: "center",
            cursor: "pointer",
            background: "#fcfbf9",
            marginBottom: 14,
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleFileChange(f)
              e.target.value = ""
            }}
          />
          <div style={{ fontSize: 13.5, fontWeight: 500, color: "#111" }}>
            {parsing
              ? "Membaca file Excel..."
              : summary
                ? `File terpilih: ${summary.fileName}`
                : "Klik atau seret file .xlsx / .xls / .csv ke sini"}
          </div>
          <div style={{ fontSize: 12, color: "#636363", marginTop: 4 }}>
            Kolom: NRP, Nama Mahasiswa, Tugas UTS, UTS, Tugas UAS, UAS, Final Grade (Opsional)
          </div>
        </div>

        {summary && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12.5, color: "#444", marginBottom: 8 }}>
              Total baris: <strong>{summary.totalRows}</strong> · Valid:{" "}
              <strong style={{ color: "#1f6b45" }}>{summary.validCount}</strong> · Bermasalah:{" "}
              <strong style={{ color: "#b42318" }}>{summary.errorCount}</strong>
              {mode === "fill_empty" && preview && (
                <>
                  {" "}· Mahasiswa baru: <strong>{preview.newRows}</strong> · Nilai kosong yang
                  diisi: <strong style={{ color: "#1f6b45" }}>{preview.filledCells}</strong>
                </>
              )}
            </div>
            {mode === "fill_empty" && (
              <div style={{ fontSize: 11.5, color: "#666", marginBottom: 8 }}>
                <span style={{ background: "#d9f2e3", padding: "1px 6px", borderRadius: 4 }}>hijau</span>{" "}
                = akan diisi ·{" "}
                <span style={{ color: "#999" }}>abu-abu</span> = sudah ada, tidak diubah
              </div>
            )}

            {summary.rows.length > 0 && (
              <div style={{ maxHeight: 220, overflowY: "auto", border: "0.5px solid rgba(0,0,0,0.08)", borderRadius: 8 }}>
                <table className="fg-table">
                  <thead>
                    <tr>
                      <th>Baris</th>
                      <th>NRP</th>
                      <th className="num">T. UTS</th>
                      <th className="num">UTS</th>
                      <th className="num">T. UAS</th>
                      <th className="num">UAS</th>
                      <th className="num">Final</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(preview?.rows ?? []).slice(0, 50).map(({ row: r, cells, status, fills }) => {
                      const cellStyle = (state: CellState) =>
                        mode !== "fill_empty"
                          ? undefined
                          : state === "fill" || state === "new"
                            ? { background: "#d9f2e3" }
                            : state === "keep"
                              ? { color: "#999" }
                              : undefined
                      const fmt = (key: GradeKey, emptyLabel = "—") => {
                        const v = mode === "fill_empty" ? cells[key].value : r[key]
                        return v ?? emptyLabel
                      }
                      const statusText = !r.isValid
                        ? r.errors.join(", ")
                        : mode !== "fill_empty"
                          ? "Siap"
                          : status === "baru"
                            ? "Mahasiswa baru"
                            : status === "isi"
                              ? `Isi ${fills} nilai`
                              : "Tidak ada perubahan"
                      return (
                        <tr key={r.rowIndex}>
                          <td className="muted">{r.rowIndex}</td>
                          <td className="mono">{r.nrp || "—"}</td>
                          {GRADE_KEYS.map(({ key }) => (
                            <td key={key} className="num" style={cellStyle(cells[key].state)}>
                              {fmt(key, key === "final_grade" ? "Auto" : "—")}
                            </td>
                          ))}
                          <td
                            style={{
                              fontSize: 11.5,
                              color: !r.isValid
                                ? "#b42318"
                                : mode === "fill_empty" && status === "tetap"
                                  ? "#999"
                                  : "#1f6b45",
                            }}
                          >
                            {statusText}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="fg-modal-footer">
          <button
            type="button"
            className="fg-btn-cancel"
            disabled={saving}
            onClick={onClose}
          >
            {resultMsg ? "Tutup" : "Batal"}
          </button>
          <button
            type="button"
            className="fg-btn-save"
            disabled={saving || !summary || submitCount === 0 || !selectedCourseId}
            onClick={handleSubmit}
          >
            {saving
              ? "Mengimpor..."
              : mode === "fill_empty"
                ? `Isi Nilai (${submitCount} Mahasiswa)`
                : `Import ${submitCount} Data`}
          </button>
        </div>
      </div>
    </div>
  )
}
