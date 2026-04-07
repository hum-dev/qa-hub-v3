import { NextRequest, NextResponse } from 'next/server'
import { requireSession, parseBody, serverError } from '@/lib/api'
import { ParseTemplateSchema } from '@/lib/validators'
import { downloadBlobToBuffer } from '@/lib/blob'
import * as XLSX from 'xlsx'

export async function POST(req: NextRequest) {
  const { error } = await requireSession()
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, ParseTemplateSchema)
  if (bodyError) return bodyError

  try {
    const buffer   = await downloadBlobToBuffer(data.blobUrl)
    const workbook = XLSX.read(buffer, { type: 'buffer' })

    const sheetNames = workbook.SheetNames
    const firstSheet = workbook.Sheets[sheetNames[0]]

    // Parse as array-of-arrays for column mapping
    const raw: string[][] = XLSX.utils.sheet_to_json(firstSheet, {
      header: 1,
      defval: '',
    }) as string[][]

    if (raw.length === 0) {
      return NextResponse.json({ error: 'Spreadsheet appears to be empty' }, { status: 422 })
    }

    const headers = (raw[0] ?? []).map(String)
    const rows    = raw.slice(1, 11).map((r) => headers.map((_, i) => String(r[i] ?? '')))

    return NextResponse.json({ headers, rows, sheetNames, totalRows: raw.length - 1 })
  } catch (e) {
    return serverError(e)
  }
}
