import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

// Resolve the same @ alias used by Next when exercising the real TypeScript helpers.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      return nextResolve(new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href, context)
    }
    return nextResolve(specifier, context)
  },
})
const { allTags, articleTypeOf, documentTitle, displayDescription, isIndexableTag, postsForTag, summaryHeading, tagPath } = await import('../lib/blog/seo.ts')
const { articleKeywords } = await import('../lib/seo/schema.ts')
const { renderPostContent } = await import('../lib/blog/render-content.ts')

test('search titles retain the complete headline and explicit SEO title', () => {
  const title = 'Krameri on Music, Identity, and the Freedom to Create'
  assert.equal(documentTitle({ title }), `${title} | KTWK`)
  assert.equal(documentTitle({ title, seoTitle: '  A complete custom headline  ' }), 'A complete custom headline | KTWK')
  assert.equal(documentTitle({ title, seoTitle: 'Arsu bhai KTWK' }), 'Arsu bhai KTWK')
})

test('publication tags lead to the blog and synonymous Indian indie topics share an archive', () => {
  const posts = [
    { tags: ['KTWK', 'Indian independent music'], keywords: [] },
    { tags: ['Kezual Talks w Kant', 'Indian indie music'], keywords: [] },
  ]
  assert.equal(tagPath('ktwk'), '/blog')
  assert.equal(tagPath('Kezual Talks w Kant'), '/blog')
  assert.equal(tagPath('Indian independent music'), '/blog/tag/indian-indie-music')
  assert.deepEqual(allTags(posts), [{ slug: 'indian-indie-music', label: 'Indian indie music' }])
  assert.equal(postsForTag(posts, 'Indian indie music').length, 2)
  assert.equal(isIndexableTag(posts, 'KTWK'), false)
  assert.equal(isIndexableTag(posts, 'Indian indie music'), true)
})

test('descriptions use article-specific text without generic boilerplate', () => {
  const description = 'Bharg talks about his upcoming music, the people he has worked with, how he learned production, his family, the artists he listens to, and what it feels like to keep building a creative life.'
  const actual = displayDescription({ metaDescription: description })
  assert.equal(actual, description)
  assert.equal(displayDescription({ title: 'Bharg', excerpt: 'A casual conversation about music.', content: '' }), 'A casual conversation about music. Read on Kezual Talks w Kant (KTWK).')
})

test('only multi-post topic archives are indexable, with each post counted once', () => {
  const first = { tags: ['Bharg Kale', 'Music'], keywords: ['music'] }
  const second = { tags: ['music'], keywords: [] }
  assert.equal(isIndexableTag([], 'music'), false)
  assert.equal(isIndexableTag([first], 'music'), false)
  assert.equal(isIndexableTag([first, second], 'music'), true)
  assert.equal(isIndexableTag([first, second], 'bharg-kale'), false)
})

test('future interview titles use the verified subject and article type when no override exists', () => {
  const post = {
    title: 'Vidhu Kota making music videos that actually feel human.',
    articleType: 'interview',
    guestName: 'Vidhu Kota',
  }
  assert.equal(documentTitle(post), 'Vidhu Kota Interview: making music videos that actually feel human | KTWK')
  assert.equal(summaryHeading(post), 'In this interview with Vidhu Kota')
})

test('artist articles expose the requested artist plus KTWK and blog search phrases', () => {
  const keywords = articleKeywords({ title: 'Artist interview', guestName: 'Artist Name', tags: [] })
  assert.ok(keywords.includes('Artist Name KTWK'))
  assert.ok(keywords.includes('Artist Name blog'))
  assert.ok(keywords.includes('Artist Name Kezual Talks w Kant'))
})

test('manual SEO overrides survive deterministic defaults', () => {
  const post = {
    title: 'An expressive editorial headline',
    articleType: 'interview',
    guestName: 'Artist Name',
    seoTitle: 'Artist Name on a Specific Creative Turning Point',
  }
  assert.equal(documentTitle(post), 'Artist Name on a Specific Creative Turning Point | KTWK')
})

test('reviews are inferred and labelled as reviews rather than interviews', () => {
  const legacyReview = { title: 'A New Beginning: Renaissance', slug: 'renaissance-album-review-by-Kayze', tags: ['album'] }
  assert.equal(articleTypeOf(legacyReview), 'review')
  assert.equal(summaryHeading({ ...legacyReview, guestName: 'Kayze' }), 'About this Kayze review')
})

test('rendered article content drops empty headings', () => {
  const html = renderPostContent(JSON.stringify({
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 2 } },
      { type: 'paragraph', content: [{ type: 'text', text: 'Body copy' }] },
    ],
  }))

  assert.equal(html.includes('<h2></h2>'), false)
  assert.equal(html.includes('<p>Body copy</p>'), true)
})
