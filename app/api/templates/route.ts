import { requireSession, ok, serverError } from '@/lib/api'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const { error } = await requireSession()
  if (error) return error

  try {
    const templates = await prisma.template.findMany({
      orderBy: { createdAt: 'desc' },
    })
    return ok(templates)
  } catch (e) {
    return serverError(e)
  }
}
