import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, ok, notFound, conflict, serverError } from '@/lib/api'
import { UpdateIssueSchema } from '@/lib/validators'
import { emitToProject, emitActivity, emitToUser } from '@/lib/socket'

type Ctx = { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const issue = await prisma.issue.findUnique({
      where: { id: params.id },
      include: {
        module:   { select: { id: true, name: true, projectId: true } },
        testCase: { select: { id: true, title: true } },
        assignee: { select: { id: true, name: true, email: true, image: true } },
        creator:  { select: { id: true, name: true } },
        comments: {
          orderBy: { createdAt: 'asc' },
          include: { author: { select: { id: true, name: true, image: true } } },
        },
      },
    })
    if (!issue) return notFound()
    return ok(issue)
  } catch (e) {
    return serverError(e)
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireSession()
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, UpdateIssueSchema)
  if (bodyError) return bodyError

  try {
    // Optimistic lock check
    if (data.updatedAt) {
      const current = await prisma.issue.findUnique({
        where: { id: params.id },
        select: { updatedAt: true },
      })
      if (!current) return notFound()
      if (current.updatedAt.toISOString() !== data.updatedAt) {
        return conflict('Issue was modified by someone else. Please refresh.')
      }
    }

    const { updatedAt: _omit, ...updateData } = data

    const issue = await prisma.issue.update({
      where: { id: params.id },
      data:  updateData,
      include: {
        module:   { select: { id: true, name: true, projectId: true } },
        assignee: { select: { id: true, name: true } },
      },
    })

    // Real-time emit
    emitToProject(issue.module.projectId, 'issue:updated', {
      issueId:    issue.id,
      status:     issue.status,
      assigneeId: issue.assigneeId,
    })

    // Notify new assignee
    if (data.assigneeId && data.assigneeId !== session!.user.id) {
      await prisma.notification.create({
        data: {
          message: `${session!.user.name} assigned you issue: ${issue.title}`,
          type:    'assignment',
          link:    `/issues/${issue.id}`,
          userId:  data.assigneeId,
        },
      })
      emitToUser(data.assigneeId, 'notification:new', {
        message: `${session!.user.name} assigned you issue: ${issue.title}`,
        link:    `/issues/${issue.id}`,
      })
    }

    emitActivity(
      issue.module.projectId,
      `${session!.user.name} updated issue: ${issue.title}`,
      session!.user.name ?? 'Unknown',
    )

    return ok(issue)
  } catch (e) {
    return serverError(e)
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  try {
    await prisma.issue.delete({ where: { id: params.id } })
    return ok({ deleted: true })
  } catch (e) {
    return serverError(e)
  }
}
