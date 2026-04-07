import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, ok, notFound, serverError } from '@/lib/api'
import { z } from 'zod'

const UpdateUserSchema = z.object({
  role: z.enum(['ADMIN', 'TESTER', 'DEVELOPER']),
})

type Ctx = { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  try {
    const user = await prisma.user.findUnique({
      where: { id: params.id },
      select: {
        id:        true,
        name:      true,
        email:     true,
        role:      true,
        image:     true,
        createdAt: true,
        projectUsers: {
          include: { project: { select: { id: true, name: true } } },
        },
        _count: { select: { assignedIssues: true, testResults: true, comments: true } },
      },
    })
    if (!user) return notFound('User not found')
    return ok(user)
  } catch (e) {
    return serverError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireSession(['ADMIN'])
  if (error) return error

  if (params.id === session!.user.id) {
    return NextResponse.json({ error: 'You cannot change your own role' }, { status: 400 })
  }

  const { data, error: bodyError } = await parseBody(req, UpdateUserSchema)
  if (bodyError) return bodyError

  try {
    const existing = await prisma.user.findUnique({ where: { id: params.id } })
    if (!existing) return notFound('User not found')

    const user = await prisma.user.update({
      where: { id: params.id },
      data:  { role: data.role },
      select: { id: true, name: true, email: true, role: true, updatedAt: true },
    })

    return ok(user)
  } catch (e) {
    return serverError(e)
  }
}
