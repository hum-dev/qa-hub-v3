import { NextRequest, NextResponse } from 'next/server'
import { requireSession } from '@/lib/api'
import * as XLSX from 'xlsx'

export async function POST(req: NextRequest) {
  const { error } = await requireSession()
  if (error) return error

  try {
    const { fileBase64, fileName } = await req.json()
    if (!fileBase64) {
      return NextResponse.json({ error: 'No file data provided' }, { status: 400 })
    }

    const buffer   = Buffer.from(fileBase64, 'base64')
    const workbook = XLSX.read(buffer, { type: 'buffer' })
    const sheetNames = workbook.SheetNames
    const firstSheet = workbook.Sheets[sheetNames[0]]

    const raw: string[][] = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' }) as string[][]

    if (raw.length === 0) {
      return NextResponse.json({ error: 'Spreadsheet appears to be empty' }, { status: 422 })
    }

    const headers = (raw[0] ?? []).map(String)
    const rows    = raw.slice(1, 11).map((r) => headers.map((_, i) => String(r[i] ?? '')))

    return NextResponse.json({ headers, rows, sheetNames, totalRows: raw.length - 1, fileBase64, fileName })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Failed to parse file' }, { status: 500 })
  }
}
