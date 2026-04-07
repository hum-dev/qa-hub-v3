import { getServerSession } from 'next-auth'
import { NextResponse } from 'next/server'
import { authOptions } from '@/lib/auth'
import { ZodSchema } from 'zod'
import type { Role } from '@prisma/client'

// ─── Auth helpers ─────────────────────────────────────────────────────────────

export async function requireSession(allowedRoles?: Role[]) {
  const session = await getServerSession(authOptions)
  if (!session?.user) {
    return { session: null, error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }
  if (allowedRoles && !allowedRoles.includes(session.user.role)) {
    return { session: null, error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
  return { session, error: null }
}

// ─── Body parsing + Zod validation ───────────────────────────────────────────

export async function parseBody<T>(req: Request, schema: ZodSchema<T>): Promise<
  { data: T; error: null } | { data: null; error: NextResponse }
> {
  try {
    const json = await req.json()
    const result = schema.safeParse(json)
    if (!result.success) {
      return {
        data: null,
        error: NextResponse.json(
          { error: 'Validation failed', issues: result.error.flatten() },
          { status: 422 },
        ),
      }
    }
    return { data: result.data, error: null }
  } catch {
    return {
      data: null,
      error: NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }),
    }
  }
}

// ─── Pagination ───────────────────────────────────────────────────────────────

export function getPagination(url: string) {
  const { searchParams } = new URL(url)
  const page  = Math.max(1, Number(searchParams.get('page')  ?? 1))
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') ?? 20)))
  return { page, limit, skip: (page - 1) * limit }
}

export function paginated<T>(data: T[], total: number, page: number, limit: number) {
  return NextResponse.json({ data, total, page, limit, pages: Math.ceil(total / limit) })
}

// ─── Standard responses ───────────────────────────────────────────────────────

export const ok      = (data: unknown, status = 200) => NextResponse.json(data, { status })
export const created = (data: unknown)               => NextResponse.json(data, { status: 201 })
export const noContent = ()                          => new NextResponse(null, { status: 204 })
export const notFound = (msg = 'Not found')          => NextResponse.json({ error: msg }, { status: 404 })
export const conflict = (msg = 'Conflict')           => NextResponse.json({ error: msg }, { status: 409 })
export const serverError = (e: unknown) => {
  console.error(e)
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}
