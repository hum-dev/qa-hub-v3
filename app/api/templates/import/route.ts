import { NextRequest, NextResponse } from 'next/server'
import { requireSession, parseBody, serverError } from '@/lib/api'
import { ImportTemplateSchema } from '@/lib/validators'
import { downloadBlobToBuffer } from '@/lib/blob'
import { prisma } from '@/lib/prisma'
import * as XLSX from 'xlsx'

export async function POST(req: NextRequest) {
  const { session, error } = await requireSession(['ADMIN'])
  if (error) return error

  const { data, error: bodyError } = await parseBody(req, ImportTemplateSchema)
  if (bodyError) return bodyError

  try {
    const buffer   = await downloadBlobToBuffer(data.blobUrl)
    const workbook = XLSX.read(buffer, { type: 'buffer' })
    const sheet    = workbook.Sheets[workbook.SheetNames[0]]
    const rows: Record<string, string>[] = XLSX.utils.sheet_to_json(sheet, { defval: '' })

    const { columnMap, moduleId } = data

    const testCases = rows
      .filter((row) => row[columnMap.title]?.toString().trim())
      .map((row) => ({
        title:       row[columnMap.title]?.toString().trim() ?? '',
        description: columnMap.description ? row[columnMap.description]?.toString().trim() : undefined,
        steps:       columnMap.steps       ? row[columnMap.steps]?.toString().trim()       : undefined,
        expected:    columnMap.expected    ? row[columnMap.expected]?.toString().trim()    : undefined,
        moduleId,
      }))

    if (testCases.length === 0) {
      return NextResponse.json({ error: 'No valid rows found after column mapping' }, { status: 422 })
    }

    const result = await prisma.testCase.createMany({
      data:            testCases,
      skipDuplicates:  true,
    })

    // Save template reference if named
    if (data.templateName) {
      await prisma.template.create({
        data: {
          name:      data.templateName,
          blobUrl:   data.blobUrl,
          createdBy: session!.user.id,
        },
      })
    }

    return NextResponse.json({ created: result.count })
  } catch (e) {
    return serverError(e)
  }
}
