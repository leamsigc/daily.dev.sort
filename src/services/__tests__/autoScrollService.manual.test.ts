/**
 * Manual test for Auto Scroll Service
 * Run this in a browser console on a Daily.dev squad page to test functionality
 */

import { autoScrollService } from '../autoScrollService'

// This function can be called manually in browser console for testing
export async function testAutoScroll() {
  // Register progress callback
  autoScrollService.onProgress((progress) => {
    // eslint-disable-next-line no-console
    console.info('Progress:', progress)
  })

  try {
    await autoScrollService.startAutoScroll()
  }
  catch (error) {
    console.error('Auto-scroll failed:', error)
  }
}

// Export for manual testing
if (typeof window !== 'undefined') {
  (window as any).testAutoScroll = testAutoScroll
}
