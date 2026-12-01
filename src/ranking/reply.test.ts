import { describe, expect, it } from 'vitest'
import { emptyStore } from '../storage/local'
import type { Stored } from '../types'
import { mergeRankings, parseReply, replyExcerpt, ReplyParseError } from './reply'

const SENT = ['chase.com', 'coinbase.com', 'notion.so']

const REPLY = [
  {
    site: 'chase.com',
    category: 'Finance',
    severity: 'critical',
    reason: 'Bank login goes to Gmail',
    action: 'migrate',
  },
  { site: 'coinbase.com', category: 'Finance', severity: 'high', reason: 'Holds money', action: 'migrate' },
  { site: 'notion.so', category: 'Work', severity: 'medium', reason: 'Notes live here', action: 'migrate' },
]

function storeWith(overrides: Partial<Stored> = {}): Stored {
  return { ...emptyStore(), emails: ['jane.smith@gmail.com'], gmailSites: SENT, ...overrides }
}

function applyReply(store: Stored, text: string, sent: readonly string[]) {
  const outcome = parseReply(text, sent)
  return { store: mergeRankings(store, outcome.rankings), outcome }
}

describe('shapes a reply can arrive in', () => {
  it('parses a bare JSON array', () => {
    const outcome = parseReply(JSON.stringify(REPLY), SENT)
    expect(outcome.matched).toBe(3)
    expect(outcome.rankings.map((entry) => entry.site)).toEqual(SENT)
    expect(outcome.unmatched).toEqual([])
  })

  it('parses the same array inside a ```json fence', () => {
    const fenced = `\`\`\`json\n${JSON.stringify(REPLY, null, 2)}\n\`\`\``
    expect(parseReply(fenced, SENT)).toEqual(parseReply(JSON.stringify(REPLY), SENT))
  })

  it('parses the same array inside an unlabelled fence', () => {
    const fenced = `\`\`\`\n${JSON.stringify(REPLY)}\n\`\`\``
    expect(parseReply(fenced, SENT)).toEqual(parseReply(JSON.stringify(REPLY), SENT))
  })

  it('parses a fenced array that Claude introduced with a sentence first', () => {
    const replied = `Here are the rankings for your 3 sites:\n\n\`\`\`json\n${JSON.stringify(REPLY)}\n\`\`\`\n\nLet me know if you want these re-ordered.`
    expect(parseReply(replied, SENT)).toEqual(parseReply(JSON.stringify(REPLY), SENT))
  })

  it('parses an unfenced array that prose runs into, as copying from the chat gives you', () => {
    const replied = `Here are the rankings:\n${JSON.stringify(REPLY)}\nLet me know if you want them re-ordered.`
    expect(parseReply(replied, SENT)).toEqual(parseReply(JSON.stringify(REPLY), SENT))
  })

  it('finds the rankings when Claude fenced something else first', () => {
    const replied = `I read this list:\n\n\`\`\`\nchase.com  gmail login\n\`\`\`\n\nHere they are:\n\n\`\`\`json\n${JSON.stringify(REPLY)}\n\`\`\``
    expect(parseReply(replied, SENT)).toEqual(parseReply(JSON.stringify(REPLY), SENT))
  })

  it('parses an unfenced array even when the prose before it has brackets of its own', () => {
    const replied = `I used [the severity scale] you gave me. ${JSON.stringify(REPLY)} Hope that helps!`
    expect(parseReply(replied, SENT)).toEqual(parseReply(JSON.stringify(REPLY), SENT))
  })

  it('parses an unfenced array when the prose after it has brackets of its own', () => {
    const replied = `Here you go. ${JSON.stringify(REPLY)} Severities use your scale [critical|high|medium|low].`
    expect(parseReply(replied, SENT)).toEqual(parseReply(JSON.stringify(REPLY), SENT))
  })

  it('parses an array when prose on both sides carries brackets', () => {
    const replied = `I used [your scale] here. ${JSON.stringify(REPLY)} Ping me [any time].`
    expect(parseReply(replied, SENT)).toEqual(parseReply(JSON.stringify(REPLY), SENT))
  })

  it('is not fooled by a bracket inside a reason string', () => {
    const tricky = [{ ...REPLY[0], reason: 'Uses [brackets] and a ] in the text' }]
    expect(parseReply(`Note: ${JSON.stringify(tricky)} done.`, SENT).rankings[0]?.reason).toBe(
      'Uses [brackets] and a ] in the text',
    )
  })

  it('still refuses prose that carries no array at all', () => {
    expect(() => parseReply('Sure! I ranked them all as [critical] for you.', SENT)).toThrow(ReplyParseError)
  })

  it('parses an array padded with blank lines', () => {
    expect(parseReply(`\n\n  ${JSON.stringify(REPLY)}  \n\n`, SENT).matched).toBe(3)
  })

  it('reads every field Claude was asked for', () => {
    expect(parseReply(JSON.stringify(REPLY), SENT).rankings[0]).toEqual({
      site: 'chase.com',
      category: 'Finance',
      severity: 'critical',
      reason: 'Bank login goes to Gmail',
      action: 'migrate',
    })
  })
})

describe('tolerated oddities', () => {
  it('falls back to low for a severity it does not recognise', () => {
    const reply = [{ ...REPLY[0], severity: 'catastrophic' }]
    expect(parseReply(JSON.stringify(reply), SENT).rankings[0]?.severity).toBe('low')
  })

  it('falls back to low for a missing severity rather than throwing', () => {
    const reply = [{ site: 'chase.com', category: 'Finance', reason: 'Money', action: 'migrate' }]
    expect(parseReply(JSON.stringify(reply), SENT).rankings[0]?.severity).toBe('low')
  })

  it('reads severity whatever case Claude wrote it in', () => {
    const reply = [{ ...REPLY[0], severity: ' Critical ' }]
    expect(parseReply(JSON.stringify(reply), SENT).rankings[0]?.severity).toBe('critical')
  })

  it('falls back to migrate for an action it does not recognise', () => {
    const reply = [{ ...REPLY[0], action: 'ponder' }]
    expect(parseReply(JSON.stringify(reply), SENT).rankings[0]?.action).toBe('migrate')
  })

  it('keeps delete when Claude asked for it', () => {
    const reply = [{ ...REPLY[0], action: 'DELETE' }]
    expect(parseReply(JSON.stringify(reply), SENT).rankings[0]?.action).toBe('delete')
  })

  it('matches a site whatever case Claude echoed it in, and stores the name we sent', () => {
    const reply = [{ ...REPLY[0], site: 'Chase.COM' }]
    const outcome = parseReply(JSON.stringify(reply), SENT)
    expect(outcome.matched).toBe(1)
    expect(outcome.rankings[0]?.site).toBe('chase.com')
  })

  it('counts an entry with no site as malformed rather than as an unsent site', () => {
    const reply = [REPLY[0], { severity: 'high' }, { site: 'never-sent.example', severity: 'low' }]
    const outcome = parseReply(JSON.stringify(reply), SENT)
    expect({ malformed: outcome.malformed, unsent: outcome.unsent }).toEqual({ malformed: 1, unsent: 1 })
  })

  it('separates a site already ranked in an earlier batch from one never on the list', () => {
    const reply = [
      { ...REPLY[0], site: 'coinbase.com' },
      { ...REPLY[0], site: 'never-sent.example' },
    ]
    const outcome = parseReply(JSON.stringify(reply), ['chase.com'], { ranked: ['coinbase.com'], known: SENT })
    expect({ elsewhere: outcome.elsewhere, unsent: outcome.unsent }).toEqual({ elsewhere: 1, unsent: 1 })
  })

  it('treats re-pasting a reply whose sites are all ranked as already-handled, not unknown', () => {
    const outcome = parseReply(JSON.stringify(REPLY), [], { ranked: SENT, known: SENT })
    expect({ elsewhere: outcome.elsewhere, unsent: outcome.unsent, matched: outcome.matched }).toEqual({
      elsewhere: 3,
      unsent: 0,
      matched: 0,
    })
  })

  it('tells a site from a later batch apart from one already ranked and one never listed', () => {
    const reply = [
      { ...REPLY[0], site: 'chase.com' },
      { ...REPLY[0], site: 'coinbase.com' },
      { ...REPLY[0], site: 'notion.so' },
      { ...REPLY[0], site: 'never-sent.example' },
    ]
    const outcome = parseReply(JSON.stringify(reply), ['chase.com'], {
      ranked: ['coinbase.com'],
      known: SENT,
    })
    expect({
      matched: outcome.matched,
      elsewhere: outcome.elsewhere,
      later: outcome.later,
      unsent: outcome.unsent,
    }).toEqual({ matched: 1, elsewhere: 1, later: 1, unsent: 1 })
  })

  it('keeps the first entry when Claude names the same site twice', () => {
    const reply = [REPLY[0], { ...REPLY[0], reason: 'second opinion' }]
    const outcome = parseReply(JSON.stringify(reply), SENT)
    expect(outcome.matched).toBe(1)
    expect(outcome.duplicates).toBe(1)
    expect(outcome.rankings[0]?.reason).toBe('Bank login goes to Gmail')
  })
})

describe('a reply naming sites we did not send', () => {
  const reply = [REPLY[0], { ...REPLY[0], site: 'never-sent.example' }, { ...REPLY[0], site: 'also-not-sent.example' }]
  const outcome = parseReply(JSON.stringify(reply), SENT)

  it('drops the entries we did not ask about and reports how many', () => {
    expect(outcome.unsent).toBe(2)
    expect(outcome.rankings.map((entry) => entry.site)).toEqual(['chase.com'])
  })

  it('reports how many of the sites we sent were matched', () => {
    expect({ matched: outcome.matched, sent: outcome.sent }).toEqual({ matched: 1, sent: 3 })
  })

  it('leaves our unmatched sites unranked so the next batch can carry them', () => {
    expect(outcome.unmatched).toEqual(['coinbase.com', 'notion.so'])
    const merged = mergeRankings(storeWith(), outcome.rankings)
    expect(Object.keys(merged.rankings)).toEqual(['chase.com'])
  })

  it('writes nothing for a site it dropped', () => {
    const merged = mergeRankings(storeWith(), outcome.rankings)
    expect(merged.rankings['never-sent.example']).toBeUndefined()
    expect(merged.rankings['also-not-sent.example']).toBeUndefined()
  })
})

describe('a reply that cannot be read', () => {
  const PROSE = 'Sure! Here are the rankings for your 150 sites:'

  it('throws rather than guessing', () => {
    expect(() => parseReply(PROSE, SENT)).toThrow(ReplyParseError)
  })

  it('throws for JSON that is not an array of rankings', () => {
    for (const text of ['{"site": "chase.com"}', '[]', '"chase.com"', '[1, 2, 3]', '[{"severity": "high"}]']) {
      expect(() => parseReply(text, SENT)).toThrow(ReplyParseError)
    }
  })

  it('throws for an array left half-copied', () => {
    expect(() => parseReply(JSON.stringify(REPLY).slice(0, 60), SENT)).toThrow(ReplyParseError)
  })

  it('carries an excerpt of what it read so the screen can show it', () => {
    try {
      parseReply(PROSE, SENT)
      throw new Error('expected a ReplyParseError')
    } catch (error) {
      expect(error).toBeInstanceOf(ReplyParseError)
      expect((error as ReplyParseError).excerpt).toBe(PROSE)
    }
  })

  it('leaves the store byte-identical when it throws', () => {
    const store = storeWith({
      rankings: {
        'coinbase.com': {
          site: 'coinbase.com',
          category: 'Finance',
          severity: 'high',
          reason: 'Holds money',
          action: 'migrate',
        },
      },
    })
    const before = JSON.stringify(store)
    for (const text of [PROSE, '[]', 'null', '']) {
      expect(() => applyReply(store, text, SENT)).toThrow(ReplyParseError)
      expect(JSON.stringify(store)).toBe(before)
    }
  })

  it('writes nothing partial when a later entry is the unreadable one', () => {
    const store = storeWith()
    const before = JSON.stringify(store)
    expect(() => applyReply(store, `[${JSON.stringify(REPLY[0])}, {broken`, SENT)).toThrow(ReplyParseError)
    expect(JSON.stringify(store)).toBe(before)
  })
})

describe('applyReply', () => {
  it('returns a store holding the rankings it parsed, leaving the original alone', () => {
    const store = storeWith()
    const before = JSON.stringify(store)
    const { store: next, outcome } = applyReply(store, JSON.stringify(REPLY), SENT)
    expect(outcome.matched).toBe(3)
    expect(Object.keys(next.rankings)).toEqual(SENT)
    expect(JSON.stringify(store)).toBe(before)
  })

  it('keeps rankings from an earlier batch', () => {
    const first = applyReply(storeWith(), JSON.stringify([REPLY[0]]), SENT).store
    const second = applyReply(first, JSON.stringify([REPLY[1]]), SENT).store
    expect(Object.keys(second.rankings)).toEqual(['chase.com', 'coinbase.com'])
  })

  it('changes nothing else in the store', () => {
    const store = storeWith({ ssoSites: ['Notion'], progress: { 'chase.com': { status: 'todo', steps: {} } } })
    const next = applyReply(store, JSON.stringify(REPLY), SENT).store
    expect({ ...next, rankings: {} }).toEqual({ ...store, rankings: {} })
  })
})

describe('replyExcerpt', () => {
  it('collapses whitespace so the excerpt reads as one line', () => {
    expect(replyExcerpt('  Sure!\n\n  Here   you go  ')).toBe('Sure! Here you go')
  })

  it('caps a long reply rather than showing all of it', () => {
    const excerpt = replyExcerpt('x'.repeat(500))
    expect(excerpt).toHaveLength(161)
    expect(excerpt.endsWith('…')).toBe(true)
  })
})
