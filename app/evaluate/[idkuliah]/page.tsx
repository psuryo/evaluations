import { getServerSession } from "next-auth"
import { redirect, notFound } from "next/navigation"
import Link from "next/link"
import { prisma } from "@/app/src/lib/prisma"
import EvaluationForm from "../EvaluationForm"
import LogoutButton from "../../dashboard/LogoutButton"

async function getEvaluationData(nrp: string, idkuliah: number) {
  const [course, groupMembership, kriteriaList, submission] =
    await Promise.all([
      prisma.kuliah.findUnique({ where: { idkuliah } }),
      prisma.group.findFirst({ where: { nrp, idkuliah } }),
      prisma.kriteria.findMany({ orderBy: { bobot: "desc" } }),
      prisma.submission.findFirst({ where: { nrp, idkuliah } }),
    ])

  if (!course) return null

  if (!groupMembership?.group_id) {
    // No group assignment — auto-create a submission so it doesn't block grade access
    if (!submission) {
      await prisma.submission.create({ data: { nrp, idkuliah } })
    }
    return { course, peers: [], kriteriaList, alreadySubmitted: true, noGroup: true, existingEvaluations: {} }
  }

  const groupMembers = await prisma.group.findMany({
    where: { group_id: groupMembership.group_id, idkuliah, NOT: { nrp } },
    select: { nrp: true },
  })

  const peerNrps = groupMembers.map((m) => m.nrp).filter(Boolean) as string[]

  const peers = await prisma.userNilai.findMany({
    where: { nrp: { in: peerNrps } },
    select: { nrp: true, nama: true },
  })

  // Load existing evaluations if submission exists
  const existingEvaluations: Record<string, Record<string, number>> = {}
  let isComplete = false
  let hasIncompleteSubmission = false

  if (peerNrps.length === 0) {
    // No peers to evaluate = automatically complete
    isComplete = true
  } else if (submission) {
    const evaluations = await prisma.evaluations.findMany({
      where: { evaluator_nrp: nrp, idkuliah },
    })

    // Rebuild scores structure from database
    evaluations.forEach((ev) => {
      if (!existingEvaluations[ev.idkriteria!]) {
        existingEvaluations[ev.idkriteria!] = {}
      }
      existingEvaluations[ev.idkriteria!][ev.evaluated_nrp!] = ev.score || 0
    })

    // Check if all criteria columns sum to 100
    const allComplete = kriteriaList.every((k) => {
      const total = peerNrps.reduce((sum, pnrp) => sum + (existingEvaluations[k.idkriteria]?.[pnrp] ?? 0), 0)
      return total === 100
    })

    isComplete = allComplete
    hasIncompleteSubmission = !allComplete && evaluations.length > 0
  }

  return {
    course,
    peers,
    kriteriaList,
    alreadySubmitted: isComplete,
    hasIncompleteSubmission,
    noGroup: false,
    existingEvaluations,
  }
}

export default async function EvaluateCourse({
  params,
}: {
  params: Promise<{ idkuliah: string }>
}) {
  const { idkuliah: idkuliahParam } = await params
  const session = await getServerSession()
  if (!session?.user?.email) redirect("/login")

  const idkuliah = parseInt(idkuliahParam)
  if (isNaN(idkuliah)) notFound()

  const student = await prisma.userNilai.findUnique({
    where: { email: session.user.email },
  })
  if (!student) redirect("/evaluate")

  const data = await getEvaluationData(student.nrp, idkuliah)
  if (!data) notFound()

  const userInitial = (session.user.email ?? "?").charAt(0).toUpperCase()

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .ev-root { min-height: 100dvh; background: #f5f4f0; font-family: 'Sora', system-ui, sans-serif; color: #111; }

        .ev-topbar {
          background: #fff;
          border-bottom: 0.5px solid rgba(0,0,0,0.08);
          padding: 0 40px;
          height: 56px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          position: sticky; top: 0; z-index: 10;
        }
        .ev-topbar-left { display: flex; align-items: center; gap: 12px; }
        .ev-back { font-size: 13px; color: #6b6b6b; text-decoration: none; transition: color 0.15s; }
        .ev-back:hover { color: #555; }
        .ev-divider { font-size: 13px; color: #ddd; }
        .ev-wordmark { font-family: 'Sora', system-ui, sans-serif; font-size: 19px; color: #111; letter-spacing: -0.3px; text-decoration: none; }
        .ev-user { display: flex; align-items: center; gap: 10px; }
        .ev-avatar { width: 30px; height: 30px; border-radius: 50%; background: #141414; color: #efefef; font-size: 12px; font-weight: 500; display: flex; align-items: center; justify-content: center; }
        .ev-email { font-size: 13px; color: #666666; }
        .ev-logout {
          font-family: 'Sora', system-ui, sans-serif;
          font-size: 13px;
          color: #666666;
          background: none;
          border: 0.5px solid rgba(0,0,0,0.12);
          border-radius: 6px;
          padding: 5px 12px;
          cursor: pointer;
          transition: color 0.15s, border-color 0.15s;
        }
        .ev-logout:hover { color: #111; border-color: rgba(0,0,0,0.3); }

        .ev-body { max-width: 600px; margin: 0 auto; padding: 48px 40px 80px; }

        .ev-course-tag {
          display: inline-flex;
          align-items: center;
          font-size: 12px;
          font-weight: 500;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #6b6b6b;
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.08);
          border-radius: 20px;
          padding: 4px 12px;
          margin-bottom: 16px;
        }
        .ev-heading { font-family: 'Sora', system-ui, sans-serif; font-size: 30px; font-weight: 600; color: #111; margin-bottom: 4px; }
        .ev-sub { font-size: 14px; color: #6B7280; font-weight: 300; margin-bottom: 36px; line-height: 1.5; text-align: justify; }
        .ev-sub strong { font-weight: 500; color: #5f5f5f; }

        .ev-no-group {
          background: #fff;
          border: 0.5px solid rgba(0,0,0,0.07);
          border-radius: 12px;
          padding: 32px 24px;
          text-align: center;
          color: #6b6b6b;
          font-size: 14px;
          font-weight: 300;
          line-height: 1.6;
        }

        @media (max-width: 640px) {
          .ev-body { padding: 28px 20px 60px; }
          .ev-topbar { padding: 0 20px; }
          .ev-email { display: none; }
        }
      `}</style>

      <div className="ev-root">
        <header className="ev-topbar">
          <div className="ev-topbar-left">
            <Link href="/evaluate" className="ev-back">← Semua mata kuliah</Link>
            <span className="ev-divider">/</span>
            <Link href="/dashboard" className="ev-wordmark">evaluations</Link>
          </div>
          <div className="ev-user">
            <span className="ev-email">{session.user.email}</span>
            <div className="ev-avatar">{userInitial}</div>
            <LogoutButton className="ev-logout" />
          </div>
        </header>

        <div className="ev-body">
          <span className="ev-course-tag">{data.course.tahun ?? "—"}</span>
          <h1 className="ev-heading">{data.course.matkul ?? "Mata kuliah tanpa nama"}</h1>
          <p className="ev-sub">
            Bagikan <strong>100 poin</strong> di antara anggota kelompok Anda berdasarkan kontribusi mereka terhadap proyek. Pertimbangkan setiap aspek penilaian dengan cermat.
          </p>

          {data.noGroup ? (
            <div className="ev-no-group">
              Anda belum dimasukkan ke kelompok untuk mata kuliah ini.<br />
              Hubungi dosen pengampu.
            </div>
          ) : (
            <EvaluationForm
              evaluatorNrp={student.nrp}
              peers={data.peers}
              kriteriaList={data.kriteriaList}
              alreadySubmitted={data.alreadySubmitted}
              hasIncompleteSubmission={data.hasIncompleteSubmission}
              idkuliah={idkuliah}
              existingEvaluations={data.existingEvaluations}
            />
          )}
        </div>
      </div>
    </>
  )
}
