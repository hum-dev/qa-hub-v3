import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, created, serverError } from '@/lib/api'
import { AssignUserSchema } from '@/lib/validators'

type Ctx = { params: { id: string } }

export async function POST(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, AssignUserSchema)
  if (bodyError) return bodyError

  try {
    const mu = await prisma.moduleUser.upsert({
      where: { moduleId_userId: { moduleId: params.id, userId: data.userId } },
      update: {},
      create: { moduleId: params.id, userId: data.userId },
    })
    return created(mu)
  } catch (e) {
    return serverError(e)
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, AssignUserSchema)
  if (bodyError) return bodyError

  try {
    await prisma.moduleUser.delete({
      where: { moduleId_userId: { moduleId: params.id, userId: data.userId } },
    })
    return new Response(null, { status: 204 })
  } catch (e) {
    return serverError(e)
  }
}
