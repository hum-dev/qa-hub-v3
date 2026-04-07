import { NextRequest } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, ok, created, serverError } from '@/lib/api'
import { z } from 'zod'

type Ctx = { params: { id: string } }

// GET – list projects this user is assigned to
export async function GET(_req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error
  try {
    const assignments = await prisma.projectUser.findMany({
      where:   { userId: params.id },
      include: { project: { select: { id: true, name: true, description: true } } },
    })
    return ok(assignments.map((a) => a.project))
  } catch (e) { return serverError(e) }
}

const Schema = z.object({ projectId: z.string().cuid() })

// POST – assign this user to a project
export async function POST(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error
  try {
    const body   = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return new Response(JSON.stringify({ error: 'Invalid projectId' }), { status: 422 })
    const pu = await prisma.projectUser.upsert({
      where:  { projectId_userId: { projectId: parsed.data.projectId, userId: params.id } },
      update: {},
      create: { projectId: parsed.data.projectId, userId: params.id },
    })
    return created(pu)
  } catch (e) { return serverError(e) }
}

// DELETE – remove this user from a project
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error
  try {
    const body   = await req.json()
    const parsed = Schema.safeParse(body)
    if (!parsed.success) return new Response(JSON.stringify({ error: 'Invalid projectId' }), { status: 422 })
    await prisma.projectUser.delete({
      where: { projectId_userId: { projectId: parsed.data.projectId, userId: params.id } },
    })
    return new Response(null, { status: 204 })
  } catch (e) { return serverError(e) }
}
