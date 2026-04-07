import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireSession, ok, serverError } from '@/lib/api'
import { z } from 'zod'

const CreateUserSchema = z.object({
  name:      z.string().min(1, 'Name is required').max(100),
  email:     z.string().email('Invalid email address'),
  role:      z.enum(['ADMIN', 'TESTER', 'DEVELOPER']).default('TESTER'),
  projectId: z.string().cuid().optional(), // optionally assign to a project immediately
})

export async function POST(req: NextRequest) {
  const { error } = await requireSession(['ADMIN'])
  if (error) return error

  try {
    const body   = await req.json()
    const parsed = CreateUserSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 422 },
      )
    }

    const { name, email, role, projectId } = parsed.data

    // Check for duplicate email
    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json({ error: 'A user with this email already exists' }, { status: 409 })
    }

    // Create user (no password — they will log in via Azure AD B2C or dev credentials)
    const user = await prisma.user.create({
      data: {
        name,
        email,
        role,
        ...(projectId
          ? { projectUsers: { create: { projectId } } }
          : {}),
      },
      select: {
        id:        true,
        name:      true,
        email:     true,
        role:      true,
        createdAt: true,
      },
    })

    return NextResponse.json(user, { status: 201 })
  } catch (e) {
    return serverError(e)
  }
}
