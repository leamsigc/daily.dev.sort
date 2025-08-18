/**
 * Tests for Squad Detection Service
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { squadDetectionService } from '../squadDetectionService'
import { indexedDBStorage } from '../indexedDBStorage'

// Mock the indexedDBStorage
vi.mock('../indexedDBStorage', () => ({
  indexedDBStorage: {
    isFirstVisit: vi.fn(),
    markAsVisited: vi.fn(),
  },
}))

describe('squadDetectionService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset window.location for each test
    delete (window as any).location
    window.location = {
      href: '',
      pathname: '',
    } as any
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('isSquadPage', () => {
    it('should return true for valid squad page URLs', () => {
      const validUrls = [
        'https://app.daily.dev/squads/my-squad',
        'https://app.daily.dev/squads/test-squad-123',
        'https://app.daily.dev/squads/my-squad/',
      ]

      validUrls.forEach((url) => {
        window.location.href = url
        expect(squadDetectionService.isSquadPage()).toBe(true)
      })
    })

    it('should return false for invalid squad page URLs', () => {
      const invalidUrls = [
        'https://app.daily.dev/',
        'https://app.daily.dev/squads',
        'https://app.daily.dev/squads/',
        'https://app.daily.dev/squads/my-squad/posts',
        'https://app.daily.dev/posts/123',
        'https://other-site.com/squads/my-squad',
        'https://app.daily.dev/squads/my-squad/settings',
      ]

      invalidUrls.forEach((url) => {
        window.location.href = url
        expect(squadDetectionService.isSquadPage()).toBe(false)
      })
    })
  })

  describe('getSquadId', () => {
    it('should extract squad ID from valid squad page URLs', () => {
      const testCases = [
        { url: 'https://app.daily.dev/squads/my-squad', expected: 'my-squad' },
        { url: 'https://app.daily.dev/squads/test-squad-123', expected: 'test-squad-123' },
        { url: 'https://app.daily.dev/squads/my-squad/', expected: 'my-squad' },
      ]

      testCases.forEach(({ url, expected }) => {
        window.location.href = url
        window.location.pathname = new URL(url).pathname
        expect(squadDetectionService.getSquadId()).toBe(expected)
      })
    })

    it('should return null for invalid squad page URLs', () => {
      const invalidUrls = [
        'https://app.daily.dev/',
        'https://app.daily.dev/squads',
        'https://app.daily.dev/posts/123',
      ]

      invalidUrls.forEach((url) => {
        window.location.href = url
        window.location.pathname = new URL(url).pathname
        expect(squadDetectionService.getSquadId()).toBe(null)
      })
    })
  })

  describe('isFirstVisit', () => {
    it('should return true for first visit', async () => {
      const mockIsFirstVisit = vi.mocked(indexedDBStorage.isFirstVisit)
      mockIsFirstVisit.mockResolvedValue(true)

      const result = await squadDetectionService.isFirstVisit('test-squad')

      expect(result).toBe(true)
      expect(mockIsFirstVisit).toHaveBeenCalledWith('test-squad')
    })

    it('should return false for subsequent visits', async () => {
      const mockIsFirstVisit = vi.mocked(indexedDBStorage.isFirstVisit)
      mockIsFirstVisit.mockResolvedValue(false)

      const result = await squadDetectionService.isFirstVisit('test-squad')

      expect(result).toBe(false)
      expect(mockIsFirstVisit).toHaveBeenCalledWith('test-squad')
    })

    it('should return false on storage error', async () => {
      const mockIsFirstVisit = vi.mocked(indexedDBStorage.isFirstVisit)
      mockIsFirstVisit.mockRejectedValue(new Error('Storage error'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const result = await squadDetectionService.isFirstVisit('test-squad')

      expect(result).toBe(false)
      expect(consoleSpy).toHaveBeenCalledWith('Failed to check first visit:', expect.any(Error))

      consoleSpy.mockRestore()
    })
  })

  describe('markAsVisited', () => {
    it('should mark squad as visited successfully', async () => {
      const mockMarkAsVisited = vi.mocked(indexedDBStorage.markAsVisited)
      mockMarkAsVisited.mockResolvedValue()

      await squadDetectionService.markAsVisited('test-squad')

      expect(mockMarkAsVisited).toHaveBeenCalledWith('test-squad')
    })

    it('should throw error when storage fails', async () => {
      const mockMarkAsVisited = vi.mocked(indexedDBStorage.markAsVisited)
      const storageError = new Error('Storage error')
      mockMarkAsVisited.mockRejectedValue(storageError)

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await expect(squadDetectionService.markAsVisited('test-squad')).rejects.toThrow('Storage error')
      expect(consoleSpy).toHaveBeenCalledWith('Failed to mark squad as visited:', storageError)

      consoleSpy.mockRestore()
    })
  })
})
