/**
 * Article Extractor Service for Daily.dev Squad Scraper
 * Extracts article data from DOM elements on Daily.dev squad pages
 */

import type { ArticleData } from './indexedDBStorage'

export interface ArticleExtractorService {
  extractArticles: () => Promise<ArticleData[]>
  validateArticleData: (article: Partial<ArticleData>) => boolean
}

/**
 * Extracts article data from Daily.dev .card elements
 */
export class DailyDevArticleExtractor implements ArticleExtractorService {
  /**
   * Extract all articles from the current page
   */
  async extractArticles(): Promise<ArticleData[]> {
    const cardElements = document.querySelectorAll('[class*="Card_post__"]')
    const articles: ArticleData[] = []

    for (const card of Array.from(cardElements)) {
      try {
        const articleData = this.extractSingleArticle(card as HTMLElement)
        if (articleData && this.validateArticleData(articleData)) {
          articles.push(articleData as ArticleData)
        }
      }
      catch (error) {
        console.warn('Failed to extract article data from card:', error)
        // Continue processing other cards even if one fails
      }
    }

    return articles
  }

  /**
   * Extract data from a single article card element
   */
  private extractSingleArticle(card: HTMLElement): Partial<ArticleData> | null {
    try {
      // Extract article ID from data attributes or href
      const id = this.extractArticleId(card)
      if (!id) {
        console.warn('Could not extract article ID from card')
        return null
      }

      // Extract title
      const title = this.extractTitle(card)
      if (!title) {
        console.warn('Could not extract title from card', card)
        return null
      }

      // Extract image URL
      const image = this.extractImage(card)
      if (!image) {
        console.warn('Could not extract image from card')
        return null
      }

      // Extract article link
      const link = this.extractLink(card)
      if (!link) {
        console.warn('Could not extract link from card')
        return null
      }

      // Extract upvotes count
      const upvotes = this.extractUpvotes(card)
      if (!link) {
        console.warn('Could not extract upvotes from card', card)
      }

      // Extract comments count
      const comments = this.extractComments(card)
      if (!link) {
        console.warn('Could not extract comments from card', comments)
      }

      return {
        id,
        title,
        image,
        link,
        upvotes,
        comments,
        extractedAt: new Date(),
        squadId: this.getCurrentSquadId(),
      }
    }
    catch (error) {
      console.error('Error extracting article data:', error)
      return null
    }
  }

  /**
   * Extract article ID from card element
   */
  private extractArticleId(card: HTMLElement): string | null {
    // Extract ID from href attribute of anchor element within the card
    const linkElement = card.querySelector('a[href]') as HTMLAnchorElement
    if (linkElement?.href) {
      // Extract the last part of the href path as the ID
      const href = linkElement.getAttribute('href') || linkElement.href
      const pathParts = href.split('/')
      const lastPart = pathParts[pathParts.length - 1]

      // Remove query parameters and fragments if present
      const id = lastPart.split('?')[0].split('#')[0]

      if (id && id.trim()) {
        return id.trim()
      }
    }

    // Fallback: try to get ID from data attributes
    const dataId = card.getAttribute('data-testid') || card.getAttribute('data-id')
    if (dataId) {
      return dataId
    }

    // Final fallback: generate ID from title and link
    const title = this.extractTitle(card)
    const link = this.extractLink(card)
    if (title && link) {
      return btoa(`${title}-${link}`).replace(/[^a-z0-9]/gi, '').substring(0, 16)
    }

    return null
  }

  /**
   * Extract article title from card element
   */
  private extractTitle(card: HTMLElement): string | null {
    // Look for title using Card_title class selector
    // const titleElement = card.querySelector('[class*="Card_title"]') as HTMLElement
    const titleElement = card.querySelector('.typo-title3') as HTMLElement
    if (titleElement?.textContent?.trim()) {
      return titleElement.textContent.trim()
    }

    // Fallback to other selectors if Card_title approach doesn't work
    const titleSelectors = [
      'h2 a',
      'h3 a',
      '[data-testid="post-title"]',
      '.card-title',
      'a[href*="/posts/"]',
    ]

    for (const selector of titleSelectors) {
      const titleElement = card.querySelector(selector) as HTMLElement
      if (titleElement?.textContent?.trim()) {
        return titleElement.textContent.trim()
      }
    }

    return 'No title'
  }

  /**
   * Extract article image URL from card element
   */
  private extractImage(card: HTMLElement): string | null {
    const imageSelectors = [
      'img[type="post"]',
    ]

    for (const selector of imageSelectors) {
      const imgElement = card.querySelector(selector) as HTMLImageElement
      if (imgElement?.src) {
        // Return the actual src, not data URLs or placeholders
        if (imgElement.src.startsWith('https') && !imgElement.src.includes('placeholder')) {
          return imgElement.src
        }
      }
    }

    return 'https://media.daily.dev/image/upload/s--AQhhKEtm--/f_auto/v1735316658/squads/a41f99d2-8439-4100-a646-848ba12512f6'
  }

  /**
   * Extract article link from card element
   */
  private extractLink(card: HTMLElement): string | null {
    // First try to get the direct child a element
    const directChildLink = card.querySelector(':scope > a') as HTMLAnchorElement
    if (directChildLink?.href) {
      return this.normalizeUrl(directChildLink.href)
    }

    // Fallback to other selectors
    const linkSelectors = [
      'a[href*="/posts/"]',
      '[data-testid="post-link"]',
      '.card-link',
      'h2 a',
      'h3 a',
    ]

    for (const selector of linkSelectors) {
      const linkElement = card.querySelector(selector) as HTMLAnchorElement
      if (linkElement?.href) {
        return this.normalizeUrl(linkElement.href)
      }
    }

    return null
  }

  private normalizeUrl(href: string): string {
    // If it's already a full URL, return as is
    if (href.startsWith('http')) {
      return href
    }
    // If it's a relative URL starting with /, add the base URL
    else if (href.startsWith('/')) {
      return `https://app.daily.dev${href}`
    }
    // For other cases, assume it needs the base URL
    return `https://app.daily.dev/${href}`
  }

  /**
   * Extract upvotes count from card element
   */
  private extractUpvotes(card: HTMLElement): number {
    // Try multiple selectors for upvotes
    const upvoteSelectors = [
      '[for$="-upvote-btn"]',
    ]

    for (const selector of upvoteSelectors) {
      const upvoteElement = card.querySelector(selector) as HTMLElement

      if (upvoteElement?.textContent) {
        const count = this.parseCount(upvoteElement.textContent)
        if (count !== null) {
          return count
        }
      }
    }

    return 0
  }

  /**
   * Extract comments count from card element
   */
  private extractComments(card: HTMLElement): number {
    // Try multiple selectors for comments
    const commentSelectors = [
      '[for$="-comment-btn"]',
    ]

    for (const selector of commentSelectors) {
      const commentElement = card.querySelector(selector) as HTMLElement
      if (commentElement?.textContent) {
        const count = this.parseCount(commentElement.textContent)

        if (count !== null) {
          return count
        }
      }
    }

    return 0
  }

  /**
   * Parse count from text content (handles "1.2k", "5", etc.)
   */
  private parseCount(text: string): number | null {
    const cleanText = text.trim().toLowerCase()

    // Handle empty or non-numeric text
    if (!cleanText || cleanText === '-' || cleanText === 'n/a') {
      return 0
    }

    // Handle "k" suffix (thousands)
    if (cleanText.includes('k')) {
      const num = Number.parseFloat(cleanText.replace('k', ''))
      if (!Number.isNaN(num)) {
        return Math.round(num * 1000)
      }
    }

    // Handle "m" suffix (millions)
    if (cleanText.includes('m')) {
      const num = Number.parseFloat(cleanText.replace('m', ''))
      if (!Number.isNaN(num)) {
        return Math.round(num * 1000000)
      }
    }

    // Handle regular numbers
    const num = Number.parseInt(cleanText, 10)
    if (!Number.isNaN(num)) {
      return num
    }

    return null
  }

  /**
   * Get current squad ID from URL
   */
  private getCurrentSquadId(): string {
    const path = window.location.pathname
    const match = path.match(/\/squads\/([^/?]+)/)
    return match ? match[1] : 'unknown'
  }

  /**
   * Validate that article data has all required fields
   */
  validateArticleData(article: Partial<ArticleData>): boolean {
    // Check required fields according to requirements 2.1-2.5
    const requiredFields = ['id', 'title', 'image', 'link'] as const

    for (const field of requiredFields) {
      if (!article[field] || typeof article[field] !== 'string' || !article[field]?.trim()) {
        console.warn(`Article validation failed: missing or invalid ${field}`)
        return false
      }
    }

    // Validate numeric fields
    if (typeof article.upvotes !== 'number' || article.upvotes < 0) {
      console.warn('Article validation failed: invalid upvotes count')
      return false
    }

    if (typeof article.comments !== 'number' || article.comments < 0) {
      console.warn('Article validation failed: invalid comments count')
      return false
    }

    // Validate URLs
    try {
      // eslint-disable-next-line unused-imports/no-unused-vars
      const imageUrl = new URL(article.image!)
      // eslint-disable-next-line unused-imports/no-unused-vars
      const linkUrl = new URL(article.link!)
      // URLs are valid if we reach this point
    }
    catch {
      console.warn('Article validation failed: invalid URL format')
      return false
    }

    return true
  }
}

// Export singleton instance
export const articleExtractor = new DailyDevArticleExtractor()
