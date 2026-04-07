import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, ok, notFound, serverError } from '@/lib/api'
import { UpdateModuleSchema } from '@/lib/validators'

type Ctx = { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const module = await prisma.module.findUnique({
      where: { id: params.id },
      include: {
        project: { select: { id: true, name: true } },
        moduleUsers: {
          include: { user: { select: { id: true, name: true, email: true, role: true, image: true } } },
        },
        _count: { select: { testCases: true, issues: true } },
      },
    })
    if (!module) return notFound()
    return ok(module)
  } catch (e) {
    return serverError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, UpdateModuleSchema)
  if (bodyError) return bodyError

  try {
    const module = await prisma.module.update({
      where: { id: params.id },
      data,
    })
    return ok(module)
  } catch (e) {
    return serverError(e)
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  try {
    await prisma.module.delete({ where: { id: params.id } })
    return ok({ deleted: true })
  } catch (e) {
    return serverError(e)
  }
}
