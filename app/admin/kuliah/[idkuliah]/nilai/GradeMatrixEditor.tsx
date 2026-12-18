"use client"

import { useState, useMemo, useRef } from "react"
import AnswerKeyModal from "@/app/src/components/AnswerKeyModal"
import { confirmDialog } from "@/app/src/components/ConfirmDialog"
import CourseGradeAnalysis from "./CourseGradeAnalysis"
import ExcelGradeImportModal from "./ExcelGradeImportModal"
import { downloadGradeTemplateBrowser, exportGradesToExcelBrowser } from "@/app/src/lib/excelGradeUtils"

interface Criteria {
  judulkriteria: string
  kriteria: string
  bobot: number
}

interface StudentGradeItem {
  idnilai: number
  grade: number | null
  bobot: number
  kriteria?: string | null
}

interface StudentRow {
  nrp: string
  nama: string
  email: string
  grades: Record<string, StudentGradeItem>
}

interface GradeMatrixEditorProps {
  idkuliah: number
  matkul: string
  tahun?: string
  kunci_jawaban?: string | null
  is_published?: boolean
  criteriaList: Criteria[]
  initialStudents: StudentRow[]
}

export default function GradeMatrixEditor({
  idkuliah,
  matkul,
  tahun = "",
  kunci_jawaban,
  is_published = false,
  criteriaList,
  initialStudents,
}: GradeMatrixEditorProps) {
  const [showAnswerKeyModal, setShowAnswerKeyModal] = useState(false)
  const [published, setPublished] = useState(is_published)
  const [togglingPublish, setTogglingPublish] = useState(false)

  // State for all grades: Record<idnilai, string | number>
  const [gradesMap, setGradesMap] = useState<Record<number, string | number>>(() => {
    const map: Record<number, string | number> = {}
    for (const st of initialStudents) {
      for (const crit of criteriaList) {
        const item = st.grades[crit.judulkriteria]
        if (item) {
          map[item.idnilai] = item.grade !== null ? item.grade : ""
        }
      }
    }
    return map
  })

  // State for all criteria comments / custom rubrics: Record<idnilai, string>
  const [commentsMap, setCommentsMap] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {}
    for (const st of initialStudents) {
      for (const crit of criteriaList) {
        const item = st.grades[crit.judulkriteria]
        if (item) {
          map[item.idnilai] = item.kriteria ?? crit.kriteria ?? ""
        }
      }
    }
    return map
  })

  // Last-saved values, used to send only rows that were actually edited
  const savedGradesRef = useRef<Record<number, string | number>>({ ...gradesMap })
  const savedCommentsRef = useRef<Record<number, string>>({ ...commentsMap })

  const students = initialStudents
  const [viewMode, setViewMode] = useState<"single" | "table" | "analyze">("single")
  const [currentStudentIndex, setCurrentStudentIndex] = useState(0)
  const [searchTerm, setSearchTerm] = useState("")
  const [saving, setSaving] = useState(false)
  const [toastMsg, setToastMsg] = useState<{ type: "success" | "error"; text: string } | null>(null)

  // Sorting state for overview spreadsheet table
  const [tableSortCol, setTableSortCol] = useState<string>("default")
  const [tableSortDir, setTableSortDir] = useState<"asc" | "desc">("desc")

  // Modal for quick editing comment in table view
  const [tableCommentModal, setTableCommentModal] = useState<{
    idnilai: number
    studentNama: string
    studentNrp: string
    judulkriteria: string
    defaultKriteria: string
    comment: string
  } | null>(null)

  // Modal / box for adding new students
  const [showAddModal, setShowAddModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [newStudentNrps, setNewStudentNrps] = useState("")
  const [enrolling, setEnrolling] = useState(false)

  // Filter students for search dropdown or table view
  const filteredStudents = students.filter(
    (s) =>
      s.nrp.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.nama.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const currentStudent = students[currentStudentIndex] ?? null

  // Handle grade change - constrained between 0 and criteria bobot (max score)
  const handleGradeChange = (idnilai: number, maxBobot: number, val: string | number) => {
    setToastMsg(null)
    const clean = val === "" ? "" : Math.max(0, Math.min(maxBobot, parseFloat(String(val)) || 0))
    setGradesMap((prev) => ({
      ...prev,
      [idnilai]: clean,
    }))
  }

  // Handle criteria comment / rubric change for a student
  const handleCommentChange = (idnilai: number, val: string) => {
    setToastMsg(null)
    setCommentsMap((prev) => ({
      ...prev,
      [idnilai]: val,
    }))
  }

  // Calculate final grade for a student: direct sum of all criteria grades
  const calculateFinalGrade = (student: StudentRow): number | null => {
    let totalScore = 0
    let hasAnyGrade = false

    for (const crit of criteriaList) {
      const item = student.grades[crit.judulkriteria]
      if (!item) continue
      const val = gradesMap[item.idnilai]
      if (val !== "" && val !== undefined && val !== null && !isNaN(Number(val))) {
        hasAnyGrade = true
        totalScore += Number(val)
      }
    }

    if (!hasAnyGrade) return null
    return Math.round(totalScore * 100) / 100
  }

  // Check how many criteria are filled for a student
  const getFilledCriteriaCount = (student: StudentRow): number => {
    let count = 0
    for (const crit of criteriaList) {
      const item = student.grades[crit.judulkriteria]
      if (!item) continue
      const val = gradesMap[item.idnilai]
      if (val !== "" && val !== undefined && val !== null && !isNaN(Number(val))) {
        count++
      }
    }
    return count
  }

  // Sorted students for spreadsheet table view
  const sortedTableStudents = useMemo(() => {
    const list = [...filteredStudents]
    if (tableSortCol === "default") return list

    list.sort((a, b) => {
      if (tableSortCol === "nrp") {
        const cmp = a.nrp.localeCompare(b.nrp, undefined, { numeric: true })
        return tableSortDir === "asc" ? cmp : -cmp
      }
      if (tableSortCol === "nama") {
        const cmp = a.nama.localeCompare(b.nama)
        return tableSortDir === "asc" ? cmp : -cmp
      }
      if (tableSortCol === "finalGrade") {
        const aVal = calculateFinalGrade(a)
        const bVal = calculateFinalGrade(b)
        if (aVal === null && bVal === null) return 0
        if (aVal === null) return 1
        if (bVal === null) return -1
        return tableSortDir === "asc" ? aVal - bVal : bVal - aVal
      }

      // Sort by specific criteria column
      const aItem = a.grades[tableSortCol]
      const bItem = b.grades[tableSortCol]
      const aRaw = aItem ? gradesMap[aItem.idnilai] : null
      const bRaw = bItem ? gradesMap[bItem.idnilai] : null
      const aVal =
        aRaw !== "" && aRaw !== undefined && aRaw !== null && !isNaN(Number(aRaw))
          ? Number(aRaw)
          : null
      const bVal =
        bRaw !== "" && bRaw !== undefined && bRaw !== null && !isNaN(Number(bRaw))
          ? Number(bRaw)
          : null
      if (aVal === null && bVal === null) return 0
      if (aVal === null) return 1
      if (bVal === null) return -1
      return tableSortDir === "asc" ? aVal - bVal : bVal - aVal
    })

    return list
  }, [filteredStudents, tableSortCol, tableSortDir, gradesMap])

  const handleTableSort = (colKey: string) => {
    if (tableSortCol === colKey) {
      if (tableSortDir === "desc") {
        setTableSortDir("asc")
      } else {
        setTableSortCol("default")
        setTableSortDir("desc")
      }
    } else {
      setTableSortCol(colKey)
      setTableSortDir(colKey === "nrp" || colKey === "nama" ? "asc" : "desc")
    }
  }

  // Build updates containing only edited rows (grade and/or comment changed since last save)
  const buildChangedUpdates = (ids: number[]) => {
    const updates: Array<{ idnilai: number; grade?: number | null; kriteria?: string }> = []
    for (const idnilai of ids) {
      const cur = gradesMap[idnilai]
      const gradeChanged = String(cur ?? "") !== String(savedGradesRef.current[idnilai] ?? "")
      const comment = commentsMap[idnilai]
      const commentChanged =
        comment !== undefined && comment !== (savedCommentsRef.current[idnilai] ?? "")
      if (!gradeChanged && !commentChanged) continue
      const u: { idnilai: number; grade?: number | null; kriteria?: string } = { idnilai }
      if (gradeChanged) u.grade = cur === "" || cur === undefined || cur === null ? null : Number(cur)
      if (commentChanged) u.kriteria = comment
      updates.push(u)
    }
    return updates
  }

  const markSaved = (ids: number[]) => {
    for (const idnilai of ids) {
      savedGradesRef.current[idnilai] = gradesMap[idnilai]
      if (commentsMap[idnilai] !== undefined) savedCommentsRef.current[idnilai] = commentsMap[idnilai]
    }
  }

  // Save grades and comments for a specific student (only rows that changed)
  const handleSaveStudent = async (student: StudentRow | null, showToast = true): Promise<boolean> => {
    if (!student) return true
    setSaving(true)
    if (showToast) setToastMsg(null)

    const ids: number[] = []
    for (const crit of criteriaList) {
      const item = student.grades[crit.judulkriteria]
      if (item) ids.push(item.idnilai)
    }
    const updates = buildChangedUpdates(ids)

    if (updates.length === 0) {
      if (showToast) setToastMsg({ type: "success", text: `Tidak ada perubahan untuk ${student.nama}.` })
      setSaving(false)
      return true
    }

    try {
      const res = await fetch(`/api/admin/kuliah/${idkuliah}/nilai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Gagal menyimpan nilai")
      }

      markSaved(updates.map((u) => u.idnilai))
      if (showToast) {
        setToastMsg({ type: "success", text: `Nilai & catatan komentar untuk ${student.nama} berhasil disimpan!` })
      }
      return true
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan."
      setToastMsg({ type: "error", text: msg })
      return false
    } finally {
      setSaving(false)
    }
  }

  // Save all grades and comments across all students
  const handleSaveAll = async (showToast = true): Promise<boolean> => {
    setSaving(true)
    if (showToast) setToastMsg(null)

    const updates = buildChangedUpdates(Object.keys(gradesMap).map((k) => parseInt(k, 10)))

    if (updates.length === 0) {
      if (showToast) setToastMsg({ type: "success", text: "Tidak ada perubahan untuk disimpan." })
      setSaving(false)
      return true
    }

    try {
      const res = await fetch(`/api/admin/kuliah/${idkuliah}/nilai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Gagal menyimpan nilai")
      }

      markSaved(updates.map((u) => u.idnilai))
      if (showToast) {
        setToastMsg({ type: "success", text: `${updates.length} perubahan nilai/komentar berhasil disimpan ke database!` })
      }
      return true
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan."
      setToastMsg({ type: "error", text: msg })
      return false
    } finally {
      setSaving(false)
    }
  }

  // Toggle publish status for this course
  const handleTogglePublish = async () => {
    const confirmed = await confirmDialog(
      published
        ? {
            title: "Tarik publikasi nilai?",
            message: `Nilai "${matkul}" akan disembunyikan.\n\nMahasiswa tidak akan dapat melihat nilai mereka sampai dipublikasikan kembali.`,
            confirmText: "Tarik publikasi",
            danger: true,
          }
        : {
            title: "Publikasikan nilai?",
            message: `Nilai "${matkul}" akan dipublikasikan.\n\nMahasiswa yang terdaftar akan dapat langsung melihat rincian nilai dan nilai akhir mereka.`,
            confirmText: "Publikasikan",
          }
    )
    if (!confirmed) return

    setTogglingPublish(true)
    setToastMsg(null)
    try {
      const res = await fetch(`/api/admin/kuliah/${idkuliah}/publish`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: !published }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Gagal mengubah status publikasi")
      }
      const data = await res.json()
      setPublished(data.is_published)
      setToastMsg({
        type: "success",
        text: data.message || "Status publikasi nilai berhasil diperbarui.",
      })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mengubah status publikasi"
      setToastMsg({ type: "error", text: msg })
    } finally {
      setTogglingPublish(false)
    }
  }

  // Switch student from sidebar with auto-save of current student
  const handleSelectStudent = async (newIndex: number) => {
    if (newIndex === currentStudentIndex) return
    if (currentStudent) {
      await handleSaveStudent(currentStudent, false)
    }
    setCurrentStudentIndex(newIndex)
  }

  // Previous student with auto-save
  const handlePrevStudent = async () => {
    if (currentStudentIndex > 0) {
      if (currentStudent) {
        await handleSaveStudent(currentStudent, false)
      }
      setCurrentStudentIndex(currentStudentIndex - 1)
    }
  }

  // Save & proceed to next student
  const handleSaveAndNext = async () => {
    if (!currentStudent) return
    const success = await handleSaveStudent(currentStudent, false)
    if (!success) {
      setToastMsg({ type: "error", text: `Gagal menyimpan nilai untuk ${currentStudent.nama}. Silakan periksa koneksi.` })
      return
    }
    if (currentStudentIndex < students.length - 1) {
      setCurrentStudentIndex(currentStudentIndex + 1)
      setToastMsg({ type: "success", text: `Nilai & komentar untuk ${currentStudent.nama} berhasil disimpan! Melanjutkan ke mahasiswa berikutnya.` })
    } else {
      setToastMsg({ type: "success", text: `Nilai & komentar untuk ${currentStudent.nama} berhasil disimpan! Anda telah berada di mahasiswa terakhir.` })
    }
  }

  // Enroll new students
  const handleEnrollStudents = async () => {
    if (!newStudentNrps.trim()) return
    setEnrolling(true)
    setToastMsg(null)

    try {
      const res = await fetch(`/api/admin/kuliah/${idkuliah}/nilai`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nrps: newStudentNrps }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Gagal mendaftarkan mahasiswa")

      setToastMsg({ type: "success", text: data.message || "Mahasiswa berhasil ditambahkan!" })
      setShowAddModal(false)
      setNewStudentNrps("")

      setTimeout(() => {
        window.location.reload()
      }, 1000)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal mendaftarkan mahasiswa."
      setToastMsg({ type: "error", text: msg })
    } finally {
      setEnrolling(false)
    }
  }

  // Handler ketika dosen memilih "Terapkan ke Matriks Nilai" dari modal import Excel
  const handleApplyImportedGrades = async (
    updates: { idnilai: number; grade: number | null; kriteria?: string | null }[],
    newNrps: string[]
  ) => {
    // 1. Terapkan nilai & deskripsi rubrik ke gradesMap dan commentsMap di editor draft
    const updatedGradesMap: Record<number, string | number> = {}
    const updatedCommentsMap: Record<number, string> = {}
    for (const u of updates) {
      updatedGradesMap[u.idnilai] = u.grade !== null ? u.grade : ""
      if (u.kriteria !== undefined && u.kriteria !== null) {
        updatedCommentsMap[u.idnilai] = u.kriteria
      }
    }
    setGradesMap((prev) => ({ ...prev, ...updatedGradesMap }))
    setCommentsMap((prev) => ({ ...prev, ...updatedCommentsMap }))

    // 2. Jika ada mahasiswa baru yang ingin didaftarkan
    if (newNrps.length > 0) {
      try {
        const res = await fetch(`/api/admin/kuliah/${idkuliah}/nilai`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nrps: newNrps }),
        })
        if (res.ok) {
          setToastMsg({
            type: "success",
            text: `${updates.length} nilai & deskripsi berhasil diterapkan ke editor, dan ${newNrps.length} mahasiswa baru didaftarkan. Halaman akan dimuat ulang.`,
          })
          setTimeout(() => window.location.reload(), 1200)
          return
        }
      } catch (e) {
        console.error("Gagal mendaftarkan mahasiswa baru:", e)
      }
    }

    setToastMsg({
      type: "success",
      text: `${updates.length} nilai & deskripsi rubrik berhasil diterapkan ke matriks editor. Klik "💾 Simpan Semua Nilai & Catatan" untuk menyimpan permanen ke database.`,
    })
  }

  // Handler ketika dosen memilih "Import & Langsung Simpan" ke database
  const handleDirectSaveImportedGrades = async (
    updates: { idnilai: number; grade: number | null; kriteria?: string | null }[],
    newNrps: string[]
  ): Promise<boolean> => {
    // 1. Daftarkan mahasiswa baru terlebih dahulu jika ada
    if (newNrps.length > 0) {
      const resEnroll = await fetch(`/api/admin/kuliah/${idkuliah}/nilai`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nrps: newNrps }),
      })
      if (!resEnroll.ok) {
        const d = await resEnroll.json()
        throw new Error(d.error || "Gagal mendaftarkan mahasiswa baru")
      }
    }

    // 2. Simpan nilai & deskripsi ke database
    if (updates.length > 0) {
      const resSave = await fetch(`/api/admin/kuliah/${idkuliah}/nilai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      })
      const d = await resSave.json()
      if (!resSave.ok) throw new Error(d.error || "Gagal menyimpan nilai")

      // Update state lokal & saved ref
      const newGrades: Record<number, string | number> = {}
      const newComments: Record<number, string> = {}
      for (const u of updates) {
        newGrades[u.idnilai] = u.grade !== null ? u.grade : ""
        if (u.kriteria !== undefined && u.kriteria !== null) {
          newComments[u.idnilai] = u.kriteria
        }
      }
      setGradesMap((prev) => ({ ...prev, ...newGrades }))
      setCommentsMap((prev) => ({ ...prev, ...newComments }))
      savedGradesRef.current = { ...savedGradesRef.current, ...newGrades }
      savedCommentsRef.current = { ...savedCommentsRef.current, ...newComments }
    }

    setToastMsg({
      type: "success",
      text: `Berhasil mengimpor ${updates.length} nilai & deskripsi rubrik dari Excel dan menyimpannya ke database!`,
    })

    if (newNrps.length > 0) {
      setTimeout(() => window.location.reload(), 1000)
    }

    return true
  }

  // Overall grading progress calculation
  const totalGradedStudents = students.filter(
    (s) => getFilledCriteriaCount(s) === criteriaList.length
  ).length

  return (
    <>
      <style>{`
        .gm-container { display: flex; flex-direction: column; gap: 20px; }

        /* Top Toolbar */
        .gm-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 12px;
          padding: 14px 20px;
        }

        .gm-view-toggle {
          display: flex;
          align-items: center;
          background: #f4f3ef;
          padding: 3px;
          border-radius: 8px;
          border: 0.5px solid rgba(0,0,0,0.08);
        }
        .gm-toggle-btn {
          font-family: inherit;
          font-size: 12px;
          font-weight: 500;
          padding: 6px 14px;
          border-radius: 6px;
          border: none;
          background: transparent;
          color: #666;
          cursor: pointer;
          transition: all 0.15s;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .gm-toggle-btn.active {
          background: #fff;
          color: #111;
          font-weight: 600;
          box-shadow: 0 1px 3px rgba(0,0,0,0.08);
        }

        .gm-btn {
          font-family: inherit;
          font-size: 13px;
          font-weight: 600;
          padding: 8px 16px;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.15s;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: none;
        }
        .gm-btn.primary { background: #111; color: #fff; }
        .gm-btn.primary:hover:not(:disabled) { background: #333; }
        .gm-btn.primary:disabled { opacity: 0.5; cursor: not-allowed; }
        .gm-btn.secondary { background: #f4f3ef; color: #111; border: 0.5px solid rgba(0,0,0,0.12); }
        .gm-btn.secondary:hover { background: #e8e6e0; }

        /* SINGLE VIEW LAYOUT */
        .gm-single-layout {
          display: grid;
          grid-template-columns: 310px 1fr;
          gap: 20px;
          align-items: start;
        }

        /* Sidebar */
        .gm-student-sidebar {
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 12px;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          max-height: calc(100vh - 180px);
          overflow-y: auto;
          position: sticky;
          top: 80px;
        }

        .gm-search-input {
          width: 100%;
          padding: 8px 12px;
          font-family: inherit;
          font-size: 12px;
          border: 0.5px solid rgba(0,0,0,0.15);
          border-radius: 6px;
          outline: none;
          box-sizing: border-box;
          background: #fafaf8;
        }
        .gm-search-input:focus { border-color: #111; background: #fff; }

        .gm-student-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 12px;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.15s;
          border: 0.5px solid transparent;
          text-align: left;
          width: 100%;
          background: none;
          font-family: inherit;
        }
        .gm-student-item:hover { background: #f7f6f2; }
        .gm-student-item.active {
          background: #f0faf5;
          border-color: #a8d8bc;
        }

        .gm-item-name { font-size: 13px; font-weight: 600; color: #111; }
        .gm-item-nrp { font-size: 11px; color: #636363; font-family: monospace; }
        .gm-item-grade {
          font-size: 12px;
          font-weight: 700;
          font-family: monospace;
          color: #1f6b45;
          background: #fff;
          padding: 2px 6px;
          border-radius: 4px;
          border: 0.5px solid #a8d8bc;
        }
        .gm-item-pending { font-size: 11px; color: #6b6b6b; }

        /* Main Single Student Canvas */
        .gm-student-canvas { display: flex; flex-direction: column; gap: 16px; }

        /* Student Hero Banner */
        .gm-student-hero {
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 12px;
          padding: 20px 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }
        .gm-hero-left { display: flex; align-items: center; gap: 14px; }
        .gm-hero-avatar {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          background: #141414;
          color: #fff;
          font-size: 17px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .gm-hero-name { font-size: 18px; font-weight: 600; color: #111; }
        .gm-hero-meta { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #636363; margin-top: 2px; }
        .gm-hero-nrp { font-family: monospace; font-weight: 600; color: #444; }

        .gm-hero-score-badge {
          background: #fdfdfc;
          border: 0.5px solid rgba(0,0,0,0.12);
          border-radius: 10px;
          padding: 12px 18px;
          text-align: right;
        }
        .gm-hero-score-label { font-size: 11px; text-transform: uppercase; color: #636363; font-weight: 600; letter-spacing: 0.05em; }
        .gm-hero-score-val { font-size: 26px; font-weight: 700; color: #1f6b45; font-family: monospace; }

        /* Criteria Rubric Cards */
        .gm-criteria-cards { display: flex; flex-direction: column; gap: 14px; }
        .gm-crit-card {
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 12px;
          padding: 20px 24px;
          display: flex;
          flex-direction: column;
          gap: 14px;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .gm-crit-card:hover { border-color: rgba(0,0,0,0.18); box-shadow: 0 2px 8px rgba(0,0,0,0.03); }

        .gm-crit-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }
        .gm-crit-header-left { display: flex; align-items: center; gap: 10px; }
        .gm-crit-badge-num {
          font-size: 11px;
          font-weight: 600;
          color: #5f5f5f;
          background: #f4f3ef;
          padding: 2px 8px;
          border-radius: 4px;
        }
        .gm-crit-judul { font-size: 16px; font-weight: 600; color: #111; }
        .gm-crit-max-badge {
          font-size: 12px;
          color: #1f6b45;
          background: #edf8f2;
          border: 0.5px solid #a8d8bc;
          border-radius: 6px;
          padding: 3px 10px;
          font-weight: 500;
        }

        .gm-crit-rubrik-box {
          background: #fafaf8;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 8px;
          padding: 12px 16px;
          font-size: 13px;
          color: #333;
          line-height: 1.5;
        }

        .gm-crit-comment-textarea {
          width: 100%;
          font-family: inherit;
          font-size: 13px;
          padding: 8px 10px;
          border: 0.5px solid rgba(0,0,0,0.18);
          border-radius: 6px;
          background: #fff;
          color: #111;
          outline: none;
          box-sizing: border-box;
          line-height: 1.4;
          resize: vertical;
          transition: border-color 0.15s;
        }
        .gm-crit-comment-textarea:focus {
          border-color: #111;
          box-shadow: 0 0 0 2px rgba(0,0,0,0.06);
        }

        .gm-crit-input-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          padding-top: 6px;
          border-top: 0.5px solid rgba(0,0,0,0.06);
        }

        .gm-crit-presets { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
        .gm-crit-preset-btn {
          font-family: inherit;
          font-size: 11px;
          font-weight: 500;
          color: #555;
          background: #f4f3ef;
          border: 0.5px solid rgba(0,0,0,0.1);
          border-radius: 5px;
          padding: 4px 8px;
          cursor: pointer;
          transition: all 0.12s;
        }
        .gm-crit-preset-btn:hover { background: #111; color: #fff; border-color: #111; }

        .gm-crit-input-group {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .gm-crit-number-input {
          width: 90px;
          padding: 8px 10px;
          font-family: monospace;
          font-size: 16px;
          font-weight: 700;
          text-align: center;
          border: 1px solid rgba(0,0,0,0.2);
          border-radius: 8px;
          background: #fff;
          color: #111;
          outline: none;
          transition: all 0.15s;
        }
        .gm-crit-number-input:focus {
          border-color: #111;
          box-shadow: 0 0 0 3px rgba(0,0,0,0.08);
        }

        /* Bottom Student Navigation Bar */
        .gm-bottom-nav {
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 12px;
          padding: 16px 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          position: sticky;
          bottom: 20px;
          box-shadow: 0 4px 16px rgba(0,0,0,0.08);
        }

        /* TABLE VIEW STYLES */
        .gm-table-wrap {
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 12px;
          overflow-x: auto;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
        }
        .gm-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .gm-th {
          background: #f9f8f5;
          padding: 12px 14px;
          text-align: left;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #5f5f5f;
          border-bottom: 1px solid rgba(0,0,0,0.08);
          white-space: nowrap;
        }
        .gm-th.sortable {
          cursor: pointer;
          user-select: none;
          transition: background 0.15s, color 0.15s;
        }
        .gm-th.sortable:hover {
          background: #edeae2;
          color: #111;
        }
        .gm-th.active-sort {
          background: #e8e4da;
          color: #111;
        }
        .gm-th-sort-icon {
          display: inline-block;
          margin-left: 4px;
          font-size: 11px;
          color: #636363;
        }
        .gm-td { padding: 10px 14px; border-bottom: 0.5px solid rgba(0,0,0,0.04); vertical-align: middle; }
        .gm-tr:hover { background: #fafaf8; }
        .gm-tr:last-child .gm-td { border-bottom: none; }

        .gm-cell-flex {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }

        .gm-input-grade-table {
          width: 58px;
          padding: 6px 6px;
          font-family: monospace;
          font-size: 13px;
          font-weight: 600;
          text-align: center;
          border: 0.5px solid rgba(0,0,0,0.18);
          border-radius: 6px;
          background: #fafaf8;
          color: #111;
          outline: none;
        }
        .gm-input-grade-table:focus { border-color: #111; background: #fff; }

        .gm-cell-comment-btn {
          background: none;
          border: 0.5px solid rgba(0,0,0,0.12);
          border-radius: 5px;
          padding: 4px 6px;
          font-size: 12px;
          cursor: pointer;
          color: #636363;
          transition: all 0.15s;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .gm-cell-comment-btn:hover {
          background: #f0ede8;
          color: #111;
          border-color: rgba(0,0,0,0.3);
        }
        .gm-cell-comment-btn.has-custom {
          background: #edf8f2;
          color: #1f6b45;
          border-color: #a8d8bc;
          font-weight: 600;
        }

        .gm-badge-grade {
          font-family: monospace;
          font-size: 13px;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: 20px;
          display: inline-block;
        }
        .gm-badge-grade.high { background: #f0faf5; color: #1f6b45; border: 0.5px solid #a8d8bc; }
        .gm-badge-grade.mid  { background: #fdf8ee; color: #8a6200; border: 0.5px solid #e8d08a; }
        .gm-badge-grade.low  { background: #fff1f1; color: #b02020; border: 0.5px solid #f8b4b4; }
        .gm-badge-grade.none { color: #6b6b6b; font-weight: 400; }

        .gm-toast { padding: 12px 18px; border-radius: 8px; font-size: 13px; display: flex; align-items: center; gap: 8px; }
        .gm-toast.success { background: #f0faf5; color: #1f6b45; border: 0.5px solid #a8d8bc; }
        .gm-toast.error   { background: #fdf2f2; color: #b91c1c; border: 0.5px solid #f8b4b4; }

        /* Modal */
        .gm-modal-overlay {
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100;
          padding: 20px;
        }
        .gm-modal {
          background: #fff;
          border-radius: 14px;
          padding: 24px 28px;
          width: 100%;
          max-width: 520px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.15);
        }

        /* Left Sidebar Kunci Jawaban Card */
        .gm-sidebar-key-card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          width: 100%;
          padding: 10px 14px;
          background: #fffbeb;
          border: 1px solid #fde68a;
          border-radius: 9px;
          color: #92400e;
          font-family: inherit;
          cursor: pointer;
          transition: all 0.15s ease;
          box-shadow: 0 1px 3px rgba(146, 64, 14, 0.06);
          text-align: left;
        }
        .gm-sidebar-key-card:hover {
          background: #fef3c7;
          border-color: #f59e0b;
          color: #78350f;
          transform: translateY(-1px);
          box-shadow: 0 3px 8px rgba(146, 64, 14, 0.12);
        }
        .gm-sidebar-key-left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .gm-sidebar-key-icon {
          font-size: 17px;
          line-height: 1;
          flex-shrink: 0;
        }
        .gm-sidebar-key-title {
          font-size: 13px;
          font-weight: 600;
          color: #92400e;
          line-height: 1.2;
        }
        .gm-sidebar-key-sub {
          font-size: 11px;
          color: #b45309;
          margin-top: 2px;
          font-weight: 400;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .gm-sidebar-key-badge {
          font-size: 11px;
          font-weight: 600;
          background: #fff;
          color: #92400e;
          border: 0.5px solid #fde68a;
          padding: 2px 7px;
          border-radius: 5px;
          flex-shrink: 0;
        }

        /* Floating Left-Side Kunci Jawaban Button (Visible anywhere without scrolling) */
        .gm-floating-key-btn {
          position: fixed;
          left: 24px;
          bottom: 24px;
          z-index: 50;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 18px;
          background: #fff;
          color: #92400e;
          border: 1.5px solid #fde68a;
          border-radius: 9999px;
          font-family: inherit;
          font-size: 13px;
          font-weight: 600;
          box-shadow: 0 8px 24px -2px rgba(146, 64, 14, 0.16), 0 3px 8px -1px rgba(0, 0, 0, 0.08);
          cursor: pointer;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          user-select: none;
        }
        .gm-floating-key-btn:hover {
          background: #fef3c7;
          border-color: #f59e0b;
          color: #78350f;
          transform: translateY(-2px);
          box-shadow: 0 12px 28px -2px rgba(146, 64, 14, 0.24), 0 4px 10px -1px rgba(0, 0, 0, 0.1);
        }
        .gm-floating-key-btn:active {
          transform: translateY(0);
        }
        .gm-floating-key-icon {
          font-size: 16px;
          line-height: 1;
        }
        .gm-floating-key-text {
          letter-spacing: -0.01em;
        }
        .gm-floating-key-pill {
          font-size: 11px;
          text-transform: uppercase;
          background: #fef3c7;
          color: #92400e;
          border: 0.5px solid #fde68a;
          padding: 1px 6px;
          border-radius: 999px;
          font-weight: 700;
        }

        @media (max-width: 900px) {
          .gm-single-layout { grid-template-columns: 1fr; }
          .gm-student-sidebar { position: static; }
          .gm-bottom-nav { flex-direction: column; gap: 10px; }
        }

        @media (max-width: 640px) {
          .gm-floating-key-btn {
            left: 16px;
            bottom: 16px;
            padding: 8px 14px;
            font-size: 12px;
          }
        }
      `}</style>

      <div className="gm-container">
        {toastMsg && (
          <div className={`gm-toast ${toastMsg.type}`}>
            <span>{toastMsg.type === "success" ? "✓" : "⚠️"}</span>
            <span>{toastMsg.text}</span>
          </div>
        )}

        {/* Top Controls & View Mode Toggle */}
        <div className="gm-toolbar">
          <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
            {/* View Mode Toggle: Focus 1 Mahasiswa vs Tabel Rekap vs Analisis */}
            <div className="gm-view-toggle">
              <button
                type="button"
                className={`gm-toggle-btn ${viewMode === "single" ? "active" : ""}`}
                onClick={() => setViewMode("single")}
              >
                👤 Fokus 1 Mahasiswa
              </button>
              <button
                type="button"
                className={`gm-toggle-btn ${viewMode === "table" ? "active" : ""}`}
                onClick={() => setViewMode("table")}
              >
                📊 Tabel Matriks (Semua)
              </button>
              <button
                type="button"
                className={`gm-toggle-btn ${viewMode === "analyze" ? "active" : ""}`}
                onClick={() => setViewMode("analyze")}
              >
                📈 Analisis Nilai &amp; Kesulitan
              </button>
            </div>

            <button
              type="button"
              className="gm-btn secondary"
              style={{
                background: "#fef3c7",
                borderColor: "#fde68a",
                color: "#92400e",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
              onClick={() => setShowAnswerKeyModal(true)}
              title="Tampilkan Kunci Jawaban Ujian (.md)"
            >
              <span>🔑</span>
              <span>Kunci Jawaban</span>
            </button>

            <span style={{ fontSize: "12px", color: "#666" }}>
              Progress Penilaian: <strong>{totalGradedStudents}</strong> / {students.length} Mahasiswa Lengkap
            </span>

            <span
              style={{
                fontSize: "12px",
                fontWeight: 600,
                padding: "3px 10px",
                borderRadius: "20px",
                background: published ? "#ecfdf5" : "#fef3c7",
                color: published ? "#065f46" : "#92400e",
                border: published ? "0.5px solid #a7f3d0" : "0.5px solid #fde68a",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
              title={
                published
                  ? "Nilai kuliah ini telah dipublikasikan dan dapat dilihat oleh mahasiswa"
                  : "Nilai kuliah ini masih berstatus draft dan belum bisa dilihat mahasiswa"
              }
            >
              {published ? "✓ Dipublikasikan" : "🔒 Draft (Disembunyikan)"}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="gm-btn secondary"
              style={{
                background: "#f0fdf4",
                borderColor: "#bbf7d0",
                color: "#166534",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
              onClick={() =>
                downloadGradeTemplateBrowser({
                  matkul,
                  tahun,
                  criteriaList,
                  students: students.map((s) => ({
                    nrp: s.nrp,
                    nama: s.nama,
                    email: s.email,
                    grades: s.grades,
                  })),
                })
              }
              title="Unduh template Excel pengisian nilai untuk mata kuliah ini"
            >
              <span>📄</span> Unduh Template Excel
            </button>

            <button
              type="button"
              className="gm-btn secondary"
              style={{
                background: "#eff6ff",
                borderColor: "#bfdbfe",
                color: "#1d4ed8",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
              onClick={() => setShowImportModal(true)}
              title="Import nilai mahasiswa dari file Excel (.xlsx / .xls)"
            >
              <span>📥</span> Import Nilai Excel
            </button>

            <button
              type="button"
              className="gm-btn secondary"
              style={{
                background: "#f5f3ff",
                borderColor: "#ddd6fe",
                color: "#5b21b6",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
              onClick={() =>
                exportGradesToExcelBrowser({
                  matkul,
                  tahun,
                  criteriaList,
                  students: students.map((s) => {
                    const liveGrades: Record<string, { grade: number | null; kriteria?: string | null }> = {}
                    for (const crit of criteriaList) {
                      const item = s.grades[crit.judulkriteria]
                      if (!item) continue
                      const rawGrade = gradesMap[item.idnilai]
                      const parsedGrade =
                        rawGrade !== "" && rawGrade !== undefined && rawGrade !== null && !isNaN(Number(rawGrade))
                          ? Number(rawGrade)
                          : null
                      const liveComment = commentsMap[item.idnilai] ?? item.kriteria ?? crit.kriteria ?? ""
                      liveGrades[crit.judulkriteria] = {
                        grade: parsedGrade,
                        kriteria: liveComment,
                      }
                    }
                    return {
                      nrp: s.nrp,
                      nama: s.nama,
                      email: s.email,
                      grades: liveGrades,
                    }
                  }),
                })
              }
              title="Export seluruh nilai dan catatan/kriteria ke file Excel (.xlsx)"
            >
              <span>📤</span> Export Excel
            </button>

            <button
              type="button"
              className="gm-btn secondary"
              onClick={() => setShowAddModal(true)}
            >
              <span>+</span> Daftarkan Mahasiswa
            </button>
            <button
              type="button"
              className="gm-btn"
              style={{
                background: published ? "#fffbeb" : "#ecfdf5",
                borderColor: published ? "#fde68a" : "#a7f3d0",
                color: published ? "#92400e" : "#065f46",
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
              disabled={togglingPublish}
              onClick={handleTogglePublish}
              title={
                published
                  ? "Tarik publikasi nilai kuliah ini (nilai disembunyikan dari mahasiswa)"
                  : "Publikasikan nilai ke seluruh mahasiswa yang terdaftar di kuliah ini"
              }
            >
              <span>{togglingPublish ? "..." : published ? "🔒 Tarik Publikasi" : "🚀 Publikasikan Nilai"}</span>
            </button>
            <button
              type="button"
              className="gm-btn primary"
              disabled={saving || students.length === 0}
              onClick={() => handleSaveAll(true)}
            >
              {saving ? "Menyimpan..." : "💾 Simpan Semua Nilai & Catatan"}
            </button>
          </div>
        </div>

        {students.length === 0 ? (
          <div
            style={{
              background: "#fff",
              border: "0.5px dashed rgba(0,0,0,0.15)",
              borderRadius: "12px",
              padding: "60px 24px",
              textAlign: "center",
            }}
          >
            <p style={{ fontSize: "16px", fontWeight: 600, color: "#111", marginBottom: "6px" }}>
              Belum Ada Mahasiswa di Mata Kuliah Ini
            </p>
            <p style={{ fontSize: "13px", color: "#636363", marginBottom: "20px" }}>
              Daftarkan mahasiswa terlebih dahulu atau langsung import daftar mahasiswa &amp; nilainya dari file Excel.
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className="gm-btn primary"
                onClick={() => setShowAddModal(true)}
              >
                <span>+</span> Tambah Mahasiswa Manual
              </button>
              <button
                type="button"
                className="gm-btn secondary"
                style={{
                  background: "#eff6ff",
                  borderColor: "#bfdbfe",
                  color: "#1d4ed8",
                  fontWeight: 600,
                }}
                onClick={() => setShowImportModal(true)}
              >
                <span>📥</span> Import Mahasiswa &amp; Nilai dari Excel
              </button>
            </div>
          </div>
        ) : viewMode === "analyze" ? (
          /* ========================================================== */
          /* MODE 3: COURSE GRADE & ASPECT DIFFICULTY ANALYSIS MODULE   */
          /* ========================================================== */
          <CourseGradeAnalysis
            idkuliah={idkuliah}
            matkul={matkul}
            tahun={tahun}
            criteriaList={criteriaList}
            students={students}
            gradesMap={gradesMap}
            commentsMap={commentsMap}
            onSelectStudent={(originalIdx) => {
              setCurrentStudentIndex(originalIdx)
              setViewMode("single")
              window.scrollTo({ top: 0, behavior: "smooth" })
            }}
            onSwitchToTable={() => setViewMode("table")}
          />
        ) : viewMode === "single" && currentStudent ? (
          /* ========================================================== */
          /* MODE 1: SINGLE STUDENT FOCUS WITH FULL CRITERIA & COMMENT VIEW */
          /* ========================================================== */
          <div className="gm-single-layout">
            {/* Left Sidebar: Student Navigation & Jump List */}
            <aside className="gm-student-sidebar">
              {/* Kunci Jawaban Button on the Left Side */}
              <button
                type="button"
                className="gm-sidebar-key-card"
                onClick={() => setShowAnswerKeyModal(true)}
                title="Buka Kunci Jawaban Ujian (.md)"
              >
                <div className="gm-sidebar-key-left">
                  <span className="gm-sidebar-key-icon">🔑</span>
                  <div>
                    <div className="gm-sidebar-key-title">Kunci Jawaban</div>
                    <div className="gm-sidebar-key-sub">
                      {kunci_jawaban ? "Rubrik & Jawaban Ujian" : "Belum diunggah"}
                    </div>
                  </div>
                </div>
                <span className="gm-sidebar-key-badge">Buka ↗</span>
              </button>

              <div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#111", marginBottom: "4px" }}>
                  Daftar Mahasiswa ({students.length})
                </div>
                <div style={{ fontSize: "11px", color: "#636363" }}>
                  Klik nama untuk beralih mahasiswa
                </div>
              </div>

              <input
                type="text"
                placeholder="Cari nama / NRP..."
                className="gm-search-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                {filteredStudents.map((st) => {
                  const originalIndex = students.findIndex((s) => s.nrp === st.nrp)
                  const isActive = originalIndex === currentStudentIndex
                  const finalGrade = calculateFinalGrade(st)
                  const filledCount = getFilledCriteriaCount(st)

                  return (
                    <button
                      key={st.nrp}
                      type="button"
                      className={`gm-student-item ${isActive ? "active" : ""}`}
                      onClick={() => handleSelectStudent(originalIndex)}
                    >
                      <div>
                        <div className="gm-item-name">{st.nama}</div>
                        <div className="gm-item-nrp">{st.nrp}</div>
                      </div>

                      <div>
                        {finalGrade !== null ? (
                          <span className="gm-item-grade">
                            {finalGrade.toFixed(2)}
                          </span>
                        ) : (
                          <span className="gm-item-pending">
                            {filledCount}/{criteriaList.length}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </aside>

            {/* Right Main Canvas: Current Student Details, Comments & Grades */}
            <main className="gm-student-canvas">
              {/* Student Header */}
              <div className="gm-student-hero">
                <div className="gm-hero-left">
                  <div className="gm-hero-avatar">
                    {(currentStudent.nama || currentStudent.nrp).charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="gm-hero-name">{currentStudent.nama}</h2>
                    <div className="gm-hero-meta">
                      <span className="gm-hero-nrp">NRP: {currentStudent.nrp}</span>
                      <span>•</span>
                      <span>{currentStudent.email}</span>
                      <span>•</span>
                      <span>Mahasiswa #{currentStudentIndex + 1} dari {students.length}</span>
                    </div>
                  </div>
                </div>

                {/* Real-time Total Score Card */}
                {(() => {
                  const finalScore = calculateFinalGrade(currentStudent)
                  const filledCount = getFilledCriteriaCount(currentStudent)

                  return (
                    <div className="gm-hero-score-badge">
                      <div className="gm-hero-score-label">Total Nilai Akhir</div>
                      <div className="gm-hero-score-val">
                        {finalScore !== null ? finalScore.toFixed(2) : "0.00"}
                        <span style={{ fontSize: "14px", fontWeight: 500, color: "#636363" }}> / 100</span>
                      </div>
                      <div style={{ fontSize: "11px", color: "#5f5f5f", marginTop: "2px" }}>
                        {filledCount === criteriaList.length ? "✓ Semua kriteria dinilai" : `${filledCount}/${criteriaList.length} kriteria terisi`}
                      </div>
                    </div>
                  )
                })()}
              </div>

              {/* Full Criteria Rubric & Comment Cards */}
              <div className="gm-criteria-cards">
                {criteriaList.map((crit, idx) => {
                  const item = currentStudent.grades[crit.judulkriteria]
                  const currentVal = item ? gradesMap[item.idnilai] ?? "" : ""
                  const currentComment = item ? commentsMap[item.idnilai] ?? "" : crit.kriteria
                  const isCustomComment = item && currentComment !== crit.kriteria

                  return (
                    <div key={idx} className="gm-crit-card">
                      <div className="gm-crit-card-top">
                        <div className="gm-crit-header-left">
                          <span className="gm-crit-badge-num">Kriteria #{idx + 1}</span>
                          <span className="gm-crit-judul">{crit.judulkriteria}</span>
                        </div>
                        <span className="gm-crit-max-badge">
                          Nilai Maksimal: <strong>{crit.bobot} Poin</strong>
                        </span>
                      </div>

                      {/* Rubric Description & Custom Comment Box */}
                      <div className="gm-crit-rubrik-box">
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                          <label
                            htmlFor={`comment-${item?.idnilai ?? idx}`}
                            style={{ fontSize: "11px", fontWeight: 600, color: "#5f5f5f", textTransform: "uppercase", letterSpacing: "0.04em" }}
                          >
                            Deskripsi Rubrik / Komentar Penilaian:
                          </label>
                          {item && isCustomComment && (
                            <button
                              type="button"
                              style={{
                                fontSize: "11px",
                                color: "#1f6b45",
                                background: "#edf8f2",
                                border: "0.5px solid #a8d8bc",
                                borderRadius: "4px",
                                padding: "2px 8px",
                                cursor: "pointer",
                              }}
                              onClick={() => handleCommentChange(item.idnilai, crit.kriteria)}
                              title="Kembalikan ke deskripsi rubrik default mata kuliah"
                            >
                              ↺ Reset ke Rubrik Default
                            </button>
                          )}
                        </div>

                        {item ? (
                          <textarea
                            id={`comment-${item.idnilai}`}
                            rows={2}
                            className="gm-crit-comment-textarea"
                            placeholder="Tuliskan komentar atau sesuaikan rubrik penilaian untuk mahasiswa ini..."
                            value={currentComment}
                            onChange={(e) => handleCommentChange(item.idnilai, e.target.value)}
                          />
                        ) : (
                          <p style={{ fontSize: "13px", color: "#636363" }}>{crit.kriteria || "Tidak ada deskripsi."}</p>
                        )}
                      </div>

                      {/* Input Row & Quick Presets */}
                      <div className="gm-crit-input-row">
                        {/* Quick Preset Buttons */}
                        <div className="gm-crit-presets">
                          <span style={{ fontSize: "11px", color: "#636363", marginRight: "4px" }}>Preset Nilai:</span>
                          <button
                            type="button"
                            className="gm-crit-preset-btn"
                            onClick={() => item && handleGradeChange(item.idnilai, crit.bobot, 0)}
                          >
                            0 Poin
                          </button>
                          <button
                            type="button"
                            className="gm-crit-preset-btn"
                            onClick={() => item && handleGradeChange(item.idnilai, crit.bobot, Math.round(crit.bobot * 0.5))}
                          >
                            50% ({Math.round(crit.bobot * 0.5)})
                          </button>
                          <button
                            type="button"
                            className="gm-crit-preset-btn"
                            onClick={() => item && handleGradeChange(item.idnilai, crit.bobot, Math.round(crit.bobot * 0.75))}
                          >
                            75% ({Math.round(crit.bobot * 0.75)})
                          </button>
                          <button
                            type="button"
                            className="gm-crit-preset-btn"
                            onClick={() => item && handleGradeChange(item.idnilai, crit.bobot, Math.round(crit.bobot * 0.85))}
                          >
                            85% ({Math.round(crit.bobot * 0.85)})
                          </button>
                          <button
                            type="button"
                            className="gm-crit-preset-btn"
                            style={{ background: "#eef8f2", color: "#1f6b45", fontWeight: 600 }}
                            onClick={() => item && handleGradeChange(item.idnilai, crit.bobot, crit.bobot)}
                          >
                            Max ({crit.bobot} Poin)
                          </button>
                        </div>

                        {/* Number Input Box */}
                        <div className="gm-crit-input-group">
                          <label style={{ fontSize: "12px", fontWeight: 600, color: "#444" }}>
                            Beri Nilai:
                          </label>
                          {item ? (
                            <input
                              type="number"
                              min="0"
                              max={crit.bobot}
                              step="any"
                              className="gm-crit-number-input"
                              placeholder="0"
                              title={`Nilai maksimal adalah ${crit.bobot}`}
                              value={currentVal}
                              onChange={(e) => handleGradeChange(item.idnilai, crit.bobot, e.target.value)}
                            />
                          ) : (
                            <span style={{ color: "#6b6b6b" }}>—</span>
                          )}
                          <span style={{ fontSize: "13px", fontWeight: 600, color: "#5f5f5f" }}>
                            / {crit.bobot} Poin
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Bottom Sticky Student Navigation Bar */}
              <div className="gm-bottom-nav">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button
                    type="button"
                    className="gm-btn secondary"
                    disabled={currentStudentIndex === 0 || saving}
                    onClick={handlePrevStudent}
                  >
                    ← Mahasiswa Sebelumnya
                  </button>

                  <button
                    type="button"
                    className="gm-btn secondary"
                    style={{
                      background: "#fffbeb",
                      borderColor: "#fde68a",
                      color: "#92400e",
                      fontWeight: 600,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                    onClick={() => setShowAnswerKeyModal(true)}
                    title="Buka Kunci Jawaban Ujian (.md)"
                  >
                    <span>🔑</span>
                    <span>Kunci Jawaban</span>
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button
                    type="button"
                    className="gm-btn secondary"
                    disabled={saving}
                    onClick={() => handleSaveStudent(currentStudent, true)}
                  >
                    {saving ? "Menyimpan..." : "💾 Simpan Saat Ini"}
                  </button>

                  <button
                    type="button"
                    className="gm-btn primary"
                    disabled={saving}
                    onClick={handleSaveAndNext}
                  >
                    {saving
                      ? "Menyimpan..."
                      : currentStudentIndex === students.length - 1
                      ? "💾 Simpan Nilai (Mahasiswa Terakhir)"
                      : "Simpan & Mahasiswa Berikutnya →"}
                  </button>
                </div>
              </div>
            </main>
          </div>
        ) : (
          /* ========================================================== */
          /* MODE 2: OVERVIEW SPREADSHEET TABLE (ALL STUDENTS)          */
          /* ========================================================== */
          <div className="gm-table-wrap">
            {tableSortCol !== "default" && (
              <div
                style={{
                  padding: "8px 16px",
                  background: "#fdf8ee",
                  borderBottom: "1px solid #fde68a",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "12px",
                  color: "#92400e",
                }}
              >
                <span>
                  Diurutkan berdasarkan:{" "}
                  <strong>
                    {tableSortCol === "finalGrade"
                      ? "Nilai Akhir"
                      : tableSortCol === "nrp"
                      ? "NRP"
                      : tableSortCol === "nama"
                      ? "Nama Mahasiswa"
                      : tableSortCol}
                  </strong>{" "}
                  ({tableSortDir === "desc" ? "Tertinggi / Z-A" : "Terendah / A-Z"})
                </span>
                <button
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    color: "#b45309",
                    fontWeight: 600,
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                  onClick={() => {
                    setTableSortCol("default")
                    setTableSortDir("desc")
                  }}
                >
                  Reset Urutan Asli
                </button>
              </div>
            )}
            <table className="gm-table">
              <thead>
                <tr>
                  <th
                    className={`gm-th sortable ${tableSortCol === "default" ? "active-sort" : ""}`}
                    style={{ width: "40px" }}
                    onClick={() => handleTableSort("default")}
                    title="Klik untuk urutan asli default"
                  >
                    #
                  </th>
                  <th
                    className={`gm-th sortable ${tableSortCol === "nrp" ? "active-sort" : ""}`}
                    style={{ minWidth: "130px" }}
                    onClick={() => handleTableSort("nrp")}
                    title="Klik untuk mengurutkan berdasarkan NRP"
                  >
                    NRP{" "}
                    <span className="gm-th-sort-icon">
                      {tableSortCol === "nrp" ? (tableSortDir === "asc" ? "▲" : "▼") : "⇅"}
                    </span>
                  </th>
                  <th
                    className={`gm-th sortable ${tableSortCol === "nama" ? "active-sort" : ""}`}
                    style={{ minWidth: "200px" }}
                    onClick={() => handleTableSort("nama")}
                    title="Klik untuk mengurutkan berdasarkan Nama"
                  >
                    Nama Mahasiswa{" "}
                    <span className="gm-th-sort-icon">
                      {tableSortCol === "nama" ? (tableSortDir === "asc" ? "▲" : "▼") : "⇅"}
                    </span>
                  </th>
                  {criteriaList.map((crit, idx) => (
                    <th
                      key={idx}
                      className={`gm-th sortable ${tableSortCol === crit.judulkriteria ? "active-sort" : ""}`}
                      style={{ textAlign: "center", minWidth: "120px" }}
                      onClick={() => handleTableSort(crit.judulkriteria)}
                      title={`Klik untuk mengurutkan berdasarkan nilai ${crit.judulkriteria}`}
                    >
                      <div>
                        {crit.judulkriteria}{" "}
                        <span className="gm-th-sort-icon">
                          {tableSortCol === crit.judulkriteria
                            ? tableSortDir === "asc"
                              ? "▲"
                              : "▼"
                            : "⇅"}
                        </span>
                      </div>
                      <div style={{ fontSize: "11px", color: "#636363", fontWeight: 500 }}>
                        Max: {crit.bobot} poin
                      </div>
                    </th>
                  ))}
                  <th
                    className={`gm-th sortable ${tableSortCol === "finalGrade" ? "active-sort" : ""}`}
                    style={{ textAlign: "center", minWidth: "130px" }}
                    onClick={() => handleTableSort("finalGrade")}
                    title="Klik untuk mengurutkan berdasarkan Nilai Akhir"
                  >
                    <div>
                      Nilai Akhir{" "}
                      <span className="gm-th-sort-icon">
                        {tableSortCol === "finalGrade"
                          ? tableSortDir === "asc"
                            ? "▲"
                            : "▼"
                          : "⇅"}
                      </span>
                    </div>
                    <div style={{ fontSize: "11px", color: "#636363", fontWeight: 500 }}>
                      (Jumlah / 100)
                    </div>
                  </th>
                  <th className="gm-th" style={{ textAlign: "center", width: "100px" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {sortedTableStudents.map((st, sIdx) => {
                  const finalGrade = calculateFinalGrade(st)
                  const gradeBadgeClass =
                    finalGrade === null
                      ? "gm-badge-grade none"
                      : finalGrade >= 80
                      ? "gm-badge-grade high"
                      : finalGrade >= 60
                      ? "gm-badge-grade mid"
                      : "gm-badge-grade low"

                  return (
                    <tr key={st.nrp} className="gm-tr">
                      <td className="gm-td" style={{ color: "#666666", fontWeight: 600 }}>
                        {sIdx + 1}
                      </td>
                      <td className="gm-td" style={{ fontFamily: "monospace", fontWeight: 600, color: "#111" }}>
                        {st.nrp}
                      </td>
                      <td className="gm-td">
                        <div style={{ fontWeight: 500, color: "#222" }}>{st.nama}</div>
                        <div style={{ fontSize: "11px", color: "#6b6b6b" }}>{st.email}</div>
                      </td>

                      {criteriaList.map((crit, cIdx) => {
                        const item = st.grades[crit.judulkriteria]
                        const currentVal = item ? gradesMap[item.idnilai] ?? "" : ""
                        const currentComment = item ? commentsMap[item.idnilai] ?? "" : crit.kriteria
                        const hasCustomComment = item && currentComment !== crit.kriteria

                        return (
                          <td key={cIdx} className="gm-td" style={{ textAlign: "center" }}>
                            {item ? (
                              <div className="gm-cell-flex">
                                <input
                                  type="number"
                                  min="0"
                                  max={crit.bobot}
                                  step="any"
                                  className="gm-input-grade-table"
                                  placeholder={`0-${crit.bobot}`}
                                  title={`Nilai maksimal: ${crit.bobot}`}
                                  value={currentVal}
                                  onChange={(e) => handleGradeChange(item.idnilai, crit.bobot, e.target.value)}
                                />
                                <button
                                  type="button"
                                  className={`gm-cell-comment-btn ${hasCustomComment ? "has-custom" : ""}`}
                                  title={hasCustomComment ? `Komentar khusus: "${currentComment}"` : "Tambah komentar kriteria"}
                                  onClick={() => {
                                    setTableCommentModal({
                                      idnilai: item.idnilai,
                                      studentNama: st.nama,
                                      studentNrp: st.nrp,
                                      judulkriteria: crit.judulkriteria,
                                      defaultKriteria: crit.kriteria,
                                      comment: currentComment,
                                    })
                                  }}
                                >
                                  💬
                                </button>
                              </div>
                            ) : (
                              <span style={{ color: "#6b6b6b" }}>—</span>
                            )}
                          </td>
                        )
                      })}

                      <td className="gm-td" style={{ textAlign: "center" }}>
                        <span className={gradeBadgeClass}>
                          {finalGrade !== null ? finalGrade.toFixed(2) : "—"}
                        </span>
                      </td>

                      <td className="gm-td" style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className="gm-btn secondary"
                          style={{ fontSize: "11px", padding: "4px 8px" }}
                          onClick={() => {
                            const originalIdx = students.findIndex((s) => s.nrp === st.nrp)
                            setCurrentStudentIndex(originalIdx >= 0 ? originalIdx : 0)
                            setViewMode("single")
                          }}
                        >
                          👁️ Nilai
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Modal: Edit Comment in Table View */}
        {tableCommentModal && (
          <div className="gm-modal-overlay" onClick={() => setTableCommentModal(null)}>
            <div className="gm-modal" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: "17px", fontWeight: 600, color: "#111", marginBottom: "4px" }}>
                💬 Catatan Komentar Penilaian
              </h2>
              <p style={{ fontSize: "12px", color: "#666", marginBottom: "14px" }}>
                <strong>{tableCommentModal.studentNama}</strong> ({tableCommentModal.studentNrp}) •{" "}
                <span style={{ color: "#111", fontWeight: 600 }}>{tableCommentModal.judulkriteria}</span>
              </p>

              <div style={{ marginBottom: "12px" }}>
                <div style={{ fontSize: "11px", color: "#636363", marginBottom: "4px", textTransform: "uppercase" }}>
                  Rubrik Default:
                </div>
                <div style={{ fontSize: "12px", color: "#555", background: "#fafaf8", padding: "8px 10px", borderRadius: "6px", border: "0.5px solid rgba(0,0,0,0.06)" }}>
                  {tableCommentModal.defaultKriteria || "—"}
                </div>
              </div>

              <div style={{ marginBottom: "16px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                  <label style={{ fontSize: "11px", fontWeight: 600, color: "#333", textTransform: "uppercase" }}>
                    Komentar / Rubrik Khusus Mahasiswa:
                  </label>
                  <button
                    type="button"
                    style={{ fontSize: "11px", color: "#1f6b45", background: "none", border: "none", cursor: "pointer" }}
                    onClick={() => {
                      setTableCommentModal({
                        ...tableCommentModal,
                        comment: tableCommentModal.defaultKriteria,
                      })
                    }}
                  >
                    ↺ Gunakan Default
                  </button>
                </div>
                <textarea
                  style={{
                    width: "100%",
                    minHeight: "80px",
                    padding: "8px 10px",
                    border: "0.5px solid rgba(0,0,0,0.18)",
                    borderRadius: "6px",
                    fontFamily: "inherit",
                    fontSize: "13px",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                  value={tableCommentModal.comment}
                  onChange={(e) => {
                    setTableCommentModal({
                      ...tableCommentModal,
                      comment: e.target.value,
                    })
                  }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button
                  type="button"
                  className="gm-btn secondary"
                  onClick={() => setTableCommentModal(null)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="gm-btn primary"
                  onClick={() => {
                    handleCommentChange(tableCommentModal.idnilai, tableCommentModal.comment)
                    setTableCommentModal(null)
                  }}
                >
                  Terapkan Catatan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Enroll Students */}
        {showAddModal && (
          <div className="gm-modal-overlay" onClick={() => setShowAddModal(false)}>
            <div className="gm-modal" onClick={(e) => e.stopPropagation()}>
              <h2 style={{ fontSize: "18px", fontWeight: 600, color: "#111", marginBottom: "6px" }}>
                👥 Daftarkan Mahasiswa ke {matkul}
              </h2>
              <p style={{ fontSize: "13px", color: "#5f5f5f", marginBottom: "16px" }}>
                Masukkan daftar NRP mahasiswa yang mengambil mata kuliah ini (pisahkan dengan koma atau baris baru).
              </p>

              <textarea
                style={{
                  width: "100%",
                  minHeight: "130px",
                  padding: "10px 12px",
                  border: "0.5px solid rgba(0,0,0,0.18)",
                  borderRadius: "8px",
                  fontFamily: "monospace",
                  fontSize: "13px",
                  outline: "none",
                  boxSizing: "border-box",
                  marginBottom: "16px",
                }}
                placeholder={"5803024001\n5803024002\n5803024003"}
                value={newStudentNrps}
                onChange={(e) => setNewStudentNrps(e.target.value)}
              />

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button
                  type="button"
                  className="gm-btn secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="gm-btn primary"
                  disabled={enrolling || !newStudentNrps.trim()}
                  onClick={handleEnrollStudents}
                >
                  {enrolling ? "Mendaftarkan..." : "Daftarkan Mahasiswa"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Kunci Jawaban Button on the Left Side (Always Accessible Wherever You Scroll) */}
        <button
          type="button"
          className="gm-floating-key-btn"
          onClick={() => setShowAnswerKeyModal(true)}
          title="Buka Kunci Jawaban Ujian (.md) - Akses cepat di sisi kiri tanpa perlu scroll ke atas"
          aria-label="Buka Kunci Jawaban"
        >
          <span className="gm-floating-key-icon">🔑</span>
          <span className="gm-floating-key-text">Kunci Jawaban</span>
          <span className="gm-floating-key-pill">.md</span>
        </button>

        {/* Modal Answer Key */}
        <AnswerKeyModal
          isOpen={showAnswerKeyModal}
          onClose={() => setShowAnswerKeyModal(false)}
          matkul={matkul}
          tahun={tahun}
          content={kunci_jawaban ?? null}
          idkuliah={idkuliah}
        />

        {/* Modal Import Nilai dari Excel */}
        {showImportModal && (
          <ExcelGradeImportModal
            isOpen={showImportModal}
            onClose={() => setShowImportModal(false)}
            idkuliah={idkuliah}
            matkul={matkul}
            tahun={tahun}
            criteriaList={criteriaList}
            students={students}
            onApplyGrades={handleApplyImportedGrades}
            onSaveDirect={handleDirectSaveImportedGrades}
          />
        )}
      </div>
    </>
  )
}
