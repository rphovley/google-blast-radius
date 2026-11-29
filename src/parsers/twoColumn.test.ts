import { describe, expect, it } from 'vitest'
import { MAX_COLUMNS, parseTwoColumn, siteName, type TwoColumnOutcome } from './twoColumn'

const STORED = ['jane.smith@gmail.com', 'jane@smithdesign.co']

function everyString(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(everyString)
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(everyString)
  return []
}

function matchesOf(outcome: TwoColumnOutcome) {
  if (outcome.refused !== null) throw new Error(`expected a parse, got ${outcome.refused}`)
  return outcome
}

describe('delimiters', () => {
  it('parses a tab-separated paste', () => {
    const result = matchesOf(
      parseTwoColumn('https://www.amazon.com\tjane.smith@gmail.com\nhttps://github.com\tjanesmith', STORED),
    )
    expect(result.rows).toBe(2)
    expect(result.matched).toBe(1)
    expect(result.sites).toEqual(['amazon.com'])
  })

  it('parses a comma-separated paste', () => {
    const result = matchesOf(
      parseTwoColumn('https://www.amazon.com,jane.smith@gmail.com\nhttps://github.com,janesmith', STORED),
    )
    expect(result.rows).toBe(2)
    expect(result.matched).toBe(1)
    expect(result.sites).toEqual(['amazon.com'])
  })

  it('reads both forms of the same list identically', () => {
    const tabbed = 'a.example\tjane.smith@gmail.com\nb.example\tjane@smithdesign.co'
    expect(parseTwoColumn(tabbed, STORED)).toEqual(parseTwoColumn(tabbed.replaceAll('\t', ','), STORED))
  })

  it('reads carriage-return line endings without losing rows', () => {
    const rows = ['a.example.com', 'b.example.com', 'c.example.com', 'd.example.com']
    for (const ending of ['\r', '\r\n', '\n']) {
      const paste = rows.map((site) => `${site}\tjane.smith@gmail.com`).join(ending)
      const result = matchesOf(parseTwoColumn(paste, STORED))
      expect(result.rows).toBe(4)
      expect(result.matched).toBe(4)
      expect(result.sites).toEqual(rows)
    }
  })

  it('refuses a wide row hidden behind a carriage return', () => {
    expect(
      parseTwoColumn('a.example.com\tjane.smith@gmail.com\rb.example.com\tjane.smith@gmail.com\thunter2', STORED),
    ).toEqual({ refused: 'too-many-columns', columns: 3 })
  })

  it('ignores blank lines rather than counting them as rows', () => {
    const result = matchesOf(parseTwoColumn('\na.example,jane.smith@gmail.com\n\n   \n', STORED))
    expect(result.rows).toBe(1)
  })

  it('treats an empty paste as nothing pasted', () => {
    expect(parseTwoColumn('', STORED)).toEqual({ refused: null, rows: 0, matched: 0, sites: [] })
  })
})

describe('refusing more than two columns', () => {
  it('refuses a five-column row, keeping no rows and reporting the width', () => {
    const outcome = parseTwoColumn(
      'https://www.chase.com,jane.smith@gmail.com,hunter2,123456,notes\nhttps://github.com,janesmith,hunter2,654321,notes',
      STORED,
    )
    expect(outcome).toEqual({ refused: 'too-many-columns', columns: 5 })
    expect(outcome).not.toHaveProperty('rows')
    expect(outcome).not.toHaveProperty('sites')
  })

  it('does not retain the refused input', () => {
    const paste = 'https://www.chase.com\tjane.smith@gmail.com\thunter2\t123456\tnotes'
    const outcome = parseTwoColumn(paste, STORED)
    for (const found of everyString(outcome)) {
      expect(paste).not.toContain(found)
    }
    expect(everyString(outcome)).not.toContain('hunter2')
  })

  it('refuses a comma list that happens to carry one stray tab', () => {
    const outcome = parseTwoColumn(
      [
        'https://a.example,jane.smith@gmail.com,hunter2,123456,notes',
        'https://b.example,janesmith,hunter2,654321,a note\twith a tab',
      ].join('\n'),
      STORED,
    )
    expect(outcome.refused).toBe('too-many-columns')
  })

  it('refuses a row whose extra columns follow an unbalanced quote', () => {
    expect(parseTwoColumn('a.example,jane"s vault,hunter2,123456,notes', STORED)).toEqual({
      refused: 'too-many-columns',
      columns: 5,
    })
  })

  it('refuses on the widest row even when other rows are clean', () => {
    const outcome = parseTwoColumn('a.example,jane.smith@gmail.com\nb.example,jane.smith@gmail.com,hunter2', STORED)
    expect(outcome).toEqual({ refused: 'too-many-columns', columns: 3 })
  })

  it('keeps nothing from a row that mixes delimiters and has no usable site column', () => {
    const outcome = parseTwoColumn('https://a.example,hunter2\tjane.smith@gmail.com', STORED)
    if (outcome.refused === null) {
      expect(outcome.matched).toBe(0)
      expect(outcome.sites).toEqual([])
    }
  })

  it('refuses extra columns a paired quote would otherwise hide', () => {
    for (const line of [
      '"old forum\thunter2"s\tjane.smith@gmail.com',
      '"old forum,hun"ter2,jane.smith@gmail.com',
      '"old forum\t"hunter2\tjane.smith@gmail.com',
    ]) {
      expect(parseTwoColumn(line, STORED)).toEqual({ refused: 'too-many-columns', columns: 3 })
    }
  })

  it('refuses a three-column row written with a pipe or with spaces', () => {
    expect(parseTwoColumn('a.example|jane.smith@gmail.com|hunter2', STORED)).toEqual({
      refused: 'too-many-columns',
      columns: 3,
    })
    expect(parseTwoColumn('a.example jane.smith@gmail.com hunter2', STORED)).toEqual({
      refused: 'too-many-columns',
      columns: 3,
    })
  })

  it('accepts a tab-separated row whose url holds a semicolon', () => {
    for (const line of [
      'https://a.example/home;jsessionid=9F4\tjane.smith@gmail.com',
      'https://a.example/s?a=1;b=2\tjane.smith@gmail.com',
    ]) {
      const outcome = parseTwoColumn(line, STORED)
      expect(outcome.refused).toBeNull()
      if (outcome.refused === null) {
        expect(outcome.matched).toBe(1)
        expect(outcome.sites).toEqual(['a.example'])
      }
    }
  })

  it('keeps no name from an unquoted site column that still holds a delimiter', () => {
    for (const line of ['Amazon, Inc.\tjane.smith@gmail.com', 'hunter2,site.com\tjane.smith@gmail.com']) {
      const outcome = parseTwoColumn(line, STORED)
      if (outcome.refused === null) {
        expect(outcome.matched).toBe(0)
        expect(outcome.sites).toEqual([])
      }
    }
  })

  it('does not let a quoted comma inflate the column count', () => {
    const outcome = parseTwoColumn('"Amazon, Inc.",jane.smith@gmail.com', STORED)
    expect(outcome.refused).toBeNull()
    if (outcome.refused === null) expect(outcome.rows).toBe(1)
  })

  it('counts a row whose website column is not a host, but keeps no name from it', () => {
    const result = matchesOf(parseTwoColumn('Old photo forum\tjane.smith@gmail.com\nSome other forum', STORED))
    expect(result.rows).toBe(2)
    expect(result.matched).toBe(0)
    expect(result.sites).toEqual([])
  })

  it('refuses extra columns hidden behind an unbalanced quote at field start', () => {
    expect(parseTwoColumn('"a.example,jane.smith@gmail.com,hunter2,123456,notes', STORED)).toEqual({
      refused: 'too-many-columns',
      columns: 5,
    })
  })

  it('accepts a row whose emptied columns were left behind as trailing separators', () => {
    const result = matchesOf(parseTwoColumn('https://a.example,jane.smith@gmail.com,,,', STORED))
    expect(result.rows).toBe(1)
    expect(result.matched).toBe(1)
    expect(result.sites).toEqual(['a.example'])
  })

  it('refuses a quoted blob that would re-split under a single delimiter', () => {
    const outcome = parseTwoColumn(
      [
        'a.example,jane.smith@gmail.com',
        'b.example,jane.smith@gmail.com',
        'chase.com\t"hunter2,jane.smith@gmail.com,2026-01-01"',
      ].join('\n'),
      STORED,
    )
    if (outcome.refused === null) {
      expect(outcome.sites.join(' ')).not.toContain('hunter2')
      expect(outcome.sites).toEqual(['a.example', 'b.example'])
    }
  })

  it('keeps a password out of the site names when a quoted field hides delimiters', () => {
    const outcome = parseTwoColumn('a.example,"hunter2\tjane.smith@gmail.com\tnotes"', STORED)
    if (outcome.refused === null) expect(outcome.sites.join(' ')).not.toContain('hunter2')
  })

  it('refuses a semicolon-separated export', () => {
    expect(parseTwoColumn('https://chase.com;jane.smith@gmail.com;hunter2;note', STORED)).toEqual({
      refused: 'too-many-columns',
      columns: 4,
    })
  })

  it('refuses a three-column record whose middle cell spans lines', () => {
    for (const paste of [
      'https://bank.example.com,"note\nhunter2",jane.smith@gmail.com',
      'https://bank.example.com,"Recovery info\nhunter2,jane.smith@gmail.com\nkeep safe",jane@smithdesign.co',
      'https://bank.example.com\t"Recovery info\nhunter2\tjane.smith@gmail.com\nkeep"\tjane@smithdesign.co',
      'https://bank.example.com,"note\r\nhunter2",jane.smith@gmail.com',
    ]) {
      const outcome = parseTwoColumn(paste, STORED)
      expect(outcome.refused).toBe('too-many-columns')
    }
  })

  it('keeps a multi-line notes field out of the site names', () => {
    const paste = [
      'https://bank.example.com,"Recovery codes:',
      'hunter2",jane.smith@gmail.com',
      'https://shop.example.com,"backup:',
      'swordfish99",jane@smithdesign.co',
    ].join('\n')
    const outcome = parseTwoColumn(paste, STORED)
    if (outcome.refused === null) {
      expect(outcome.sites.join(' ')).not.toContain('hunter2')
      expect(outcome.sites.join(' ')).not.toContain('swordfish99')
    }
  })

  it('keeps a password out of a quoted website column', () => {
    for (const paste of [
      '"chase.com,hunter2"\tjane.smith@gmail.com',
      '"a.example,hunter2",jane.smith@gmail.com',
      '"chase.com;hunter2"\tjane.smith@gmail.com',
      '"chase.com|hunter2"\tjane.smith@gmail.com',
    ]) {
      const outcome = parseTwoColumn(paste, STORED)
      if (outcome.refused === null) {
        expect(outcome.sites.join(' ')).not.toContain('hunter2')
        expect(outcome.sites).toEqual([])
      }
    }
  })

  it('keeps a password out of a website column dressed up with punctuation', () => {
    for (const paste of [
      '(a.example) hunter2\tjane.smith@gmail.com',
      'a.example. hunter2\tjane.smith@gmail.com',
      '"a.example" hunter2\tjane.smith@gmail.com',
      "'a.example' hunter2\tjane.smith@gmail.com",
      'a.example* hunter2\tjane.smith@gmail.com',
    ]) {
      const outcome = parseTwoColumn(paste, STORED)
      if (outcome.refused === null) expect(outcome.sites.join(' ')).not.toContain('hunter2')
    }
  })

  it('refuses a row whose columns are split by two different delimiters', () => {
    expect(parseTwoColumn('a.example\tjane.smith@gmail.com,hunter2', STORED)).toEqual({
      refused: 'too-many-columns',
      columns: 3,
    })
    expect(parseTwoColumn('a.example\tjane.smith@gmail.com,hunter2,123456', STORED)).toEqual({
      refused: 'too-many-columns',
      columns: 4,
    })
  })

  it('refuses a third column hidden in the username cell', () => {
    for (const [paste, columns] of [
      ['a.example\tyou@gmail.com;hunter2', 3],
      ['a.example\tyou@gmail.com hunter2', 3],
      ['a.example,you@gmail.com|hunter2', 3],
      ['a.example\tyou@gmail.com hunter2 123456', 4],
    ] as Array<[string, number]>) {
      expect(parseTwoColumn(paste, STORED)).toEqual({ refused: 'too-many-columns', columns })
    }
  })

  it('still accepts a two-column row whose website cell holds spaces or a semicolon', () => {
    for (const paste of [
      'Old photo forum\tjane.smith@gmail.com',
      'https://a.example/home;jsessionid=9F4\tjane.smith@gmail.com',
      'https://a.example/my page\tjane.smith@gmail.com',
    ]) {
      expect(parseTwoColumn(paste, STORED).refused).toBeNull()
    }
  })

  it('accepts exactly the column limit', () => {
    const outcome = parseTwoColumn('a.example,jane.smith@gmail.com', STORED)
    expect(MAX_COLUMNS).toBe(2)
    expect(outcome.refused).toBeNull()
  })
})

describe('quoted fields', () => {
  it('reads a quoted comma as one column, not two', () => {
    const result = matchesOf(parseTwoColumn('"Smith, Jane\'s blog","jane.smith@gmail.com"', STORED))
    expect(result.rows).toBe(1)
    expect(result.matched).toBe(0)
  })

  it('reads a quoted comma around a real host as one column', () => {
    const result = matchesOf(parseTwoColumn('"https://chase.com/a,b","jane.smith@gmail.com"', STORED))
    expect(result.rows).toBe(1)
    expect(result.matched).toBe(1)
    expect(result.sites).toEqual(['chase.com'])
  })

  it('refuses a quoted row that really does have three columns', () => {
    expect(parseTwoColumn('"Smith, Jane\'s blog","jane.smith@gmail.com","hunter2"', STORED)).toEqual({
      refused: 'too-many-columns',
      columns: 3,
    })
  })

  it('treats a quote inside a field as an ordinary character', () => {
    const result = matchesOf(parseTwoColumn('a"b.example.com,jane.smith@gmail.com', STORED))
    expect(result.rows).toBe(1)
    expect(result.matched).toBe(0)
  })

  it('reads a doubled quote as one column rather than splitting the row', () => {
    const result = matchesOf(parseTwoColumn('"the ""old"" forum"\tjane.smith@gmail.com', STORED))
    expect(result.rows).toBe(1)
    expect(result.matched).toBe(0)
  })
})

describe('matching against the stored addresses', () => {
  it('drops rows whose username matches no stored address', () => {
    const result = matchesOf(
      parseTwoColumn(
        [
          'a.example\tjane.smith@gmail.com',
          'b.example\tsomeone.else@gmail.com',
          'c.example\tjanesmith',
          'd.example\t',
          'e.example',
        ].join('\n'),
        STORED,
      ),
    )
    expect(result.rows).toBe(5)
    expect(result.matched).toBe(1)
    expect(result.sites).toEqual(['a.example'])
  })

  it('matches the variants Gmail treats as the same address', () => {
    const result = matchesOf(
      parseTwoColumn(
        [
          'a.example\tjanesmith@gmail.com',
          'b.example\tjane.smith+tv@gmail.com',
          'c.example\tJane.Smith@googlemail.com',
        ].join('\n'),
        STORED,
      ),
    )
    expect(result.matched).toBe(3)
  })

  it('does not fold dots on a stored Workspace address', () => {
    const result = matchesOf(parseTwoColumn('a.example\tj.ane@smithdesign.co', STORED))
    expect(result.matched).toBe(0)
  })

  it('does not count a matched row that carries no site name', () => {
    const result = matchesOf(parseTwoColumn(',jane.smith@gmail.com', STORED))
    expect(result.rows).toBe(1)
    expect(result.matched).toBe(0)
    expect(result.sites).toEqual([])
  })

  it('matches nothing when no addresses are stored', () => {
    const result = matchesOf(parseTwoColumn('a.example\tjane.smith@gmail.com', []))
    expect(result.matched).toBe(0)
    expect(result.sites).toEqual([])
  })

  it('reads a tab-separated list where some rows have no username', () => {
    const result = matchesOf(
      parseTwoColumn(
        ['a.example\tjane.smith@gmail.com', 'b.example\tjane.smith@gmail.com', 'c.example', 'd.example'].join('\n'),
        STORED,
      ),
    )
    expect(result.rows).toBe(4)
    expect(result.matched).toBe(2)
  })

  it('reads every row when a paste mixes tab- and comma-separated lines', () => {
    const result = matchesOf(
      parseTwoColumn(
        [
          'a.example\tjane.smith@gmail.com',
          'b.example\tjane.smith@gmail.com',
          'c.example,jane.smith@gmail.com',
          'd.example,jane@smithdesign.co',
        ].join('\n'),
        STORED,
      ),
    )
    expect(result.rows).toBe(4)
    expect(result.matched).toBe(4)
    expect(result.sites).toEqual(['a.example', 'b.example', 'c.example', 'd.example'])
  })

  it('counts 236 rows against two stored addresses', () => {
    const lines: string[] = []
    for (let index = 0; index < 236; index += 1) {
      const username =
        index % 3 === 0 ? 'jane.smith@gmail.com' : index % 3 === 1 ? 'jane@smithdesign.co' : 'someone.else@gmail.com'
      lines.push(`https://site-${index}.example\t${username}`)
    }

    const result = matchesOf(parseTwoColumn(lines.join('\n'), STORED))
    expect(result.rows).toBe(236)
    expect(result.matched).toBe(158)
    expect(result.sites).toHaveLength(158)
  })

  it('keeps one site name when the same site matches on several rows', () => {
    const result = matchesOf(
      parseTwoColumn(
        'https://www.amazon.com\tjane.smith@gmail.com\nhttps://amazon.com/orders\tjane@smithdesign.co',
        STORED,
      ),
    )
    expect(result.matched).toBe(2)
    expect(result.sites).toEqual(['amazon.com'])
  })
})

describe('discarding usernames', () => {
  it('returns no username anywhere in the result', () => {
    const usernames = ['jane.smith@gmail.com', 'jane@smithdesign.co', 'janesmith', 'jane.smith+tv@gmail.com']
    const paste = usernames.map((username, index) => `https://site-${index}.example\t${username}`).join('\n')

    const found = everyString(parseTwoColumn(paste, STORED))
    for (const username of usernames) {
      expect(found).not.toContain(username)
      expect(found.some((entry) => entry.includes(username))).toBe(false)
    }
    expect(found.some((entry) => entry.includes('@'))).toBe(false)
  })

  it('has no username-shaped key on the result', () => {
    const outcome = matchesOf(parseTwoColumn('a.example\tjane.smith@gmail.com', STORED))
    expect(Object.keys(outcome).sort()).toEqual(['matched', 'refused', 'rows', 'sites'])
  })
})

describe('siteName', () => {
  it('reduces a URL to its host, without scheme, www, port or path', () => {
    expect(siteName('https://www.amazon.com/orders?x=1')).toBe('amazon.com')
    expect(siteName('http://GitHub.com:8443/rphovley')).toBe('github.com')
    expect(siteName('notion.so')).toBe('notion.so')
  })

  it('keeps subdomains other than www', () => {
    expect(siteName('https://members.verylongsubdomain.community-forum-archive.example.co.uk/login')).toBe(
      'members.verylongsubdomain.community-forum-archive.example.co.uk',
    )
  })

  it('keeps no name from a website column that is not a host', () => {
    expect(siteName('  Old photo forum  ')).toBe('')
    expect(siteName('"chase.com,hunter2"')).toBe('')
    expect(siteName('(a.example) hunter2')).toBe('')
    expect(siteName('a.example. hunter2')).toBe('')
    expect(siteName('site.com hunter2')).toBe('')
  })

  it('keeps an internationalised or underscored host, with or without a scheme', () => {
    expect(siteName('https://münchen.de/login')).toBe('münchen.de')
    expect(siteName('münchen.de')).toBe('münchen.de')
    expect(siteName('https://my_site.example.com')).toBe('my_site.example.com')
    expect(siteName('https://a.example.')).toBe('a.example')
  })

  it('drops credentials that a password manager wrote into the url', () => {
    expect(siteName('https://jane%40gmail.com:hunter2@www.chase.com/login')).toBe('chase.com')
  })

  it('never echoes back a dotless intranet url that carries a password', () => {
    for (const raw of ['http://admin:hunter2@router/login', 'https://jane:hunter2@localhost:8080/x', 'admin:hunter2@nas']) {
      const name = siteName(raw)
      expect(name).not.toContain('hunter2')
      expect(name).not.toContain(':')
      expect(name).not.toContain('@')
    }
    expect(siteName('http://admin:hunter2@router/login')).toBe('')
  })

  it('reads the website column forms a password manager actually exports', () => {
    const forms: Array<[string, string]> = [
      ['https://www.amazon.com', 'amazon.com'],
      ['http://example.org/login', 'example.org'],
      ['chase.com', 'chase.com'],
      ['www.chase.com', 'chase.com'],
      ['https://sub.domain.example.co.uk/path?q=1#frag', 'sub.domain.example.co.uk'],
      ['https://example.com:8443', 'example.com'],
      ['HTTPS://WWW.EXAMPLE.COM/Login', 'example.com'],
      ['  https://example.com  ', 'example.com'],
      ['https://192.168.1.1/admin', '192.168.1.1'],
      ['https://xn--mnchen-3ya.de', 'xn--mnchen-3ya.de'],
      ['android://abc123==@com.example.app/', 'com.example.app'],
      ['https://accounts.example.com/signin?next=%2Fhome', 'accounts.example.com'],
      ['example.com/path', 'example.com'],
      ['https://user@example.com/x', 'example.com'],
      ['ftp://files.example.com', 'files.example.com'],
    ]
    for (const [raw, expected] of forms) expect(siteName(raw)).toBe(expected)
  })

  it('does not collapse a host to a single label when stripping www', () => {
    expect(siteName('www.com')).toBe('www.com')
    expect(siteName('www.net')).toBe('www.net')
    expect(siteName('https://www.example.com')).toBe('example.com')
  })

  it('keeps an android uri whose certificate hash contains a slash', () => {
    expect(siteName('android://aB/cD==@com.example.app/')).toBe('com.example.app')
  })

  it('keeps no name from a dotless host', () => {
    expect(siteName('the old forum')).toBe('')
    expect(siteName('localhost')).toBe('')
  })

  it('never echoes a field carrying url syntax, even with no scheme and no dotted host', () => {
    for (const raw of [
      'localhost/u/jane.smith@gmail.com',
      'router/login?pw=hunter2',
      '//admin:hunter2@router/x',
      'vault#jane.smith@gmail.com',
    ]) {
      const name = siteName(raw)
      expect(name).not.toContain('hunter2')
      expect(name).not.toContain('@')
      expect(name).not.toMatch(/[/?#]/)
    }
    expect(siteName('localhost/u/jane.smith@gmail.com')).toBe('')
  })

  it('yields no name at all when the host itself is unusable', () => {
    expect(siteName('https://a.example;hunter2')).toBe('')
  })

  it('does not promote a trailing token to a host', () => {
    expect(siteName('site.com@hunter2')).toBe('')
    expect(siteName('jane.smith#@gmail.com')).toBe('')
  })

  it('refuses a bare address written with an at-sign lookalike', () => {
    expect(siteName('jane.smith\uFE6Bgmail.com')).toBe('')
    expect(siteName('jane.smith\uFF20gmail.com')).toBe('')
  })

  it('keeps no name when a host-like word sits beside another word', () => {
    for (const raw of ['site.com hunter2', '"site.com" hunter2', '(site.com) hunter2', 'site.com* hunter2']) {
      expect(siteName(raw)).toBe('')
    }
  })

  it('keeps no name that carries a line break', () => {
    expect(siteName('multi\nline')).toBe('')
  })
})
