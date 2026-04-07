import { z } from 'zod'

// ─── Project ─────────────────────────────────────────────────────────────────

export const CreateProjectSchema = z.object({
  name:        z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional(),
})

export const UpdateProjectSchema = z.object({
  name:        z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
})

// ─── Module ───────────────────────────────────────────────────────────────────

export const CreateModuleSchema = z.object({
  name:        z.string().min(1, 'Name is required').max(100),
  description: z.string().max(500).optional(),
})

export const UpdateModuleSchema = z.object({
  name:        z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
})

// ─── Test Case ────────────────────────────────────────────────────────────────

export const CreateTestCaseSchema = z.object({
  title:       z.string().min(1, 'Title is required').max(200),
  description: z.string().max(1000).optional(),
  steps:       z.string().optional(),
  expected:    z.string().optional(),
})

export const UpdateTestCaseSchema = z.object({
  title:       z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  steps:       z.string().optional(),
  expected:    z.string().optional(),
  updatedAt:   z.string().datetime().optional(),
})

// ─── Test Result ──────────────────────────────────────────────────────────────

export const CreateTestResultSchema = z.object({
  status:  z.enum(['PASS', 'FAIL', 'BLOCKED']),
  comment: z.string().max(1000).optional(),
})

// ─── Issue ────────────────────────────────────────────────────────────────────

export const CreateIssueSchema = z.object({
  title:       z.string().min(1, 'Title is required').max(200),
  description: z.string().max(5000).optional(),
  severity:    z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  testCaseId:  z.string().cuid().optional(),
  assigneeId:  z.string().cuid().optional(),
})

export const UpdateIssueSchema = z.object({
  title:       z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  severity:    z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']).optional(),
  status:      z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']).optional(),
  assigneeId:  z.string().cuid().nullable().optional(),
  updatedAt:   z.string().datetime().optional(), // optimistic lock
})

// ─── Comment ──────────────────────────────────────────────────────────────────

export const CreateCommentSchema = z.object({
  body: z.string().min(1, 'Comment cannot be empty').max(5000),
})

// ─── Template ─────────────────────────────────────────────────────────────────

export const ParseTemplateSchema = z.object({
  blobUrl: z.string().url(),
})

export const ImportTemplateSchema = z.object({
  blobUrl:     z.string().url(),
  moduleId:    z.string().cuid(),
  templateName: z.string().min(1).max(100).optional(),
  columnMap: z.object({
    title:       z.string(),
    description: z.string().optional(),
    steps:       z.string().optional(),
    expected:    z.string().optional(),
  }),
})

// ─── User assignment ──────────────────────────────────────────────────────────

export const AssignUserSchema = z.object({
  userId: z.string().cuid(),
})

// ─── Pagination ───────────────────────────────────────────────────────────────

export const PaginationSchema = z.object({
  page:  z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
})

export type PaginationParams = z.infer<typeof PaginationSchema>
