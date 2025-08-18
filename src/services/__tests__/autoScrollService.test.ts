/**
 * Tests for Auto Scroll Service
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DailyDevAutoScrollService } from '../autoScrollService'

// Mock DOM methods
const mockScrollTo = vi.fn()
const mockQuerySelectorAll = vi.fn()

Object.defineProperty(window, 'scrollTo', {
  value: mockScrollTo,
  writable: true,
})

Object.defineProperty(document, 'querySelectorAll', {
  value: mockQuerySelectorAll,
  writable: true,
})

Object.defineProperty(window, 'pageYOffset', {
  value: 0,
  writable: true,
})

Object.defineProperty(window, 'innerHeight', {
  value: 800,
  writable: true,
})

Object.defineProperty(document.documentElement, 'scrollHeight', {
  value: 1600,
  writable: true,
})

Object.defineProperty(document.documentElement, 'scrollTop', {
  value: 0,
  writable: true,
})

Object.defineProperty(document.body, 'scrollHeight', {
  value: 1600,
  writable: true,
})

describe('dailyDevAutoScrollService', () => {
  let service: DailyDevAutoScrollService

  beforeEach(() => {
    service = new DailyDevAutoScrollService()
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    service.stopAutoScroll()
    vi.useRealTimers()
  })

  describe('startAutoScroll', () => {
    it('should start scrolling and detect when no new articles load', async () => {
      // Mock initial article count
      mockQuerySelectorAll.mockReturnValue({ length: 10 })

      const progressCallback = vi.fn()
      service.onProgress(progressCallback)

      // Start scrolling
      const scrollPromise = service.startAutoScroll()

      // Fast-forward through multiple iterations to trigger completion
      await vi.advanceTimersByTimeAsync(1500 * 5)

      await scrollPromise

      // Should have called progress callback with completion
      expect(progressCallback).toHaveBeenCalledWith(
        expect.objectContaining({
          articlesLoaded: 10,
          isComplete: true,
        }),
      )
    }, 10000)

    it('should detect new articles loading', async () => {
      let articleCount = 10
      mockQuerySelectorAll.mockImplementation(() => ({ length: articleCount }))

      const progressCallback = vi.fn()
      service.onProgress(progressCallback)

      const scrollPromise = service.startAutoScroll()

      // Simulate new articles loading after first scroll
      await vi.advanceTimersByTimeAsync(1500)
      articleCount = 15

      await vi.advanceTimersByTimeAsync(1500)

      // Stop after detecting new articles
      service.stopAutoScroll()
      await scrollPromise

      // Should have detected the new articles
      expect(progressCallback).toHaveBeenCalledWith(
        expect.objectContaining({
          articlesLoaded: 15,
          isComplete: false,
        }),
      )
    }, 10000)

    it('should timeout after maximum scroll time', async () => {
      mockQuerySelectorAll.mockReturnValue({ length: 10 })

      const progressCallback = vi.fn()
      service.onProgress(progressCallback)

      const scrollPromise = service.startAutoScroll()

      // Fast-forward past the timeout (5 minutes)
      await vi.advanceTimersByTimeAsync(300001)

      await scrollPromise

      // Should have timed out
      expect(progressCallback).toHaveBeenCalledWith(
        expect.objectContaining({
          articlesLoaded: 10,
          isComplete: true,
          error: 'Auto-scroll timeout reached (5 minutes)',
        }),
      )
    }, 10000)

    it('should throw error if already scrolling', async () => {
      mockQuerySelectorAll.mockReturnValue({ length: 10 })

      // Start first scroll
      const firstScroll = service.startAutoScroll()

      // Try to start second scroll immediately
      await expect(service.startAutoScroll()).rejects.toThrow('Auto-scroll is already in progress')

      service.stopAutoScroll()
      await firstScroll
    }, 10000)
  })

  describe('stopAutoScroll', () => {
    it('should stop scrolling process', async () => {
      mockQuerySelectorAll.mockReturnValue({ length: 10 })

      const scrollPromise = service.startAutoScroll()

      // Let it start, then stop
      await vi.advanceTimersByTimeAsync(100)
      service.stopAutoScroll()

      await scrollPromise

      // Should have scrolled at least once but stopped early
      expect(mockScrollTo).toHaveBeenCalled()
    }, 10000)
  })

  describe('onProgress', () => {
    it('should handle multiple progress callbacks', async () => {
      mockQuerySelectorAll.mockReturnValue({ length: 10 })

      const callback1 = vi.fn()
      const callback2 = vi.fn()

      service.onProgress(callback1)
      service.onProgress(callback2)

      const scrollPromise = service.startAutoScroll()

      await vi.advanceTimersByTimeAsync(1500 * 4)
      await scrollPromise

      // Both callbacks should have been called
      expect(callback1).toHaveBeenCalled()
      expect(callback2).toHaveBeenCalled()
    })

    it('should handle callback errors gracefully', async () => {
      mockQuerySelectorAll.mockReturnValue({ length: 10 })

      const errorCallback = vi.fn(() => {
        throw new Error('Callback error')
      })
      const goodCallback = vi.fn()

      service.onProgress(errorCallback)
      service.onProgress(goodCallback)

      const scrollPromise = service.startAutoScroll()

      await vi.advanceTimersByTimeAsync(1500 * 4)
      await scrollPromise

      // Good callback should still work despite error in first callback
      expect(goodCallback).toHaveBeenCalled()
    })
  })
})
