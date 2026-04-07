import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, ok, serverError, getPagination, paginated } from '@/lib/api'

export async function GET(req: NextRequest) {
  const { error } = await requireSession()
  if (error) return error

  const { page, limit, skip } = getPagination(req.url)
  const { searchParams } = new URL(req.url)
  const search = searchParams.get('search') ?? undefined

  try {
    const where = search
      ? {
          OR: [
            { name:  { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: 'asc' },
        select: {
          id:        true,
          name:      true,
          email:     true,
          role:      true,
          image:     true,
          createdAt: true,
        },
      }),
      prisma.user.count({ where }),
    ])

    return paginated(users, total, page, limit)
  } catch (e) {
    return serverError(e)
  }
}
