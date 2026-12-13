import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/src/lib/auth"
import { prisma } from "@/app/src/lib/prisma"
import { isAdminEmail } from "@/app/src/lib/admin"

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!isAdminEmail(session.user.email)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const students = await prisma.userNilai.findMany({
      select: {
        nrp: true,
        nama: true,
        email: true,
      },
      orderBy: { nrp: "asc" },
    })

    return NextResponse.json({ students })
  } catch (error) {
    console.error("Error fetching students:", error)
    return NextResponse.json({ error: "Gagal mengambil daftar mahasiswa" }, { status: 500 })
  }
}
