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
    const pu = await prisma.projectUser.upsert({
      where: { projectId_userId: { projectId: params.id, userId: data.userId } },
      update: {},
      create: { projectId: params.id, userId: data.userId },
    })
    return created(pu)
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
    await prisma.projectUser.delete({
      where: { projectId_userId: { projectId: params.id, userId: data.userId } },
    })
    return new Response(null, { status: 204 })
  } catch (e) {
    return serverError(e)
  }
}
