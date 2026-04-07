import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, getPagination, paginated, created, serverError } from '@/lib/api'
import { CreateTestCaseSchema } from '@/lib/validators'

type Ctx = { params: { id: string } }

export async function GET(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  const { page, limit, skip } = getPagination(req.url)

  try {
    const where = { moduleId: params.id }
    const [testCases, total] = await Promise.all([
      prisma.testCase.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'asc' },
        include: {
          results: {
            orderBy: { runAt: 'desc' },
            take: 1,
            include: { runBy: { select: { id: true, name: true } } },
          },
          _count: { select: { issues: true, results: true } },
        },
      }),
      prisma.testCase.count({ where }),
    ])
    return paginated(testCases, total, page, limit)
  } catch (e) {
    return serverError(e)
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, CreateTestCaseSchema)
  if (bodyError) return bodyError

  try {
    const testCase = await prisma.testCase.create({
      data: { ...data, moduleId: params.id },
    })
    return created(testCase)
  } catch (e) {
    return serverError(e)
  }
}
