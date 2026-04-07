import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, created, ok, serverError } from '@/lib/api'
import { CreateTestResultSchema } from '@/lib/validators'
import { emitToModule, emitActivity } from '@/lib/socket'

type Ctx = { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const results = await prisma.testResult.findMany({
      where: { testCaseId: params.id },
      orderBy: { runAt: 'desc' },
      include: { runBy: { select: { id: true, name: true, image: true } } },
    })
    return ok(results)
  } catch (e) {
    return serverError(e)
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireSession()
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, CreateTestResultSchema)
  if (bodyError) return bodyError

  try {
    const testCase = await prisma.testCase.findUnique({
      where: { id: params.id },
      select: { moduleId: true, title: true, module: { select: { projectId: true } } },
    })
    if (!testCase) return new Response(JSON.stringify({ error: 'TestCase not found' }), { status: 404 })

    const result = await prisma.testResult.create({
      data: {
        status:     data.status,
        comment:    data.comment,
        testCaseId: params.id,
        runById:    session!.user.id,
      },
      include: { runBy: { select: { id: true, name: true } } },
    })

    // Emit live update to everyone in this module
    emitToModule(testCase.moduleId, 'module:testcase-updated', {
      testCaseId: params.id,
      status:     data.status,
      runById:    session!.user.id,
      runByName:  session!.user.name,
    })

    emitActivity(
      testCase.module.projectId,
      `${session!.user.name} marked "${testCase.title}" as ${data.status}`,
      session!.user.name ?? 'Unknown',
    )

    return created(result)
  } catch (e) {
    return serverError(e)
  }
}
