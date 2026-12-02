import { describe, expect, it } from 'vitest'
import { RARITY_TIERS, isRareTrophy, stackSetLabel, tipDraftKey } from '~/utils/trophy'

describe('trophy tip drafts', () => {
  it('keeps the stored key format, so drafts saved earlier are still found', () => {
    expect(tipDraftKey(12, 345)).toBe('trophy-tip-draft:12:345')
    expect(tipDraftKey(12, '345')).toBe('trophy-tip-draft:12:345')
  })
})

describe('rare trophies', () => {
  it('takes a PSN earn rate strictly below 5%, as the API counts difficult trophies', () => {
    expect(isRareTrophy({ psn_earned_rate: 0 })).toBe(true)
    expect(isRareTrophy({ psn_earned_rate: '4.9' })).toBe(true)
    expect(isRareTrophy({ psn_earned_rate: 5 })).toBe(false)
    expect(isRareTrophy({ psn_earned_rate: '5.0' })).toBe(false)
    expect(isRareTrophy({ psn_earned_rate: 'n/a' })).toBe(false)
  })
})

describe('rarity tiers', () => {
  // The keys of the API's `rarity_counts`, rarest first: the showcase strip renders them in this order.
  it('lists the API count keys from rarest to most common', () => {
    expect(RARITY_TIERS.map(t => t.key)).toEqual(['ultra_rare', 'very_rare', 'rare', 'uncommon', 'common'])
    expect(RARITY_TIERS.map(t => t.rarity)).toEqual(['ULTRA RARE', 'VERY RARE', 'RARE', 'UNCOMMON', 'COMMON'])
  })
})

describe('stacked set labels', () => {
  it('shows the id and the raw region code', () => {
    expect(stackSetLabel({ id: 25119, region: 'AS' })).toBe('#25119 · AS')
    expect(stackSetLabel({ id: 25119, region: null })).toBe('#25119')
  })
})
