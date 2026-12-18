'use client'

import { useState } from 'react'
import Link from 'next/link'
import ImpersonateButton from './ImpersonateButton'

interface Student {
  nrp: string
  nama: string
  email: string
  submitted: boolean
  inGroup: boolean
}

interface CourseCardProps {
  idkuliah: number
  matkul: string
  tahun: string
  total: number
  submitted: number
  allMembers: Student[]
}

export default function CourseCardCollapsible({
  idkuliah,
  matkul,
  tahun,
  total,
  submitted,
  allMembers,
}: CourseCardProps) {
  const pendingCount = allMembers.filter((s) => s.inGroup && !s.submitted).length
  const allDone = pendingCount === 0
  // Courses that still wait on someone start open; finished ones stay out of the way.
  const [isExpanded, setIsExpanded] = useState(!allDone)

  const pct = total > 0 ? Math.round((submitted / total) * 100) : 100
  const titleId = `ad-course-${idkuliah}`
  const panelId = `ad-panel-${idkuliah}`

  // Students who still owe an evaluation first, then the rest by name.
  const rows = [...allMembers].sort((a, b) => {
    const rank = (s: Student) => (s.inGroup && !s.submitted ? 0 : s.inGroup ? 1 : 2)
    return rank(a) - rank(b) || (a.nama || a.nrp).localeCompare(b.nama || b.nrp, 'id')
  })

  return (
    <section className="ad-course" aria-labelledby={titleId}>
      <h3 className="ad-course-h">
        <button
          type="button"
          id={titleId}
          className="ad-course-row"
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <span className="ad-course-main">
            <span className="ad-course-title">{matkul}</span>
            <span className="ad-course-meta">
              <span>{tahun}</span>
              {total > 0 ? (
                <span className={`ad-state ${allDone ? 'done' : 'waiting'}`}>
                  {allDone ? 'Semua sudah mengirim' : `${pendingCount} belum mengirim`}
                </span>
              ) : (
                <span>Belum ada kelompok</span>
              )}
              <span>{allMembers.length} mahasiswa</span>
            </span>
          </span>
          {total > 0 && (
            <span className="ad-course-bar" aria-hidden="true">
              <span className="ad-meter-track" style={{ display: 'block' }}>
                <span className="ad-meter-fill" style={{ display: 'block', width: `${pct}%` }} />
              </span>
              <span>
                {submitted}/{total}
              </span>
            </span>
          )}
          <svg className="ad-chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h3>

      {isExpanded && (
        <div id={panelId}>
          {rows.length === 0 ? (
            <p className="ad-course-empty">Belum ada mahasiswa di mata kuliah ini.</p>
          ) : (
            <div className="ad-table-wrap">
              <table className="ad-table">
                <thead>
                  <tr>
                    <th scope="col">Mahasiswa</th>
                    <th scope="col">Email</th>
                    <th scope="col">Evaluasi</th>
                    <th scope="col">
                      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((student) => (
                    <tr key={student.nrp}>
                      <td className="ad-student">
                        <span className="ad-student-name">{student.nama || student.nrp}</span>
                        <span className="ad-student-nrp">{student.nrp}</span>
                      </td>
                      <td className="ad-email">{student.email}</td>
                      <td>
                        {!student.inGroup ? (
                          <span className="ad-muted">Tidak dalam kelompok</span>
                        ) : student.submitted ? (
                          <span className="ad-state done">Terkirim</span>
                        ) : (
                          <span className="ad-state waiting">Belum mengirim</span>
                        )}
                      </td>
                      <td>
                        <div className="ad-row-actions">
                          <ImpersonateButton email={student.email} nama={student.nama} />
                          <Link href={`/dashboard?viewAs=${student.nrp}`} className="ad-link">
                            Dasbor
                          </Link>
                          <Link href={`/grade?viewAs=${student.nrp}`} className="ad-link">
                            Nilai
                          </Link>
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
}
