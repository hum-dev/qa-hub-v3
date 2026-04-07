import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, ok, notFound, serverError } from '@/lib/api'
import { UpdateProjectSchema } from '@/lib/validators'

type Ctx = { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const project = await prisma.project.findUnique({
      where: { id: params.id },
      include: {
        modules: {
          orderBy: { createdAt: 'asc' },
          include: {
            _count: { select: { testCases: true, issues: true } },
          },
        },
        projectUsers: {
          include: { user: { select: { id: true, name: true, email: true, role: true } } },
        },
      },
    })
    if (!project) return notFound()
    return ok(project)
  } catch (e) {
    return serverError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, UpdateProjectSchema)
  if (bodyError) return bodyError

  try {
    const project = await prisma.project.update({
      where: { id: params.id },
      data,
    })
    return ok(project)
  } catch (e) {
    return serverError(e)
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  try {
    await prisma.project.delete({ where: { id: params.id } })
    return ok({ deleted: true })
  } catch (e) {
    return serverError(e)
  }
}
