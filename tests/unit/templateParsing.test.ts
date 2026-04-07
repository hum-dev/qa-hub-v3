import { describe, it, expect } from 'vitest'
import * as XLSX from 'xlsx'

// Replicate the parse logic from /api/templates/parse so we can unit test it
function parseWorkbook(buffer: Buffer): {
  headers: string[]
  rows:    string[][]
  totalRows: number
  sheetNames: string[]
} {
  const workbook   = XLSX.read(buffer, { type: 'buffer' })
  const sheetNames = workbook.SheetNames
  const firstSheet = workbook.Sheets[sheetNames[0]]

  const raw: string[][] = XLSX.utils.sheet_to_json(firstSheet, {
    header: 1,
    defval: '',
  }) as string[][]

  if (raw.length === 0) throw new Error('Empty spreadsheet')

  const headers = (raw[0] ?? []).map(String)
  const rows    = raw.slice(1, 11).map((r) => headers.map((_, i) => String(r[i] ?? '')))

  return { headers, rows, totalRows: raw.length - 1, sheetNames }
}

// Replicate the column-mapping logic from /api/templates/import
function mapRows(
  rows: Record<string, string>[],
  columnMap: { title: string; description?: string; steps?: string; expected?: string },
  moduleId: string,
) {
  return rows
    .filter((row) => row[columnMap.title]?.toString().trim())
    .map((row) => ({
      title:       row[columnMap.title]?.toString().trim() ?? '',
      description: columnMap.description ? row[columnMap.description]?.toString().trim() : undefined,
      steps:       columnMap.steps       ? row[columnMap.steps]?.toString().trim()       : undefined,
      expected:    columnMap.expected    ? row[columnMap.expected]?.toString().trim()    : undefined,
      moduleId,
    }))
}

function makeBuffer(data: Record<string, string>[]) {
  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }))
}

describe('parseWorkbook', () => {
  const sampleData = [
    { 'Test Name': 'Login works', Steps: 'Open browser\nGo to /login', Expected: 'See dashboard', Notes: 'P0' },
    { 'Test Name': 'Logout works', Steps: 'Click logout button', Expected: 'Redirect to /login', Notes: '' },
    { 'Test Name': '  ', Steps: '', Expected: '', Notes: '' }, // blank title row
  ]

  it('extracts headers from first row', () => {
    const buf    = makeBuffer(sampleData)
    const result = parseWorkbook(buf)
    expect(result.headers).toEqual(['Test Name', 'Steps', 'Expected', 'Notes'])
  })

  it('returns data rows (excluding header)', () => {
    const buf    = makeBuffer(sampleData)
    const result = parseWorkbook(buf)
    expect(result.totalRows).toBe(sampleData.length)
  })

  it('returns at most 10 preview rows', () => {
    const bigData = Array.from({ length: 50 }, (_, i) => ({ Title: `TC-${i}`, Steps: 'step' }))
    const result  = parseWorkbook(makeBuffer(bigData))
    expect(result.rows.length).toBeLessThanOrEqual(10)
  })

  it('reports all sheet names', () => {
    const buf    = makeBuffer(sampleData)
    const result = parseWorkbook(buf)
    expect(result.sheetNames).toContain('Sheet1')
  })
})

describe('mapRows — column mapping', () => {
  const rawRows = [
    { 'Test Name': 'Login works', Steps: 'Go to login page', Expected: 'See dashboard' },
    { 'Test Name': 'Logout works', Steps: 'Click logout', Expected: 'Redirected to /login' },
    { 'Test Name': '', Steps: 'nothing', Expected: '' }, // blank title — should be filtered
  ]
  const moduleId = 'module-001'

  it('maps title column correctly', () => {
    const result = mapRows(rawRows, { title: 'Test Name' }, moduleId)
    expect(result[0].title).toBe('Login works')
  })

  it('filters rows with blank titles', () => {
    const result = mapRows(rawRows, { title: 'Test Name' }, moduleId)
    expect(result).toHaveLength(2)
  })

  it('maps optional columns when provided', () => {
    const result = mapRows(rawRows, { title: 'Test Name', steps: 'Steps', expected: 'Expected' }, moduleId)
    expect(result[0].steps).toBe('Go to login page')
    expect(result[0].expected).toBe('See dashboard')
  })

  it('leaves optional fields undefined when not mapped', () => {
    const result = mapRows(rawRows, { title: 'Test Name' }, moduleId)
    expect(result[0].steps).toBeUndefined()
    expect(result[0].description).toBeUndefined()
  })

  it('assigns moduleId to every row', () => {
    const result = mapRows(rawRows, { title: 'Test Name' }, moduleId)
    expect(result.every((r) => r.moduleId === moduleId)).toBe(true)
  })

  it('trims whitespace from cell values', () => {
    const rows = [{ Title: '  Login test  ', Steps: '  open browser  ' }]
    const result = mapRows(rows, { title: 'Title', steps: 'Steps' }, moduleId)
    expect(result[0].title).toBe('Login test')
    expect(result[0].steps).toBe('open browser')
  })
})
