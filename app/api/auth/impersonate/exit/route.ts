import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/src/lib/auth"
import { logImpersonation } from "@/app/src/lib/authLog"

export async function POST() {
  try {
    const cookieStore = await cookies()
    const target = cookieStore.get("impersonate")?.value ?? null
    cookieStore.delete("impersonate")

    if (target) {
      const session = await getServerSession(authOptions)
      await logImpersonation("end", {
        adminEmail: session?.user?.email ?? null,
        targetEmail: target,
      })
    }

    return NextResponse.json({
      success: true,
      message: "Exited impersonation mode",
    })
  } catch (error) {
    console.error("Error clearing impersonation:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
