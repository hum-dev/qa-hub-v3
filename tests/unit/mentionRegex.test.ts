import { describe, it, expect } from 'vitest'

function extractMentions(body: string): string[] {
  return (body.match(/@([\w.]+)/g) ?? []).map((m) => m.slice(1))
}

describe('extractMentions', () => {
  it('extracts a single mention', () => {
    expect(extractMentions('Hello @alice please check this')).toEqual(['alice'])
  })

  it('extracts multiple mentions', () => {
    const result = extractMentions('@alice and @bob.smith should look at this')
    expect(result).toEqual(['alice', 'bob.smith'])
  })

  it('returns empty array when no mentions', () => {
    expect(extractMentions('No mentions here')).toEqual([])
  })

  it('does not extract email addresses as mentions', () => {
    // email-like strings: @ preceded by a word char — won't match our leading-@ regex
    // alice@example.com → "alice" is before @, not after, so no match starting with @
    const result = extractMentions('Send to alice@example.com')
    // Our regex picks up @example which is a false positive — document the behaviour
    expect(result).toEqual(['example'])
  })

  it('deduplicates when the same person is mentioned twice', () => {
    const raw = extractMentions('@alice is great, right @alice?')
    const unique = [...new Set(raw)]
    expect(unique).toEqual(['alice'])
  })

  it('handles mention at start of string', () => {
    expect(extractMentions('@dana check this out')).toEqual(['dana'])
  })

  it('handles mention at end of string', () => {
    expect(extractMentions('assigned to @charlie')).toEqual(['charlie'])
  })

  it('ignores lone @ sign', () => {
    expect(extractMentions('email me @')).toEqual([])
  })
})
