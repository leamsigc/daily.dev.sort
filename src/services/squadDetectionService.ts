/**
 * Squad Detection Service for Daily.dev Squad Scraper
 * Detects when users visit Daily.dev squad pages and determines if scraping is needed
 */

import { indexedDBStorage } from './indexedDBStorage'

export interface SquadDetectionService {
  isSquadPage: () => boolean
  getSquadId: () => string | null
  isFirstVisit: (squadId: string) => Promise<boolean>
  markAsVisited: (squadId: string) => Promise<void>
}

class SquadDetectionServiceImpl implements SquadDetectionService {
  /**
   * Check if the current page is a Daily.dev squad page
   */
  isSquadPage(): boolean {
    const url = window.location.href
    const squadPagePattern = /https:\/\/app\.daily\.dev\/squads\/[^/]+\/?$/
    return squadPagePattern.test(url)
  }

  /**
   * Extract squad ID from the current URL
   */
  getSquadId(): string | null {
    if (!this.isSquadPage()) {
      return null
    }

    const url = window.location.pathname
    const match = url.match(/\/squads\/([^/]+)/)
    return match ? match[1] : null
  }

  /**
   * Check if this is the first visit to a squad page
   */
  async isFirstVisit(squadId: string): Promise<boolean> {
    try {
      return await indexedDBStorage.isFirstVisit(squadId)
    }
    catch (error) {
      console.error('Failed to check first visit:', error)
      // Default to false to avoid triggering scraping on error
      return false
    }
  }

  /**
   * Mark a squad as visited
   */
  async markAsVisited(squadId: string): Promise<void> {
    try {
      await indexedDBStorage.markAsVisited(squadId)
    }
    catch (error) {
      console.error('Failed to mark squad as visited:', error)
      throw error
    }
  }
}

// Export a singleton instance
export const squadDetectionService = new SquadDetectionServiceImpl()
