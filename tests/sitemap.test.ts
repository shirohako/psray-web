import { describe, expect, it } from 'vitest'
import { isPrivatePath, robotsText, sitemapUrl } from '../shared/sitemap'

describe('sitemap discovery', () => {
  it('keeps private routes excluded, slows ClaudeBot, shuts out SEO-tool crawlers and advertises the index', () => {
    expect(robotsText('https://psray.net/sitemap.xml')).toBe([
      'User-agent: *',
      'Disallow: /admin',
      'Disallow: /settings',
      'Disallow: /me',
      'Disallow: /sync',
      'Disallow: /auth',
      '',
      'User-agent: ClaudeBot',
      'Crawl-delay: 2',
      'Disallow: /admin',
      'Disallow: /settings',
      'Disallow: /me',
      'Disallow: /sync',
      'Disallow: /auth',
      '',
      'User-agent: AhrefsBot',
      'User-agent: DotBot',
      'User-agent: MJ12bot',
      'User-agent: SemrushBot',
      'Disallow: /',
      '',
      'Sitemap: https://psray.net/sitemap.xml',
      '',
    ].join('\n'))
    expect(() => sitemapUrl('javascript:alert(1)')).toThrow()
  })
})

describe('private paths', () => {
  it('match by whole path segment', () => {
    expect(isPrivatePath('/settings')).toBe(true)
    expect(isPrivatePath('/settings/profile')).toBe(true)
    expect(isPrivatePath('/me/tips')).toBe(true)
    expect(isPrivatePath('/meta')).toBe(false)
    expect(isPrivatePath('/trophies')).toBe(false)
  })
})
