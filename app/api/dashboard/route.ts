import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, ok, serverError } from '@/lib/api'

export async function GET(req: NextRequest) {
  const { session, error } = await requireSession()
  if (error) return error

  const { searchParams } = new URL(req.url)
  const projectId = searchParams.get('projectId') ?? undefined
  const moduleId  = searchParams.get('moduleId')  ?? undefined
  const recent    = searchParams.get('recent') === 'true'

  try {
    const moduleWhere = {
      ...(projectId ? { projectId } : {}),
      ...(moduleId  ? { id: moduleId } : {}),
    }
    const issueWhere = {
      module: moduleWhere,
    }

    const [
      totalModules,
      totalTestCases,
      passedTestCases,
      openIssues,
      issuesBySeverity,
      issuesByStatus,
      recentNotifications,
    ] = await Promise.all([
      prisma.module.count({ where: moduleWhere }),

      prisma.testCase.count({ where: { module: moduleWhere } }),

      // Test cases with at least one PASS
      prisma.testCase.count({
        where: {
          module:  moduleWhere,
          results: { some: { status: 'PASS' } },
        },
      }),

      prisma.issue.count({ where: { ...issueWhere, status: { not: 'RESOLVED' } } }),

      prisma.issue.groupBy({
        by:     ['severity'],
        where:  issueWhere,
        _count: { severity: true },
        orderBy: { severity: 'asc' },
      }),

      prisma.issue.groupBy({
        by:     ['status'],
        where:  issueWhere,
        _count: { status: true },
      }),

      // Recent activity (last 20 items across issues + results)
      recent
        ? prisma.issue.findMany({
            where:   issueWhere,
            take:    20,
            orderBy: { createdAt: 'desc' },
            select: {
              id:        true,
              title:     true,
              createdAt: true,
              creator:   { select: { name: true } },
            },
          })
        : Promise.resolve([]),
    ])

    const completionPct =
      totalTestCases === 0 ? 0 : Math.round((passedTestCases / totalTestCases) * 100)

    return ok({
      totalModules,
      totalTestCases,
      passedTestCases,
      completionPct,
      openIssues,
      issuesBySeverity: issuesBySeverity.map((r) => ({
        severity: r.severity,
        count:    r._count.severity,
      })),
      issuesByStatus: issuesByStatus.map((r) => ({
        status: r.status,
        count:  r._count.status,
      })),
      recentActivity: (recentNotifications as Array<{
        id: string; title: string; createdAt: Date; creator: { name: string | null } | null
      }>).map((i) => ({
        text:      `Issue logged: ${i.title}`,
        actor:     i.creator?.name ?? 'Unknown',
        timestamp: i.createdAt.toISOString(),
      })),
    })
  } catch (e) {
    return serverError(e)
  }
}
