import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, parseBody, ok, created, serverError } from '@/lib/api'
import { CreateCommentSchema } from '@/lib/validators'
import { emitToUser, emitActivity } from '@/lib/socket'

type Ctx = { params: { id: string } }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const comments = await prisma.comment.findMany({
      where: { issueId: params.id },
      orderBy: { createdAt: 'asc' },
      include: { author: { select: { id: true, name: true, image: true } } },
    })
    return ok(comments)
  } catch (e) {
    return serverError(e)
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireSession()
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, CreateCommentSchema)
  if (bodyError) return bodyError

  try {
    const issue = await prisma.issue.findUnique({
      where: { id: params.id },
      select: { title: true, module: { select: { projectId: true } } },
    })

    const comment = await prisma.comment.create({
      data: {
        body:     data.body,
        issueId:  params.id,
        authorId: session!.user.id,
      },
      include: { author: { select: { id: true, name: true, image: true } } },
    })

    // ── @mention logic ────────────────────────────────────────────────────
    const rawMentions = data.body.match(/@([\w.]+)/g) ?? []
    const usernames   = rawMentions.map((m) => m.slice(1)) // strip @

    if (usernames.length > 0) {
      const mentionedUsers = await prisma.user.findMany({
        where: { name: { in: usernames } },
        select: { id: true, name: true },
      })

      await Promise.all(
        mentionedUsers
          .filter((u) => u.id !== session!.user.id) // don't notify yourself
          .map(async (u) => {
            const notif = await prisma.notification.create({
              data: {
                message: `${session!.user.name} mentioned you in: ${issue?.title ?? 'an issue'}`,
                type:    'mention',
                link:    `/issues/${params.id}`,
                userId:  u.id,
              },
            })
            emitToUser(u.id, 'notification:new', {
              id:        notif.id,
              message:   notif.message,
              link:      notif.link,
              createdAt: notif.createdAt,
            })
          }),
      )
    }

    if (issue?.module.projectId) {
      emitActivity(
        issue.module.projectId,
        `${session!.user.name} commented on issue: ${issue.title}`,
        session!.user.name ?? 'Unknown',
      )
    }

    return created(comment)
  } catch (e) {
    return serverError(e)
  }
}
