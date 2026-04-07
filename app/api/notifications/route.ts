import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, ok, serverError } from '@/lib/api'

export async function GET(_req: NextRequest) {
  const { session, error } = await requireSession()
  if (error) return error

  try {
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where:   { userId: session!.user.id },
        orderBy: { createdAt: 'desc' },
        take:    20,
      }),
      prisma.notification.count({
        where: { userId: session!.user.id, read: false },
      }),
    ])
    return ok({ notifications, unreadCount })
  } catch (e) {
    return serverError(e)
  }
}

export async function PATCH(_req: NextRequest) {
  const { session, error } = await requireSession()
  if (error) return error

  try {
    await prisma.notification.updateMany({
      where: { userId: session!.user.id, read: false },
      data:  { read: true },
    })
    return ok({ updated: true })
  } catch (e) {
    return serverError(e)
  }
}
