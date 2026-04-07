import { NextRequest, NextResponse } from 'next/server'
import { requireSession } from '@/lib/api'
import { prisma } from '@/lib/prisma'
import * as XLSX from 'xlsx'

export async function POST(req: NextRequest) {
  const { session, error } = await requireSession(['ADMIN'])
  if (error) return error

  try {
    const { fileBase64, moduleId, columnMap, templateName } = await req.json()

    if (!fileBase64 || !moduleId || !columnMap?.title) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const buffer   = Buffer.from(fileBase64, 'base64')
    const workbook = XLSX.read(buffer, { type: 'buffer' })
    const sheet    = workbook.Sheets[workbook.SheetNames[0]]
    const rows: Record<string, string>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' })

    const testCases = rows
      .filter((row) => row[columnMap.title]?.toString().trim())
      .map((row) => ({
        title:       row[columnMap.title]?.toString().trim() ?? '',
        description: columnMap.description ? row[columnMap.description]?.toString().trim() || undefined : undefined,
        steps:       columnMap.steps       ? row[columnMap.steps]?.toString().trim()       || undefined : undefined,
        expected:    columnMap.expected    ? row[columnMap.expected]?.toString().trim()    || undefined : undefined,
        moduleId,
      }))

    if (testCases.length === 0) {
      return NextResponse.json({ error: 'No valid rows found after column mapping' }, { status: 422 })
    }

    const result = await prisma.testCase.createMany({ data: testCases, skipDuplicates: true })

    // Save template record (without blobUrl since we're in direct mode)
    if (templateName) {
      await prisma.template.create({
        data: { name: templateName, blobUrl: 'direct-upload', createdBy: session!.user.id },
      })
    }

    return NextResponse.json({ created: result.count })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Import failed' }, { status: 500 })
  }
}
