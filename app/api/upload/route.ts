import { NextRequest, NextResponse } from 'next/server'
import { requireSession, serverError } from '@/lib/api'
import { uploadBlob } from '@/lib/blob'
import { Readable } from 'stream'

const ALLOWED_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
]
const MAX_SIZE = 10 * 1024 * 1024 // 10 MB

export async function POST(req: NextRequest) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const formData = await req.formData()
    const file     = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Only .xlsx, .xls, and .csv files are accepted' },
        { status: 415 },
      )
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: 'File exceeds 10 MB limit' }, { status: 413 })
    }

    const buffer   = Buffer.from(await file.arrayBuffer())
    const stream   = Readable.from(buffer)
    const blobName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
    const container = process.env.AZURE_STORAGE_CONTAINER_TEMPLATES ?? 'templates'

    const blobUrl = await uploadBlob(container, blobName, stream, file.type)

    return NextResponse.json({ blobUrl, blobName, size: file.size }, { status: 201 })
  } catch (e) {
    return serverError(e)
  }
}
