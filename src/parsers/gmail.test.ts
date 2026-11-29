import { describe, expect, it } from 'vitest'
import {
  addressesMatch,
  isValidAddress,
  matchesAny,
  normalizeAddress,
  parseAddress,
  variantsOf,
} from './gmail'

describe('normalizeAddress on Gmail addresses', () => {
  it('treats dotted, undotted, tagged and googlemail forms as one address', () => {
    const canonical = 'janesmith@gmail.com'
    expect(normalizeAddress('jane.smith@gmail.com')).toBe(canonical)
    expect(normalizeAddress('janesmith@gmail.com')).toBe(canonical)
    expect(normalizeAddress('jane.smith+shopping@gmail.com')).toBe(canonical)
    expect(normalizeAddress('jane.smith@googlemail.com')).toBe(canonical)
    expect(normalizeAddress('j.a.n.e.s.m.i.t.h+anything@googlemail.com')).toBe(canonical)
  })

  it('is case-insensitive across the local part and the domain', () => {
    expect(normalizeAddress('Jane.Smith@Gmail.com')).toBe('janesmith@gmail.com')
    expect(normalizeAddress('JANE.SMITH@GOOGLEMAIL.COM')).toBe('janesmith@gmail.com')
  })

  it('ignores surrounding whitespace', () => {
    expect(normalizeAddress('  jane.smith@gmail.com \n')).toBe('janesmith@gmail.com')
  })
})

describe('normalizeAddress on non-Gmail domains', () => {
  it('does not strip dots, so two different mailboxes stay different', () => {
    expect(normalizeAddress('jane@smithdesign.co')).toBe('jane@smithdesign.co')
    expect(normalizeAddress('j.ane@smithdesign.co')).toBe('j.ane@smithdesign.co')
    expect(addressesMatch('jane@smithdesign.co', 'j.ane@smithdesign.co')).toBe(false)
  })

  it('keeps the domain as given rather than folding it to gmail.com', () => {
    expect(normalizeAddress('jane@smithdesign.co')).not.toContain('gmail.com')
  })

  it('still strips a +tag, which Google-hosted mail routes to the same mailbox', () => {
    expect(normalizeAddress('jane+invoices@smithdesign.co')).toBe('jane@smithdesign.co')
    expect(addressesMatch('jane+invoices@smithdesign.co', 'jane@smithdesign.co')).toBe(true)
  })
})

describe('addresses that must not parse', () => {
  it.each([
    ['empty', ''],
    ['no at sign', 'janesmith'],
    ['nothing before the at sign', '@gmail.com'],
    ['nothing after the at sign', 'jane@'],
    ['domain with no dot', 'jane@localhost'],
    ['domain starting with a dot', 'jane@.gmail.com'],
    ['domain ending with a dot', 'jane@gmail.com.'],
    ['internal whitespace', 'jane smith@gmail.com'],
    ['an internal tab, as pasted from a spreadsheet', 'jane\tsmith@gmail.com'],
    ['an internal newline, as pasted from an export', 'jane\nsmith@gmail.com'],
    ['a tab inside the domain', 'jane@gmail\t.com'],
    ['consecutive dots in the domain', 'jane@gmail..com'],
  ])('rejects %s', (_label, input) => {
    expect(parseAddress(input)).toBeNull()
    expect(normalizeAddress(input)).toBeNull()
    expect(isValidAddress(input)).toBe(false)
  })

  it('rejects an address whose local part is nothing but a tag', () => {
    expect(normalizeAddress('+shopping@gmail.com')).toBeNull()
  })

  it('rejects an address whose local part is only dots', () => {
    expect(normalizeAddress('...@gmail.com')).toBeNull()
  })
})

describe('a +tag containing an @ does not break parsing', () => {
  it('rejects it cleanly instead of throwing', () => {
    expect(() => parseAddress('jane.smith+foo@bar@gmail.com')).not.toThrow()
    expect(parseAddress('jane.smith+foo@bar@gmail.com')).toBeNull()
  })

  it('refuses a stray @ rather than silently canonicalising it to a different mailbox', () => {
    expect(normalizeAddress('jane.smith+foo@bar@gmail.com')).toBeNull()
    expect(normalizeAddress('jane@bar@gmail.com')).toBeNull()
    expect(addressesMatch('jane@bar@gmail.com', 'janebar@gmail.com')).toBe(false)
  })

  it('still accepts a + tag with no stray @', () => {
    expect(normalizeAddress('jane.smith+foo.bar@gmail.com')).toBe('janesmith@gmail.com')
  })
})

describe('parseAddress kind', () => {
  it('labels gmail.com and googlemail.com as gmail', () => {
    expect(parseAddress('jane@gmail.com')?.kind).toBe('gmail')
    expect(parseAddress('jane@googlemail.com')?.kind).toBe('gmail')
  })

  it('labels every other domain as workspace', () => {
    expect(parseAddress('jane@smithdesign.co')?.kind).toBe('workspace')
    expect(parseAddress('jane@example.org')?.kind).toBe('workspace')
  })
})

describe('matchesAny', () => {
  const stored = ['jane.smith@gmail.com', 'jane@smithdesign.co']

  it('matches a stored Gmail address through any of its variations', () => {
    expect(matchesAny('janesmith@googlemail.com', stored)).toBe(true)
    expect(matchesAny('jane.smith+tv@gmail.com', stored)).toBe(true)
  })

  it('matches a stored workspace address exactly', () => {
    expect(matchesAny('jane@smithdesign.co', stored)).toBe(true)
  })

  it('does not match a different mailbox on a workspace domain', () => {
    expect(matchesAny('j.ane@smithdesign.co', stored)).toBe(false)
  })

  it('does not match an unrelated address', () => {
    expect(matchesAny('someone.else@gmail.com', stored)).toBe(false)
  })

  it('returns false for an unparseable candidate rather than throwing', () => {
    expect(matchesAny('not-an-address', stored)).toBe(false)
  })

  it('returns false against an empty stored list', () => {
    expect(matchesAny('jane.smith@gmail.com', [])).toBe(false)
  })
})

describe('variantsOf', () => {
  it('lists the dot-stripped, +tag and googlemail forms for a Gmail address', () => {
    expect(variantsOf('jane.smith@gmail.com')).toEqual([
      'janesmith@gmail.com',
      'jane.smith+shopping@gmail.com',
      'jane.smith@googlemail.com',
    ])
  })

  it('omits a variant identical to the address as entered', () => {
    expect(variantsOf('janesmith@gmail.com')).toEqual([
      'janesmith+shopping@gmail.com',
      'janesmith@googlemail.com',
    ])
  })

  it('normalizes a googlemail address into the gmail.com forms', () => {
    expect(variantsOf('jane.smith@googlemail.com')).toEqual([
      'janesmith@gmail.com',
      'jane.smith+shopping@gmail.com',
    ])
  })

  it('returns nothing for a workspace address, since no variation rule applies', () => {
    expect(variantsOf('jane@smithdesign.co')).toEqual([])
  })

  it('returns nothing for an unparseable address', () => {
    expect(variantsOf('nope')).toEqual([])
  })

  it('never lists the address exactly as entered, even when it carries a tag', () => {
    const entered = 'janesmith+shopping@gmail.com'
    expect(variantsOf(entered)).not.toContain(entered)
    expect(variantsOf(entered)).toEqual(['janesmith@gmail.com', 'janesmith@googlemail.com'])
  })

  it('never lists the address as entered when it is dotted and tagged', () => {
    const entered = 'jane.smith+shopping@gmail.com'
    expect(variantsOf(entered)).not.toContain(entered)
  })

  it('every listed variant matches the address it came from', () => {
    const entered = 'jane.smith@gmail.com'
    for (const variant of variantsOf(entered)) {
      expect(addressesMatch(variant, entered)).toBe(true)
    }
  })
})
