import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, ok, notFound, conflict, serverError } from '@/lib/api'
import { UpdateTestCaseSchema } from '@/lib/validators'

type Ctx = { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const testCase = await prisma.testCase.findUnique({
      where: { id: params.id },
      include: {
        module:  { select: { id: true, name: true, projectId: true } },
        results: {
          orderBy: { runAt: 'desc' },
          take: 5,
          include: { runBy: { select: { id: true, name: true, image: true } } },
        },
        issues: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { id: true, title: true, severity: true, status: true },
        },
      },
    })
    if (!testCase) return notFound()
    return ok(testCase)
  } catch (e) {
    return serverError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, UpdateTestCaseSchema)
  if (bodyError) return bodyError

  try {
    // Optimistic lock check
    if (data.updatedAt) {
      const current = await prisma.testCase.findUnique({
        where:  { id: params.id },
        select: { updatedAt: true },
      })
      if (!current) return notFound()
      if (current.updatedAt.toISOString() !== data.updatedAt) {
        return conflict('Test case was modified by someone else. Please refresh.')
      }
    }

    const { updatedAt: _omit, ...updateData } = data

    const testCase = await prisma.testCase.update({
      where: { id: params.id },
      data:  updateData,
    })
    return ok(testCase)
  } catch (e) {
    return serverError(e)
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  try {
    await prisma.testCase.delete({ where: { id: params.id } })
    return ok({ deleted: true })
  } catch (e) {
    return serverError(e)
  }
}
