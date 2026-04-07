import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, created, ok, serverError } from '@/lib/api'
import { CreateModuleSchema } from '@/lib/validators'

type Ctx = { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const modules = await prisma.module.findMany({
      where: { projectId: params.id },
      orderBy: { createdAt: 'asc' },
      include: {
        _count: { select: { testCases: true, issues: true } },
        moduleUsers: {
          include: { user: { select: { id: true, name: true, image: true } } },
        },
      },
    })
    return ok(modules)
  } catch (e) {
    return serverError(e)
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, CreateModuleSchema)
  if (bodyError) return bodyError

  try {
    const module = await prisma.module.create({
      data: { ...data, projectId: params.id },
    })
    return created(module)
  } catch (e) {
    return serverError(e)
  }
}
