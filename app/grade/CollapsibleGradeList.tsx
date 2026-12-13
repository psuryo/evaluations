"use client"

import { useState } from "react"
import AnswerKeyModal from "@/app/src/components/AnswerKeyModal"

export interface CriterionGrade {
  idnilai?: number
  judulkriteria: string
  kriteria: string
  bobot: number | null
  grade: number | null
}

export interface StudentGrade {
  nrp: string
  nama: string
  criteria: CriterionGrade[]
  finalGrade: number | null
}

export interface SubjectGrade {
  idkuliah: number
  matkul: string
  tahun: string
  kunci_jawaban?: string | null
  is_published: boolean
  students: StudentGrade[]
}

interface CollapsibleGradeListProps {
  subjects: SubjectGrade[]
  isAdminView?: boolean
}

/** 20 → "20", 1.5 → "1.5", 44.1433 → "44.14" */
function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")
}

function maxPoints(criteria: CriterionGrade[]) {
  const withWeight = criteria.filter((c) => c.bobot !== null)
  return withWeight.length ? withWeight.reduce((acc, c) => acc + (c.bobot ?? 0), 0) : null
}

/** Group rubric items by question, keeping the order in which questions first appear. */
function groupByQuestion(criteria: CriterionGrade[]) {
  const groups = new Map<string, CriterionGrade[]>()
  for (const c of criteria) {
    const key = c.judulkriteria
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(c)
  }
  return Array.from(groups, ([title, items]) => {
    const graded = items.filter((i) => i.grade !== null)
    return {
      title: /^\d/.test(title) ? `Soal ${title}` : title,
      items,
      earned: graded.length ? graded.reduce((acc, i) => acc + (i.grade ?? 0), 0) : null,
      max: maxPoints(items),
    }
  })
}

function Score({ earned, max, size = "md" }: { earned: number | null; max: number | null; size?: "md" | "lg" }) {
  if (earned === null) {
    return <span className="gl-score gl-score-none">Belum dinilai</span>
  }
  return (
    <span className={`gl-score gl-score-${size}`}>
      <span className="gl-score-earned">{fmt(earned)}</span>
      {max !== null && <span className="gl-score-max"> / {fmt(max)}</span>}
    </span>
  )
}

function Breakdown({ criteria }: { criteria: CriterionGrade[] }) {
  if (criteria.length === 0) {
    return <p className="gl-note">Belum ada nilai per kriteria.</p>
  }
  const questions = groupByQuestion(criteria)
  return (
    <div className="gl-breakdown">
      {questions.map((q) => (
        <section key={q.title} className="gl-q">
          <div className="gl-q-head">
            <h4 className="gl-q-title">{q.title}</h4>
            <Score earned={q.earned} max={q.max} />
          </div>
          <ul className={`gl-items${q.items.length === 1 ? " single" : ""}`}>
            {q.items.map((c, i) => {
              const ratio = c.grade !== null && c.bobot ? Math.max(0, Math.min(1, c.grade / c.bobot)) : null
              const lost = ratio !== null && ratio < 1
              return (
                <li key={c.idnilai ?? i} className={`gl-item${lost ? " lost" : ""}`}>
                  <span className="gl-item-text">{c.kriteria}</span>
                  {ratio !== null && (
                    <span className="gl-bar" aria-hidden="true">
                      <span style={{ width: `${ratio * 100}%` }} />
                    </span>
                  )}
                  {q.items.length > 1 && <Score earned={c.grade} max={c.bobot} />}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

export default function CollapsibleGradeList({ subjects, isAdminView = false }: CollapsibleGradeListProps) {
  // All courses start closed so students see the overview first.
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set())
  const [activeAnswerKey, setActiveAnswerKey] = useState<{
    idkuliah: number
    matkul: string
    tahun: string
    content: string
  } | null>(null)

  const toggleCourse = (idkuliah: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(idkuliah)) next.delete(idkuliah)
      else next.add(idkuliah)
      return next
    })
  }

  const allExpanded = subjects.length > 0 && expandedIds.size === subjects.length

  return (
    <div className="gl">
      <style>{`
        .gl {
          --gl-wine: #7A2340;
          --gl-wine-deep: #611B33;
          --gl-ink: #2B2522;
          --gl-ink-soft: #645A55;
          --gl-line: #E2DEDC;
          --gl-line-strong: #CFC8C3;
          --gl-track: #EAE5E3;
          --gl-ground: #F2F1F0;
          --gl-blue: #0A6FB0;
        }
        .gl :focus-visible { outline: 3px solid var(--gl-blue); outline-offset: 2px; border-radius: 4px; }

        .gl-toolbar {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 12px;
        }
        .gl-count { font-size: 14px; color: var(--gl-ink-soft); }
        .gl-link {
          font: inherit;
          font-size: 14px;
          font-weight: 500;
          color: var(--gl-wine);
          background: none;
          border: none;
          padding: 0;
          cursor: pointer;
          text-decoration: underline;
          text-underline-offset: 4px;
          text-decoration-color: rgba(122, 35, 64, .35);
        }
        .gl-link:hover { text-decoration-color: var(--gl-wine); }

        .gl-sheet {
          background: #fff;
          border: 1px solid var(--gl-line);
          border-radius: 8px;
        }
        .gl-course + .gl-course { border-top: 1px solid var(--gl-line); }
        .gl-course-h { font: inherit; }
        .gl-row {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 20px;
          font: inherit;
          color: inherit;
          text-align: left;
          background: none;
          border: none;
          padding: 20px 24px;
          cursor: pointer;
        }
        .gl-row:hover { background: #FBFAFA; }
        .gl-course:first-child .gl-row { border-radius: 8px 8px 0 0; }
        .gl-row-main { flex: 1; min-width: 0; }
        .gl-name { display: block; font-size: 16px; font-weight: 500; line-height: 1.35; }
        .gl-meta { display: block; font-size: 13px; color: var(--gl-ink-soft); margin-top: 4px; }
        .gl-meta .draft { color: var(--gl-wine); font-weight: 500; }
        .gl-row-side { flex-shrink: 0; text-align: right; }
        .gl-pending { font-size: 13px; color: var(--gl-ink-soft); }
        .gl-meta-pending { display: none; }
        .gl-chev { flex-shrink: 0; color: var(--gl-ink-soft); transition: transform .15s; }
        .gl-row[aria-expanded="true"] .gl-chev { transform: rotate(180deg); }

        .gl-score { font-variant-numeric: tabular-nums; white-space: nowrap; }
        .gl-score-md .gl-score-earned { font-size: 14px; font-weight: 600; }
        .gl-score-md .gl-score-max { font-size: 13px; color: var(--gl-ink-soft); }
        .gl-score-lg .gl-score-earned {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 26px;
          line-height: 1;
          font-variant-numeric: lining-nums tabular-nums;
        }
        .gl-score-lg .gl-score-max { font-size: 13px; color: var(--gl-ink-soft); }

        .gl-panel { padding: 0 24px 24px; }
        .gl-panel-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 4px 0 16px;
          border-bottom: 1px solid var(--gl-line-strong);
        }
        .gl-panel-bar:empty { display: none; }
        .gl-panel-note { font-size: 13px; color: var(--gl-ink-soft); }
        .gl-key-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font: inherit;
          font-size: 13px;
          font-weight: 500;
          color: var(--gl-ink);
          background: #fff;
          border: 1px solid var(--gl-line-strong);
          border-radius: 6px;
          padding: 7px 12px;
          cursor: pointer;
        }
        .gl-key-btn:hover { border-color: var(--gl-ink-soft); }
        .gl-note {
          font-size: 14px;
          line-height: 1.6;
          color: var(--gl-ink-soft);
          padding: 16px 0 4px;
          max-width: 36em;
        }

        .gl-q { padding-top: 18px; }
        .gl-q + .gl-q { margin-top: 6px; }
        .gl-q-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 16px;
          padding-bottom: 8px;
          border-bottom: 1px solid var(--gl-line);
        }
        .gl-q-title {
          font-family: 'Spectral', Georgia, serif;
          font-weight: 600;
          font-size: 18px;
          line-height: 1.25;
        }
        .gl-items { list-style: none; }
        .gl-item {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 72px 76px;
          align-items: center;
          gap: 16px;
          padding: 10px 0;
          border-bottom: 1px solid var(--gl-line);
          font-size: 14px;
          line-height: 1.5;
        }
        .gl-item:last-child { border-bottom: none; }
        .gl-items.single .gl-item { grid-template-columns: minmax(0, 1fr) 72px; color: var(--gl-ink-soft); }
        .gl-score-none { font-size: 13px; color: var(--gl-ink-soft); }
        .gl-item .gl-score { text-align: right; }
        .gl-item.lost .gl-score-earned { color: var(--gl-wine); }
        .gl-bar { height: 6px; border-radius: 3px; background: var(--gl-track); overflow: hidden; }
        .gl-bar > span { display: block; height: 100%; background: var(--gl-wine); }

        .gl-students { margin-top: 4px; }
        .gl-student { border-bottom: 1px solid var(--gl-line); }
        .gl-student:last-child { border-bottom: none; }
        .gl-student > summary {
          list-style: none;
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 14px 0;
          cursor: pointer;
        }
        .gl-student > summary::-webkit-details-marker { display: none; }
        .gl-student-name { flex: 1; min-width: 0; font-size: 15px; font-weight: 500; }
        .gl-student-nrp { font-weight: 400; color: var(--gl-ink-soft); font-variant-numeric: tabular-nums; }
        .gl-student[open] .gl-chev { transform: rotate(180deg); }
        .gl-student .gl-breakdown { padding: 0 0 18px 16px; border-left: 2px solid var(--gl-line); margin-left: 4px; }

        .gl-empty {
          background: #fff;
          border: 1px solid var(--gl-line);
          border-radius: 8px;
          padding: 28px 24px;
          font-size: 15px;
          line-height: 1.6;
          color: var(--gl-ink-soft);
        }

        @media (max-width: 640px) {
          .gl-row { padding: 16px; gap: 12px; }
          .gl-pending { display: none; }
          .gl-meta-pending { display: inline; }
          .gl-panel { padding: 0 16px 18px; }
          .gl-score-lg .gl-score-earned { font-size: 22px; }
          .gl-item { grid-template-columns: minmax(0, 1fr) 64px; gap: 12px; }
          .gl-items.single .gl-item { grid-template-columns: minmax(0, 1fr); }
          .gl-bar { display: none; }
          .gl-student .gl-breakdown { padding-left: 12px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .gl-chev { transition: none; }
        }
      `}</style>

      {subjects.length === 0 ? (
        <p className="gl-empty">
          {isAdminView
            ? "Belum ada nilai yang tercatat. Nilai muncul di sini setelah diimpor pada halaman mata kuliah."
            : "Belum ada nilai untuk Anda. Nilai muncul di sini setelah dosen memasukkannya."}
        </p>
      ) : (
        <>
          <div className="gl-toolbar">
            <p className="gl-count">{subjects.length} mata kuliah</p>
            {subjects.length > 1 && (
              <button
                type="button"
                className="gl-link"
                onClick={() =>
                  setExpandedIds(allExpanded ? new Set() : new Set(subjects.map((s) => s.idkuliah)))
                }
              >
                {allExpanded ? "Tutup semua" : "Buka semua"}
              </button>
            )}
          </div>

          <div className="gl-sheet">
            {subjects.map((subject) => {
              const isOpen = expandedIds.has(subject.idkuliah)
              const panelId = `gl-panel-${subject.idkuliah}`
              const me = !isAdminView ? subject.students[0] ?? null : null
              const myMax = me ? maxPoints(me.criteria) : null
              const questionCount = me ? new Set(me.criteria.map((c) => c.judulkriteria)).size : 0
              const canSeeKey = !!subject.kunci_jawaban && (isAdminView || subject.is_published)

              return (
                <section key={subject.idkuliah} className="gl-course">
                  <h3 className="gl-course-h">
                    <button
                      type="button"
                      className="gl-row"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleCourse(subject.idkuliah)}
                    >
                      <span className="gl-row-main">
                        <span className="gl-name">{subject.matkul}</span>
                        <span className="gl-meta">
                          {subject.tahun}
                          {isAdminView ? (
                            <>
                              , {subject.students.length} mahasiswa,{" "}
                              {subject.is_published ? (
                                "dipublikasikan"
                              ) : (
                                <span className="draft">draf, belum terlihat oleh mahasiswa</span>
                              )}
                            </>
                          ) : (
                            <>
                              {questionCount > 0 && `, ${questionCount} soal`}
                              {!subject.is_published && <span className="gl-meta-pending">, menunggu publikasi dosen</span>}
                            </>
                          )}
                        </span>
                      </span>

                      {!isAdminView && (
                        <span className="gl-row-side">
                          {!subject.is_published ? (
                            <span className="gl-pending">Menunggu publikasi dosen</span>
                          ) : (
                            <Score earned={me?.finalGrade ?? null} max={myMax} size="lg" />
                          )}
                        </span>
                      )}

                      <svg className="gl-chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                        <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                  </h3>

                  {isOpen && (
                    <div id={panelId} className="gl-panel">
                      {canSeeKey && (
                        <div className="gl-panel-bar">
                          <span className="gl-panel-note">
                            {isAdminView
                              ? "Kunci jawaban untuk mata kuliah ini."
                              : "Bandingkan jawaban Anda dengan kunci jawaban dosen."}
                          </span>
                          <button
                            type="button"
                            className="gl-key-btn"
                            onClick={() =>
                              setActiveAnswerKey({
                                idkuliah: subject.idkuliah,
                                matkul: subject.matkul,
                                tahun: subject.tahun,
                                content: subject.kunci_jawaban!,
                              })
                            }
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <circle cx="7.5" cy="15.5" r="4.5" />
                              <path d="M10.7 12.3 20 3m-3 3 3 3m-6 0 2 2" />
                            </svg>
                            Lihat kunci jawaban
                          </button>
                        </div>
                      )}

                      {!isAdminView ? (
                        !subject.is_published ? (
                          <p className="gl-note">
                            Dosen belum mempublikasikan nilai mata kuliah ini. Rincian nilai per soal muncul di sini
                            setelah dipublikasikan.
                          </p>
                        ) : me ? (
                          <Breakdown criteria={me.criteria} />
                        ) : (
                          <p className="gl-note">Belum ada nilai Anda untuk mata kuliah ini.</p>
                        )
                      ) : subject.students.length === 0 ? (
                        <p className="gl-note">Belum ada nilai mahasiswa untuk mata kuliah ini.</p>
                      ) : (
                        <div className="gl-students">
                          {subject.students.map((student) => (
                            <details key={student.nrp} className="gl-student">
                              <summary>
                                <span className="gl-student-name">
                                  {student.nama} <span className="gl-student-nrp">{student.nrp}</span>
                                </span>
                                <Score earned={student.finalGrade} max={maxPoints(student.criteria)} />
                                <svg className="gl-chev" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                                  <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </summary>
                              <Breakdown criteria={student.criteria} />
                            </details>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </>
      )}

      <AnswerKeyModal
        isOpen={!!activeAnswerKey}
        onClose={() => setActiveAnswerKey(null)}
        matkul={activeAnswerKey?.matkul ?? ""}
        tahun={activeAnswerKey?.tahun ?? ""}
        content={activeAnswerKey?.content ?? null}
        idkuliah={isAdminView ? activeAnswerKey?.idkuliah : null}
      />
    </div>
  )
}
