/**
 * Tests for Article Extractor Service
 */

import { beforeEach, describe, expect, it } from 'vitest'
import { DailyDevArticleExtractor } from '../articleExtractor'

// Mock DOM environment
function mockCard(data: {
  id?: string
  title?: string
  image?: string
  link?: string
  upvotes?: string
  comments?: string
}) {
  const card = document.createElement('div')
  card.className = 'card'

  if (data.id) {
    card.setAttribute('data-testid', data.id)
  }

  if (data.title) {
    const titleElement = document.createElement('h2')
    const titleLink = document.createElement('a')
    titleLink.textContent = data.title
    titleLink.href = data.link || '/posts/test-article'
    titleElement.appendChild(titleLink)
    card.appendChild(titleElement)
  }

  if (data.image) {
    const img = document.createElement('img')
    img.src = data.image
    card.appendChild(img)
  }

  if (data.link) {
    const link = document.createElement('a')
    link.href = data.link
    link.textContent = data.title || 'Test Article'
    card.appendChild(link)
  }

  if (data.upvotes) {
    const upvoteElement = document.createElement('span')
    upvoteElement.setAttribute('data-testid', 'upvotes-count')
    upvoteElement.textContent = data.upvotes
    card.appendChild(upvoteElement)
  }

  if (data.comments) {
    const commentElement = document.createElement('span')
    commentElement.setAttribute('data-testid', 'comments-count')
    commentElement.textContent = data.comments
    card.appendChild(commentElement)
  }

  return card
}

describe('dailyDevArticleExtractor', () => {
  let extractor: DailyDevArticleExtractor

  beforeEach(() => {
    extractor = new DailyDevArticleExtractor()
    document.body.innerHTML = ''

    // Mock window.location
    Object.defineProperty(window, 'location', {
      value: {
        pathname: '/squads/test-squad',
      },
      writable: true,
    })
  })

  describe('extractArticles', () => {
    it('should extract articles from valid card elements', async () => {
      // Create mock cards
      const card1 = mockCard({
        id: 'article-1',
        title: 'Test Article 1',
        image: 'https://example.com/image1.jpg',
        link: 'https://app.daily.dev/posts/article-1',
        upvotes: '42',
        comments: '10',
      })

      const card2 = mockCard({
        id: 'article-2',
        title: 'Test Article 2',
        image: 'https://example.com/image2.jpg',
        link: 'https://app.daily.dev/posts/article-2',
        upvotes: '1.2k',
        comments: '5',
      })

      document.body.appendChild(card1)
      document.body.appendChild(card2)

      const articles = await extractor.extractArticles()

      expect(articles).toHaveLength(2)
      expect(articles[0]).toMatchObject({
        id: 'article-1',
        title: 'Test Article 1',
        image: 'https://example.com/image1.jpg',
        link: 'https://app.daily.dev/posts/article-1',
        upvotes: 42,
        comments: 10,
        squadId: 'test-squad',
      })

      expect(articles[1]).toMatchObject({
        id: 'article-2',
        title: 'Test Article 2',
        upvotes: 1200, // 1.2k converted to 1200
        comments: 5,
      })
    })

    it('should skip invalid cards and continue processing', async () => {
      // Create one valid and one invalid card
      const validCard = mockCard({
        id: 'valid-article',
        title: 'Valid Article',
        image: 'https://example.com/image.jpg',
        link: 'https://app.daily.dev/posts/valid-article',
        upvotes: '10',
        comments: '2',
      })

      const invalidCard = mockCard({
        // Missing required fields
        upvotes: '5',
      })

      document.body.appendChild(validCard)
      document.body.appendChild(invalidCard)

      const articles = await extractor.extractArticles()

      expect(articles).toHaveLength(1)
      expect(articles[0].id).toBe('valid-article')
    })

    it('should return empty array when no cards found', async () => {
      const articles = await extractor.extractArticles()
      expect(articles).toHaveLength(0)
    })
  })

  describe('validateArticleData', () => {
    it('should validate complete article data', () => {
      const validArticle = {
        id: 'test-id',
        title: 'Test Title',
        image: 'https://example.com/image.jpg',
        link: 'https://example.com/article',
        upvotes: 10,
        comments: 5,
        extractedAt: new Date(),
        squadId: 'test-squad',
      }

      expect(extractor.validateArticleData(validArticle)).toBe(true)
    })

    it('should reject article with missing required fields', () => {
      const invalidArticle = {
        id: 'test-id',
        // Missing title, image, link
        upvotes: 10,
        comments: 5,
      }

      expect(extractor.validateArticleData(invalidArticle)).toBe(false)
    })

    it('should reject article with empty required fields', () => {
      const invalidArticle = {
        id: '',
        title: '   ',
        image: 'https://example.com/image.jpg',
        link: 'https://example.com/article',
        upvotes: 10,
        comments: 5,
      }

      expect(extractor.validateArticleData(invalidArticle)).toBe(false)
    })

    it('should reject article with invalid numeric fields', () => {
      const invalidArticle = {
        id: 'test-id',
        title: 'Test Title',
        image: 'https://example.com/image.jpg',
        link: 'https://example.com/article',
        upvotes: -1, // Invalid negative value
        comments: 5,
      }

      expect(extractor.validateArticleData(invalidArticle)).toBe(false)
    })

    it('should reject article with invalid URLs', () => {
      const invalidArticle = {
        id: 'test-id',
        title: 'Test Title',
        image: 'not-a-url',
        link: 'https://example.com/article',
        upvotes: 10,
        comments: 5,
      }

      expect(extractor.validateArticleData(invalidArticle)).toBe(false)
    })
  })

  describe('count parsing', () => {
    it('should parse various count formats', async () => {
      const card = mockCard({
        id: 'test-article',
        title: 'Test Article',
        image: 'https://example.com/image.jpg',
        link: 'https://app.daily.dev/posts/test-article',
        upvotes: '1.5k',
        comments: '2.3m',
      })

      document.body.appendChild(card)

      const articles = await extractor.extractArticles()

      expect(articles[0].upvotes).toBe(1500)
      expect(articles[0].comments).toBe(2300000)
    })

    it('should handle zero and empty counts', async () => {
      const card = mockCard({
        id: 'test-article',
        title: 'Test Article',
        image: 'https://example.com/image.jpg',
        link: 'https://app.daily.dev/posts/test-article',
        upvotes: '0',
        comments: '-',
      })

      document.body.appendChild(card)

      const articles = await extractor.extractArticles()

      expect(articles[0].upvotes).toBe(0)
      expect(articles[0].comments).toBe(0)
    })
  })

  describe('squad ID extraction', () => {
    it('should extract squad ID from URL', async () => {
      Object.defineProperty(window, 'location', {
        value: {
          pathname: '/squads/my-awesome-squad',
        },
        writable: true,
      })

      const card = mockCard({
        id: 'test-article',
        title: 'Test Article',
        image: 'https://example.com/image.jpg',
        link: 'https://app.daily.dev/posts/test-article',
        upvotes: '10',
        comments: '5',
      })

      document.body.appendChild(card)

      const articles = await extractor.extractArticles()

      expect(articles[0].squadId).toBe('my-awesome-squad')
    })

    it('should handle unknown squad ID', async () => {
      Object.defineProperty(window, 'location', {
        value: {
          pathname: '/some-other-page',
        },
        writable: true,
      })

      const card = mockCard({
        id: 'test-article',
        title: 'Test Article',
        image: 'https://example.com/image.jpg',
        link: 'https://app.daily.dev/posts/test-article',
        upvotes: '10',
        comments: '5',
      })

      document.body.appendChild(card)

      const articles = await extractor.extractArticles()

      expect(articles[0].squadId).toBe('unknown')
    })
  })
})
