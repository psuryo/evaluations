"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { confirmDialog } from "@/app/src/components/ConfirmDialog"
import FinalGradeImportModal from "./FinalGradeImportModal"
import {
  FinalGradeTemplateRow,
  downloadFinalGradeTemplateBrowser,
} from "@/app/src/lib/excelFinalGradeUtils"

export interface FinalGradeRow {
  id: number
  nrp: string
  nama: string
  email: string
  midAssignmentGrade: number | null
  midExamGrade: number | null
  sts: number
  finalAssignmentGrade: number | null
  finalExamGrade: number | null
  sas: number
  finalGrade: number
  storedFinalGrade: number | null
  updatedAt: string
}

export interface CourseFinalGradesGroup {
  idkuliah: number
  matkul: string
  tahun: string
  isPublished: boolean
  weights: {
    midAssignment: number
    midExam: number
    finalAssignment: number
    finalExam: number
  }
  students: FinalGradeRow[]
}

export interface CourseOption {
  idkuliah: number
  matkul: string
  tahun: string
  hasFinalGrades: boolean
}

export interface StudentOption {
  nrp: string
  nama: string
}

type SortKey = "nrp" | "nama" | "finalGrade"
type SortDir = "asc" | "desc"

interface GradeFormState {
  mode: "create" | "edit"
  id?: number
  idkuliah: string
  nrp: string
  studentName?: string
  courseLabel?: string
  midAssignmentGrade: string
  midExamGrade: string
  finalAssignmentGrade: string
  finalExamGrade: string
  finalGrade: string
}

interface WeightFormState {
  idkuliah: number
  courseLabel: string
  midAssignment: string
  midExam: string
  finalAssignment: string
  finalExam: string
}

function formatScore(val: number | null): string {
  if (val === null || Number.isNaN(val)) return "—"
  return val.toFixed(2)
}

function toInputValue(val: number | null): string {
  return val === null ? "" : String(val)
}

export default function FinalGradesClient({
  courses,
  allCourses,
  allStudents,
}: {
  courses: CourseFinalGradesGroup[]
  allCourses: CourseOption[]
  allStudents: StudentOption[]
}) {
  const router = useRouter()

  const tahunOptions = useMemo(() => {
    const set = new Set<string>()
    for (const c of courses) {
      if (c.tahun) set.add(c.tahun)
    }
    return Array.from(set).sort((a, b) =>
      b.localeCompare(a, undefined, { numeric: true, sensitivity: "base" })
    )
  }, [courses])

  const [selectedTahun, setSelectedTahun] = useState<string>("ALL")
  const [selectedCourseId, setSelectedCourseId] = useState<string>("ALL")
  const [searchQuery, setSearchQuery] = useState<string>("")
  // Courses start collapsed. While searching or viewing one course they open by
  // default; an explicit click always wins.
  const [openOverrides, setOpenOverrides] = useState<Record<number, boolean>>({})
  const [sortKey, setSortKey] = useState<SortKey>("nrp")
  const [sortDir, setSortDir] = useState<SortDir>("asc")

  const [formState, setFormState] = useState<GradeFormState | null>(null)
  const [onlyUnusedCourses, setOnlyUnusedCourses] = useState<boolean>(true)
  const [formError, setFormError] = useState<string>("")
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const unusedCourses = useMemo(
    () => allCourses.filter((c) => !c.hasFinalGrades),
    [allCourses]
  )
  const modalCourseOptions = useMemo(
    () => (onlyUnusedCourses ? unusedCourses : allCourses),
    [onlyUnusedCourses, unusedCourses, allCourses]
  )

  const [weightState, setWeightState] = useState<WeightFormState | null>(null)
  const [weightError, setWeightError] = useState<string>("")
  const [isSavingWeights, setIsSavingWeights] = useState<boolean>(false)
  const [togglingPublishId, setTogglingPublishId] = useState<number | null>(null)
  const [showImportModal, setShowImportModal] = useState<boolean>(false)
  const [importCourseId, setImportCourseId] = useState<string | undefined>(undefined)
  const [importModalKey, setImportModalKey] = useState<number>(0)

  const openImportModal = (courseId?: number) => {
    setImportCourseId(
      courseId !== undefined
        ? String(courseId)
        : selectedCourseId !== "ALL"
          ? selectedCourseId
          : undefined
    )
    setImportModalKey((k) => k + 1)
    setShowImportModal(true)
  }

  const existingRowsByCourse = useMemo(() => {
    const map: Record<number, FinalGradeTemplateRow[]> = {}
    for (const c of courses) {
      map[c.idkuliah] = c.students.map((s) => ({
        nrp: s.nrp,
        nama: s.nama,
        midAssignmentGrade: s.midAssignmentGrade,
        midExamGrade: s.midExamGrade,
        finalAssignmentGrade: s.finalAssignmentGrade,
        finalExamGrade: s.finalExamGrade,
        finalGrade: s.storedFinalGrade,
      }))
    }
    return map
  }, [courses])

  const courseOptions = useMemo(() => {
    return courses.filter(
      (c) => selectedTahun === "ALL" || c.tahun === selectedTahun
    )
  }, [courses, selectedTahun])

  const handleTahunChange = (tahun: string) => {
    setSelectedTahun(tahun)
    setSelectedCourseId("ALL")
  }

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortKey(key)
      setSortDir(key === "finalGrade" ? "desc" : "asc")
    }
  }

  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return courseOptions
      .filter(
        (c) =>
          selectedCourseId === "ALL" ||
          String(c.idkuliah) === selectedCourseId
      )
      .map((c) => {
        const matchingStudents = c.students.filter((s) => {
          if (!query) return true
          return (
            s.nrp.toLowerCase().includes(query) ||
            s.nama.toLowerCase().includes(query)
          )
        })

        const sortedStudents = [...matchingStudents].sort((a, b) => {
          let cmp = 0
          if (sortKey === "nrp") {
            cmp = a.nrp.localeCompare(b.nrp, undefined, { numeric: true })
          } else if (sortKey === "nama") {
            cmp = a.nama.localeCompare(b.nama, undefined, {
              sensitivity: "base",
            })
          } else {
            cmp = a.finalGrade - b.finalGrade
          }
          return sortDir === "asc" ? cmp : -cmp
        })

        return {
          ...c,
          students: sortedStudents,
        }
      })
      .filter((c) => c.students.length > 0 || selectedCourseId !== "ALL")
  }, [courseOptions, selectedCourseId, searchQuery, sortKey, sortDir])

  const stats = useMemo(() => {
    const allGrades: number[] = []
    for (const c of filteredCourses) {
      for (const s of c.students) {
        allGrades.push(s.finalGrade)
      }
    }
    if (allGrades.length === 0) {
      return { count: 0, avg: 0, max: 0, min: 0 }
    }
    const sum = allGrades.reduce((acc, g) => acc + g, 0)
    return {
      count: allGrades.length,
      avg: sum / allGrades.length,
      max: Math.max(...allGrades),
      min: Math.min(...allGrades),
    }
  }, [filteredCourses])

  // Escape closes whichever dialog is open, unless it is mid-save.
  useEffect(() => {
    if (!formState && !weightState) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (formState && !isSaving) setFormState(null)
      else if (weightState && !isSavingWeights) setWeightState(null)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [formState, weightState, isSaving, isSavingWeights])

  const openCreateModal = (presetCourseId?: number) => {
    setFormError("")
    const useUnusedOnly = presetCourseId === undefined && unusedCourses.length > 0
    setOnlyUnusedCourses(useUnusedOnly)

    const options = useUnusedOnly ? unusedCourses : allCourses
    const defaultCourseId =
      presetCourseId !== undefined
        ? String(presetCourseId)
        : useUnusedOnly
          ? String(unusedCourses[0].idkuliah)
          : selectedCourseId !== "ALL"
            ? selectedCourseId
            : options[0]
              ? String(options[0].idkuliah)
              : ""
    const defaultNrp = allStudents[0]?.nrp ?? ""

    setFormState({
      mode: "create",
      idkuliah: defaultCourseId,
      nrp: defaultNrp,
      midAssignmentGrade: "",
      midExamGrade: "",
      finalAssignmentGrade: "",
      finalExamGrade: "",
      finalGrade: "",
    })
  }

  const openEditModal = (course: CourseFinalGradesGroup, row: FinalGradeRow) => {
    setFormError("")
    setFormState({
      mode: "edit",
      id: row.id,
      idkuliah: String(course.idkuliah),
      nrp: row.nrp,
      studentName: `${row.nama} (${row.nrp})`,
      courseLabel: `${course.matkul} (${course.tahun})`,
      midAssignmentGrade: toInputValue(row.midAssignmentGrade),
      midExamGrade: toInputValue(row.midExamGrade),
      finalAssignmentGrade: toInputValue(row.finalAssignmentGrade),
      finalExamGrade: toInputValue(row.finalExamGrade),
      finalGrade: toInputValue(row.storedFinalGrade),
    })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formState) return

    setFormError("")
    setIsSaving(true)

    try {
      const payload = {
        nrp: formState.nrp,
        idkuliah: Number(formState.idkuliah),
        mid_assignment_grade:
          formState.midAssignmentGrade === ""
            ? null
            : Number(formState.midAssignmentGrade),
        mid_exam_grade:
          formState.midExamGrade === "" ? null : Number(formState.midExamGrade),
        final_assignment_grade:
          formState.finalAssignmentGrade === ""
            ? null
            : Number(formState.finalAssignmentGrade),
        final_exam_grade:
          formState.finalExamGrade === ""
            ? null
            : Number(formState.finalExamGrade),
        final_grade:
          formState.finalGrade === "" ? null : Number(formState.finalGrade),
      }

      const url =
        formState.mode === "create"
          ? "/api/admin/final-grades"
          : `/api/admin/final-grades/${formState.id}`
      const method = formState.mode === "create" ? "POST" : "PATCH"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = await res.json()

      if (!res.ok) {
        setFormError(json.error ?? "Gagal menyimpan data")
        setIsSaving(false)
        return
      }

      setFormState(null)
      setIsSaving(false)
      router.refresh()
    } catch {
      setFormError("Terjadi kesalahan jaringan")
      setIsSaving(false)
    }
  }

  const handleDelete = async (row: FinalGradeRow, matkul: string) => {
    const confirmed = await confirmDialog({
      title: "Hapus nilai akhir?",
      message: `Hapus data nilai akhir untuk ${row.nama} (${row.nrp}) pada mata kuliah ${matkul}?`,
      confirmText: "Hapus",
      danger: true,
    })
    if (!confirmed) return

    setDeletingId(row.id)
    try {
      const res = await fetch(`/api/admin/final-grades/${row.id}`, {
        method: "DELETE",
      })
      if (!res.ok) {
        const json = await res.json()
        alert(json.error ?? "Gagal menghapus data")
      } else {
        router.refresh()
      }
    } catch {
      alert("Terjadi kesalahan jaringan")
    } finally {
      setDeletingId(null)
    }
  }

  const handleTogglePublish = async (course: CourseFinalGradesGroup) => {
    const confirmed = await confirmDialog(
      course.isPublished
        ? {
            title: "Tarik publikasi nilai?",
            message: `Nilai "${course.matkul}" akan disembunyikan.\n\nMahasiswa tidak akan dapat melihat final grade mata kuliah ini sampai dipublikasikan kembali.`,
            confirmText: "Tarik publikasi",
            danger: true,
          }
        : {
            title: "Publikasikan nilai?",
            message: `Nilai "${course.matkul}" akan dipublikasikan.\n\nMahasiswa yang terdaftar akan dapat langsung melihat final grade mereka.`,
            confirmText: "Publikasikan",
          }
    )
    if (!confirmed) return

    setTogglingPublishId(course.idkuliah)
    try {
      const res = await fetch(`/api/admin/kuliah/${course.idkuliah}/publish`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: !course.isPublished }),
      })
      const json = await res.json()
      if (!res.ok) {
        alert(json.error ?? "Gagal mengubah status publikasi")
      } else {
        router.refresh()
      }
    } catch {
      alert("Terjadi kesalahan jaringan")
    } finally {
      setTogglingPublishId(null)
    }
  }

  const handleDownloadTemplateTop = () => {
    const selected =
      selectedCourseId !== "ALL"
        ? allCourses.find((c) => String(c.idkuliah) === selectedCourseId)
        : allCourses[0]
    downloadFinalGradeTemplateBrowser({
      matkul: selected?.matkul ?? "Final_Grades",
      tahun: selected?.tahun ?? "",
      students: selected ? (existingRowsByCourse[selected.idkuliah] ?? []) : [],
    })
  }

  const openWeightModal = (course: CourseFinalGradesGroup) => {
    setWeightError("")
    setWeightState({
      idkuliah: course.idkuliah,
      courseLabel: `${course.matkul} (${course.tahun})`,
      midAssignment: String(course.weights.midAssignment),
      midExam: String(course.weights.midExam),
      finalAssignment: String(course.weights.finalAssignment),
      finalExam: String(course.weights.finalExam),
    })
  }

  const handleSaveWeights = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!weightState) return

    setWeightError("")
    setIsSavingWeights(true)
    try {
      const res = await fetch("/api/admin/final-grades/weights", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idkuliah: weightState.idkuliah,
          mid_assignment_weight: Number(weightState.midAssignment),
          mid_exam_weight: Number(weightState.midExam),
          final_assignment_weight: Number(weightState.finalAssignment),
          final_exam_weight: Number(weightState.finalExam),
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setWeightError(json.error ?? "Gagal menyimpan bobot")
        setIsSavingWeights(false)
        return
      }
      setWeightState(null)
      setIsSavingWeights(false)
      router.refresh()
    } catch {
      setWeightError("Terjadi kesalahan jaringan")
      setIsSavingWeights(false)
    }
  }

  const autoOpen = searchQuery.trim() !== "" || selectedCourseId !== "ALL"
  const isCourseOpen = (id: number) => openOverrides[id] ?? autoOpen
  const toggleCourse = (id: number) =>
    setOpenOverrides((prev) => ({ ...prev, [id]: !(prev[id] ?? autoOpen) }))
  const allOpen = filteredCourses.length > 0 && filteredCourses.every((c) => isCourseOpen(c.idkuliah))
  const setAllCourses = (open: boolean) =>
    setOpenOverrides((prev) => {
      const next = { ...prev }
      for (const c of filteredCourses) next[c.idkuliah] = open
      return next
    })

  const weightTotal = weightState
    ? (Number(weightState.midAssignment) || 0) +
      (Number(weightState.midExam) || 0) +
      (Number(weightState.finalAssignment) || 0) +
      (Number(weightState.finalExam) || 0)
    : 0

  const sortButton = (key: SortKey, label: string) => (
    <button
      type="button"
      className="fg-sort"
      data-active={sortKey === key}
      onClick={() => handleSort(key)}
      aria-label={`Urutkan berdasarkan ${label}`}
    >
      {label}
      {sortKey === key && (
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path
            d={sortDir === "asc" ? "M2 6.5 5 3.5l3 3" : "M2 3.5 5 6.5l3-3"}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </button>
  )

  const ariaSort = (key: SortKey) =>
    sortKey === key ? (sortDir === "asc" ? "ascending" : "descending") : undefined

  const gradeInput = (
    id: string,
    label: string,
    field: "midAssignmentGrade" | "midExamGrade" | "finalAssignmentGrade" | "finalExamGrade"
  ) =>
    formState && (
      <div className="fg-form-field">
        <label htmlFor={id} className="fg-filter-label">
          {label}
        </label>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          max="100"
          className="fg-input"
          placeholder="0–100"
          value={formState[field]}
          onChange={(e) => setFormState({ ...formState, [field]: e.target.value })}
        />
      </div>
    )

  const weightInput = (
    id: string,
    label: string,
    field: "midAssignment" | "midExam" | "finalAssignment" | "finalExam"
  ) =>
    weightState && (
      <div className="fg-form-field">
        <label htmlFor={id} className="fg-filter-label">
          {label} <span className="fg-hint">(%)</span>
        </label>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          step="1"
          required
          className="fg-input"
          value={weightState[field]}
          onChange={(e) => setWeightState({ ...weightState, [field]: e.target.value })}
        />
      </div>
    )

  return (
    <div className="fg-content">
      <div className="fg-toolbar">
        <div className="fg-filters" role="search">
          <div className="fg-filter-group">
            <label htmlFor="fg-tahun" className="fg-filter-label">
              Tahun
            </label>
            <select
              id="fg-tahun"
              className="fg-select"
              value={selectedTahun}
              onChange={(e) => handleTahunChange(e.target.value)}
            >
              <option value="ALL">Semua tahun</option>
              {tahunOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="fg-filter-group fg-filter-course">
            <label htmlFor="fg-matkul" className="fg-filter-label">
              Mata kuliah
            </label>
            <select
              id="fg-matkul"
              className="fg-select"
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
            >
              <option value="ALL">Semua mata kuliah ({courseOptions.length})</option>
              {courseOptions.map((c) => (
                <option key={c.idkuliah} value={String(c.idkuliah)}>
                  {c.matkul} ({c.tahun}), {c.students.length} mahasiswa
                </option>
              ))}
            </select>
          </div>

          <div className="fg-filter-group fg-filter-search">
            <label htmlFor="fg-search" className="fg-filter-label">
              Cari mahasiswa
            </label>
            <input
              id="fg-search"
              type="search"
              className="fg-input"
              placeholder="NRP atau nama"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="fg-page-actions">
          <button
            type="button"
            className="fg-btn"
            onClick={handleDownloadTemplateTop}
            disabled={allCourses.length === 0}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Unduh templat
          </button>
          <button
            type="button"
            className="fg-btn"
            onClick={() => openImportModal()}
            disabled={allCourses.length === 0}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 10.5v-8M4.5 6 8 2.5 11.5 6M3 13.5h10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Impor dari Excel
          </button>
          <button
            type="button"
            className="fg-btn primary"
            onClick={() => openCreateModal()}
            disabled={allCourses.length === 0 || allStudents.length === 0}
          >
            Tambah nilai
          </button>
        </div>
      </div>

      <div className="fg-summary" aria-live="polite">
        <span className="fg-summary-item">
          <span className="fg-summary-val">{stats.count}</span>
          nilai dari {filteredCourses.length} mata kuliah
        </span>
        {stats.count > 0 && (
          <>
            <span className="fg-summary-item avg">
              Rata-rata <span className="fg-summary-val">{stats.avg.toFixed(2)}</span>
            </span>
            <span className="fg-summary-item">
              Tertinggi <span className="fg-summary-val">{stats.max.toFixed(2)}</span>
            </span>
            <span className="fg-summary-item">
              Terendah <span className="fg-summary-val">{stats.min.toFixed(2)}</span>
            </span>
          </>
        )}
        {filteredCourses.length > 1 && (
          <button type="button" className="fg-link fg-toggle-all" onClick={() => setAllCourses(!allOpen)}>
            {allOpen ? "Tutup semua" : "Buka semua"}
          </button>
        )}
      </div>

      {filteredCourses.length === 0 ? (
        <p className="fg-empty">
          {courses.length === 0
            ? "Belum ada nilai akhir. Mulai dengan Impor dari Excel atau Tambah nilai."
            : "Tidak ada nilai yang cocok dengan filter ini. Ubah tahun, mata kuliah, atau kata pencarian."}
        </p>
      ) : (
        <div className="fg-course-list">
          {filteredCourses.map((course) => {
            const w = course.weights
            const titleId = `fg-course-${course.idkuliah}`
            const panelId = `fg-panel-${course.idkuliah}`
            const open = isCourseOpen(course.idkuliah)
            return (
              <section key={course.idkuliah} className="fg-course-card" aria-labelledby={titleId}>
                <h2 className="fg-course-h">
                  <button
                    type="button"
                    id={titleId}
                    className="fg-course-row"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => toggleCourse(course.idkuliah)}
                  >
                    <span className="fg-course-main">
                      <span className="fg-course-title">{course.matkul}</span>
                      <span className="fg-course-meta">
                        <span>{course.tahun}</span>
                        <span>{course.students.length} mahasiswa</span>
                        <span className={`fg-state ${course.isPublished ? "published" : "draft"}`}>
                          {course.isPublished ? "Terlihat oleh mahasiswa" : "Draf, belum terlihat"}
                        </span>
                      </span>
                    </span>
                    <svg className="fg-chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                </h2>

                {open && (
                <div id={panelId} className="fg-panel">
                <div className="fg-course-actions">
                  <button type="button" className="fg-link" onClick={() => openCreateModal(course.idkuliah)}>
                    Tambah mahasiswa
                  </button>
                  <button type="button" className="fg-link" onClick={() => openWeightModal(course)}>
                    Ubah bobot
                  </button>
                  <button
                    type="button"
                    className="fg-link"
                    onClick={() => openImportModal(course.idkuliah)}
                    title="Isi nilai yang masih kosong dari file Excel"
                  >
                    Isi dari Excel
                  </button>
                  <button
                    type="button"
                    className={`fg-btn ${course.isPublished ? "" : "primary"}`}
                    disabled={togglingPublishId === course.idkuliah}
                    onClick={() => handleTogglePublish(course)}
                  >
                    {togglingPublishId === course.idkuliah
                      ? "Menyimpan..."
                      : course.isPublished
                        ? "Tarik publikasi"
                        : "Publikasikan"}
                  </button>
                </div>

                {course.students.length === 0 ? (
                  <p className="fg-course-empty">
                    Belum ada nilai untuk mata kuliah ini. Gunakan Tambah mahasiswa atau Isi dari Excel.
                  </p>
                ) : (
                  <div className="fg-table-wrap">
                    <table className="fg-table">
                      <thead>
                        <tr className="fg-group">
                          <th rowSpan={2} style={{ width: 40 }}>
                            #
                          </th>
                          <th rowSpan={2} className="fg-student-h" aria-sort={ariaSort("nama") ?? ariaSort("nrp")}>
                            {sortButton("nama", "Nama")}
                            <span className="fg-sort-sep" aria-hidden="true">/</span>
                            {sortButton("nrp", "NRP")}
                          </th>
                          <th colSpan={3} scope="colgroup" className="fg-band gap-l">
                            <span>Tengah semester</span>
                          </th>
                          <th colSpan={3} scope="colgroup" className="fg-band gap-l">
                            <span>Akhir semester</span>
                          </th>
                          <th rowSpan={2} className="num final-h" aria-sort={ariaSort("finalGrade")}>
                            {sortButton("finalGrade", "Nilai akhir")}
                          </th>
                          <th rowSpan={2} className="num">
                            <span className="fg-sr">Aksi</span>
                          </th>
                        </tr>
                        <tr>
                          <th className="num gap-l">
                            Tugas<span className="fg-col-w">{w.midAssignment}%</span>
                          </th>
                          <th className="num">
                            UTS<span className="fg-col-w">{w.midExam}%</span>
                          </th>
                          <th className="num sub">
                            STS<span className="fg-col-w">subtotal</span>
                          </th>
                          <th className="num gap-l">
                            Tugas<span className="fg-col-w">{w.finalAssignment}%</span>
                          </th>
                          <th className="num">
                            UAS<span className="fg-col-w">{w.finalExam}%</span>
                          </th>
                          <th className="num sub">
                            SAS<span className="fg-col-w">subtotal</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {course.students.map((row, idx) => (
                          <tr key={row.id}>
                            <td className="muted">{idx + 1}</td>
                            <td className="fg-student">
                              <span className="fg-student-name">{row.nama}</span>
                              <span className="fg-student-nrp">{row.nrp}</span>
                            </td>
                            <td className="num gap-l">{formatScore(row.midAssignmentGrade)}</td>
                            <td className="num">{formatScore(row.midExamGrade)}</td>
                            <td className="num sub">{row.sts.toFixed(2)}</td>
                            <td className="num gap-l">{formatScore(row.finalAssignmentGrade)}</td>
                            <td className="num">{formatScore(row.finalExamGrade)}</td>
                            <td className="num sub">{row.sas.toFixed(2)}</td>
                            <td className="num final">
                              {row.storedFinalGrade !== null && (
                                <span
                                  className="fg-manual"
                                  title="Diisi manual, tidak dihitung dari bobot"
                                >
                                  manual
                                </span>
                              )}
                              {row.finalGrade.toFixed(2)}
                            </td>
                            <td className="num">
                              <div className="fg-row-actions">
                                <button
                                  type="button"
                                  className="fg-link"
                                  onClick={() => openEditModal(course, row)}
                                  aria-label={`Ubah nilai ${row.nama}`}
                                >
                                  Ubah
                                </button>
                                <button
                                  type="button"
                                  className="fg-link danger"
                                  disabled={deletingId === row.id}
                                  onClick={() => handleDelete(row, course.matkul)}
                                  aria-label={`Hapus nilai ${row.nama}`}
                                >
                                  {deletingId === row.id ? "Menghapus..." : "Hapus"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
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

      {/* Create / Edit dialog */}
      {formState && (
        <div className="fg-modal-backdrop" onClick={() => !isSaving && setFormState(null)}>
          <div
            className="fg-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fg-grade-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fg-modal-header">
              <h3 id="fg-grade-title" className="fg-modal-title">
                {formState.mode === "create" ? "Tambah nilai akhir" : "Ubah nilai akhir"}
              </h3>
              <button
                type="button"
                className="fg-modal-close"
                aria-label="Tutup"
                onClick={() => !isSaving && setFormState(null)}
              >
                ×
              </button>
            </div>

            {formError && <div className="fg-form-error" role="alert">{formError}</div>}

            <form onSubmit={handleSave}>
              <div className="fg-form-grid">
                {formState.mode === "create" ? (
                  <>
                    <div className="fg-form-field fg-form-full">
                      <label htmlFor="fg-f-course" className="fg-filter-label">
                        Mata kuliah
                      </label>
                      <select
                        id="fg-f-course"
                        className="fg-select"
                        value={formState.idkuliah}
                        onChange={(e) => setFormState({ ...formState, idkuliah: e.target.value })}
                        required
                      >
                        {modalCourseOptions.map((c) => (
                          <option key={c.idkuliah} value={String(c.idkuliah)}>
                            {c.matkul} ({c.tahun}){c.hasFinalGrades ? ", sudah ada nilai" : ""}
                          </option>
                        ))}
                      </select>
                      <label className="fg-check">
                        <input
                          type="checkbox"
                          checked={onlyUnusedCourses}
                          onChange={(e) => {
                            const next = e.target.checked
                            setOnlyUnusedCourses(next)
                            const nextList = next ? unusedCourses : allCourses
                            if (!nextList.some((c) => String(c.idkuliah) === formState.idkuliah)) {
                              setFormState({
                                ...formState,
                                idkuliah: nextList[0] ? String(nextList[0].idkuliah) : "",
                              })
                            }
                          }}
                        />
                        <span>Hanya mata kuliah yang belum punya nilai akhir ({unusedCourses.length})</span>
                      </label>
                    </div>
                    <div className="fg-form-field fg-form-full">
                      <label htmlFor="fg-f-student" className="fg-filter-label">
                        Mahasiswa
                      </label>
                      <select
                        id="fg-f-student"
                        className="fg-select"
                        value={formState.nrp}
                        onChange={(e) => setFormState({ ...formState, nrp: e.target.value })}
                        required
                      >
                        {allStudents.map((s) => (
                          <option key={s.nrp} value={s.nrp}>
                            {s.nrp}, {s.nama}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                ) : (
                  <div className="fg-readout fg-form-full">
                    <strong>{formState.studentName}</strong>
                    <span>{formState.courseLabel}</span>
                  </div>
                )}

                <p className="fg-form-section">Tengah semester</p>
                {gradeInput("fg-f-ma", "Tugas", "midAssignmentGrade")}
                {gradeInput("fg-f-me", "UTS", "midExamGrade")}

                <p className="fg-form-section">Akhir semester</p>
                {gradeInput("fg-f-fa", "Tugas", "finalAssignmentGrade")}
                {gradeInput("fg-f-fe", "UAS", "finalExamGrade")}

                <div className="fg-form-field fg-form-full fg-form-divider">
                  <label htmlFor="fg-f-final" className="fg-filter-label">
                    Nilai akhir <span className="fg-hint">(opsional)</span>
                  </label>
                  <input
                    id="fg-f-final"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    max="100"
                    className="fg-input"
                    placeholder="Dihitung otomatis dari bobot"
                    value={formState.finalGrade}
                    onChange={(e) => setFormState({ ...formState, finalGrade: e.target.value })}
                    aria-describedby="fg-f-final-help"
                  />
                  <span id="fg-f-final-help" className="fg-form-help">
                    Kosongkan agar nilai akhir dihitung dari bobot. Isi hanya untuk menetapkan nilai secara manual.
                  </span>
                </div>
              </div>

              <div className="fg-modal-footer">
                <button type="button" className="fg-btn-cancel" disabled={isSaving} onClick={() => setFormState(null)}>
                  Batal
                </button>
                <button type="submit" className="fg-btn-save" disabled={isSaving}>
                  {isSaving ? "Menyimpan..." : "Simpan nilai"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Weights dialog */}
      {weightState && (
        <div className="fg-modal-backdrop" onClick={() => !isSavingWeights && setWeightState(null)}>
          <div
            className="fg-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fg-weight-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fg-modal-header">
              <h3 id="fg-weight-title" className="fg-modal-title">
                Ubah bobot
              </h3>
              <button
                type="button"
                className="fg-modal-close"
                aria-label="Tutup"
                onClick={() => !isSavingWeights && setWeightState(null)}
              >
                ×
              </button>
            </div>

            {weightError && <div className="fg-form-error" role="alert">{weightError}</div>}

            <form onSubmit={handleSaveWeights}>
              <div className="fg-form-grid">
                <div className="fg-readout fg-form-full">
                  <strong>{weightState.courseLabel}</strong>
                </div>

                <p className="fg-form-section">Tengah semester</p>
                {weightInput("fg-w-ma", "Tugas", "midAssignment")}
                {weightInput("fg-w-me", "UTS", "midExam")}

                <p className="fg-form-section">Akhir semester</p>
                {weightInput("fg-w-fa", "Tugas", "finalAssignment")}
                {weightInput("fg-w-fe", "UAS", "finalExam")}

                <p className={`fg-total fg-form-full ${weightTotal === 100 ? "" : "off"}`} aria-live="polite">
                  Total bobot <strong>{weightTotal}%</strong>
                  {weightTotal !== 100 && " (biasanya 100%)"}
                </p>
              </div>

              <div className="fg-modal-footer">
                <button
                  type="button"
                  className="fg-btn-cancel"
                  disabled={isSavingWeights}
                  onClick={() => setWeightState(null)}
                >
                  Batal
                </button>
                <button type="submit" className="fg-btn-save" disabled={isSavingWeights}>
                  {isSavingWeights ? "Menyimpan..." : "Simpan bobot"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <FinalGradeImportModal
        key={importModalKey}
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImported={() => router.refresh()}
        allCourses={allCourses}
        existingRowsByCourse={existingRowsByCourse}
        defaultCourseId={importCourseId}
      />
    </div>
  )
}
