/**
 * Auto Scroll Service for Daily.dev Squad Scraper
 * Handles infinite scrolling to load all articles on squad pages
 */

export interface ScrollProgress {
  articlesLoaded: number
  isComplete: boolean
  error?: string
}

export interface AutoScrollService {
  startAutoScroll: () => Promise<void>
  stopAutoScroll: () => void
  onProgress: (callback: (progress: ScrollProgress) => void) => void
}

/**
 * Implementation of auto-scroll functionality for Daily.dev squad pages
 */
export class DailyDevAutoScrollService implements AutoScrollService {
  private isScrolling = false
  private shouldStop = false
  private progressCallbacks: Array<(progress: ScrollProgress) => void> = []
  private scrollTimeout: number | null = null
  private lastArticleCount = 0
  private stableCountIterations = 0
  private readonly maxStableIterations = 3
  private readonly scrollDelay = 1500 * 2 // 3 seconds between scrolls
  private readonly maxScrollTime = 300000 // 5 minutes maximum scroll time
  private startTime = 0

  /**
   * Start the auto-scroll process
   */
  async startAutoScroll(): Promise<void> {
    if (this.isScrolling) {
      throw new Error('Auto-scroll is already in progress')
    }

    this.isScrolling = true
    this.shouldStop = false
    this.stableCountIterations = 0
    this.startTime = Date.now()
    this.lastArticleCount = this.getCurrentArticleCount()

    try {
      await this.performAutoScroll()
    }
    finally {
      this.cleanup()
    }
  }

  /**
   * Stop the auto-scroll process
   */
  stopAutoScroll(): void {
    this.shouldStop = true
    this.cleanup()
  }

  /**
   * Register a callback for progress updates
   */
  onProgress(callback: (progress: ScrollProgress) => void): void {
    this.progressCallbacks.push(callback)
  }

  /**
   * Perform the actual auto-scroll logic
   */
  private async performAutoScroll(): Promise<void> {
    while (!this.shouldStop && this.isScrolling) {
      // Check timeout
      if (Date.now() - this.startTime > this.maxScrollTime) {
        this.notifyProgress({
          articlesLoaded: this.getCurrentArticleCount(),
          isComplete: true,
          error: 'Auto-scroll timeout reached (5 minutes)',
        })
        break
      }

      // Scroll to bottom
      this.scrollToBottom()

      // Wait for content to load
      await this.waitForDelay()

      if (this.shouldStop)
        break

      // Check if new articles loaded
      const currentArticleCount = this.getCurrentArticleCount()

      if (currentArticleCount === this.lastArticleCount) {
        this.stableCountIterations++

        // If article count hasn't changed for several iterations, we're done
        if (this.stableCountIterations >= this.maxStableIterations) {
          this.notifyProgress({
            articlesLoaded: currentArticleCount,
            isComplete: true,
          })
          break
        }
      }
      else {
        // New articles loaded, reset stable count
        this.stableCountIterations = 0
        this.lastArticleCount = currentArticleCount

        this.notifyProgress({
          articlesLoaded: currentArticleCount,
          isComplete: false,
        })
      }

      // Additional check: if we can't scroll further down
      if (this.isAtBottom()) {
        // Wait a bit more to ensure no lazy loading is happening
        await this.waitForDelay()

        const finalCount = this.getCurrentArticleCount()
        if (finalCount === currentArticleCount) {
          this.notifyProgress({
            articlesLoaded: finalCount,
            isComplete: true,
          })
          break
        }
      }
    }
  }

  /**
   * Scroll to the bottom of the page
   */
  private scrollToBottom(): void {
    window.scrollTo({
      top: document.body.scrollHeight,
      behavior: 'smooth',
    })
  }

  /**
   * Check if we're at the bottom of the page
   */
  private isAtBottom(): boolean {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop
    const windowHeight = window.innerHeight
    const documentHeight = document.documentElement.scrollHeight

    // Consider "at bottom" if within 100px of the actual bottom
    return scrollTop + windowHeight >= documentHeight - 100
  }

  /**
   * Get current count of article cards on the page
   */
  private getCurrentArticleCount(): number {
    return document.querySelectorAll('[class*="Card_post__"]').length
  }

  /**
   * Wait for the specified delay
   */
  private waitForDelay(): Promise<void> {
    return new Promise((resolve) => {
      this.scrollTimeout = window.setTimeout(resolve, this.scrollDelay)
    })
  }

  /**
   * Notify all progress callbacks
   */
  private notifyProgress(progress: ScrollProgress): void {
    this.progressCallbacks.forEach((callback) => {
      try {
        callback(progress)
      }
      catch (error) {
        console.error('Error in progress callback:', error)
      }
    })
  }

  /**
   * Clean up resources and reset state
   */
  private cleanup(): void {
    this.isScrolling = false
    this.shouldStop = false

    if (this.scrollTimeout) {
      clearTimeout(this.scrollTimeout)
      this.scrollTimeout = null
    }

    // Clear progress callbacks to prevent memory leaks
    this.progressCallbacks = []
  }
}

// Export singleton instance
export const autoScrollService = new DailyDevAutoScrollService()
