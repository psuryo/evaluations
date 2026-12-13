import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import KelompokShell from "./KelompokShell"
import KelompokList from "./KelompokList"
import { isAdminEmail } from "@/app/src/lib/admin"

export const metadata = { title: "Penilaian Kelompok | evaluations" }

export default async function KelompokPage() {
  const session = await getServerSession()
  if (!session?.user?.email) redirect("/login")
  if (!isAdminEmail(session.user.email)) redirect("/dashboard")

  return (
    <KelompokShell email={session.user.email}>
      <KelompokList />
    </KelompokShell>
  )
}
