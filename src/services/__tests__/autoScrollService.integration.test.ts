/**
 * Integration tests for Auto Scroll Service
 * These tests verify the basic functionality without complex async timing
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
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

describe('dailyDevAutoScrollService Integration', () => {
  let service: DailyDevAutoScrollService

  beforeEach(() => {
    service = new DailyDevAutoScrollService()
    vi.clearAllMocks()
  })

  it('should create service instance', () => {
    expect(service).toBeDefined()
    expect(typeof service.startAutoScroll).toBe('function')
    expect(typeof service.stopAutoScroll).toBe('function')
    expect(typeof service.onProgress).toBe('function')
  })

  it('should register progress callbacks', () => {
    const callback = vi.fn()

    expect(() => service.onProgress(callback)).not.toThrow()
  })

  it('should prevent multiple concurrent scrolling sessions', async () => {
    mockQuerySelectorAll.mockReturnValue({ length: 10 })

    // Start first scroll
    const firstScroll = service.startAutoScroll()

    // Try to start second scroll immediately
    await expect(service.startAutoScroll()).rejects.toThrow('Auto-scroll is already in progress')

    // Clean up
    service.stopAutoScroll()
    await firstScroll.catch(() => {}) // Ignore any errors from stopping
  })

  it('should call scrollTo when starting', async () => {
    mockQuerySelectorAll.mockReturnValue({ length: 10 })

    const scrollPromise = service.startAutoScroll()

    // Stop immediately to prevent long running test
    service.stopAutoScroll()

    await scrollPromise.catch(() => {}) // Ignore any errors

    // Should have attempted to scroll
    expect(mockScrollTo).toHaveBeenCalled()
  })

  it('should query for .card elements', async () => {
    mockQuerySelectorAll.mockReturnValue({ length: 5 })

    const scrollPromise = service.startAutoScroll()

    // Stop immediately
    service.stopAutoScroll()

    await scrollPromise.catch(() => {}) // Ignore any errors

    // Should have queried for card elements
    expect(mockQuerySelectorAll).toHaveBeenCalledWith('.card')
  })
})
