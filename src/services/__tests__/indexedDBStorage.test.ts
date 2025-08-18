import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type ArticleData, IndexedDBStorageService } from '../indexedDBStorage'

// Mock IndexedDB for testing
const mockIndexedDB = {
  open: vi.fn(),
  deleteDatabase: vi.fn(),
}

const mockIDBDatabase = {
  createObjectStore: vi.fn(),
  transaction: vi.fn(),
  close: vi.fn(),
  objectStoreNames: {
    contains: vi.fn(),
  },
}

const mockIDBObjectStore = {
  add: vi.fn(),
  put: vi.fn(),
  get: vi.fn(),
  getAll: vi.fn(),
  delete: vi.fn(),
  createIndex: vi.fn(),
  index: vi.fn(),
}

const mockIDBIndex = {
  getAll: vi.fn(),
}

const mockIDBTransaction = {
  objectStore: vi.fn(),
  oncomplete: null as any,
  onerror: null as any,
  onabort: null as any,
}

// Setup global mocks
globalThis.indexedDB = mockIndexedDB as any
globalThis.IDBDatabase = vi.fn() as any
globalThis.IDBObjectStore = vi.fn() as any
globalThis.IDBTransaction = vi.fn() as any
globalThis.IDBIndex = vi.fn() as any

describe('indexedDBStorageService', () => {
  let storageService: IndexedDBStorageService
  let mockRequest: any

  beforeEach(() => {
    storageService = new IndexedDBStorageService()

    // Reset all mocks
    vi.clearAllMocks()

    // Setup mock request
    mockRequest = {
      result: mockIDBDatabase,
      error: null,
      onsuccess: null as any,
      onerror: null as any,
      onupgradeneeded: null as any,
    }

    mockIndexedDB.open.mockReturnValue(mockRequest)
    mockIDBDatabase.transaction.mockReturnValue(mockIDBTransaction)
    mockIDBTransaction.objectStore.mockReturnValue(mockIDBObjectStore)
    mockIDBObjectStore.index.mockReturnValue(mockIDBIndex)
    mockIDBDatabase.objectStoreNames.contains.mockReturnValue(false)
    mockIDBDatabase.createObjectStore.mockReturnValue(mockIDBObjectStore)
  })

  afterEach(() => {
    storageService.close()
  })

  describe('database Initialization', () => {
    it('should open IndexedDB with correct name and version', async () => {
      // Mock the get request for squad visit check
      const getRequest = { result: undefined, onsuccess: null as any, onerror: null as any }
      mockIDBObjectStore.get.mockReturnValue(getRequest)

      // Simulate successful database opening and get request
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess()
        }
      }, 0)

      setTimeout(() => {
        if (getRequest.onsuccess) {
          getRequest.onsuccess()
        }
      }, 5)

      await expect(storageService.isFirstVisit('test-squad')).resolves.toBeDefined()

      expect(mockIndexedDB.open).toHaveBeenCalledWith('DailyDevSquadScraper', 1)
    })

    it('should create object stores on upgrade', async () => {
      // Mock the get request for squad visit check
      const getRequest = { result: undefined, onsuccess: null as any, onerror: null as any }
      mockIDBObjectStore.get.mockReturnValue(getRequest)

      // Simulate database upgrade
      setTimeout(() => {
        if (mockRequest.onupgradeneeded) {
          mockRequest.onupgradeneeded({ target: mockRequest })
        }
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess()
        }
      }, 0)

      setTimeout(() => {
        if (getRequest.onsuccess) {
          getRequest.onsuccess()
        }
      }, 5)

      await expect(storageService.isFirstVisit('test-squad')).resolves.toBeDefined()

      expect(mockIDBDatabase.createObjectStore).toHaveBeenCalledWith('articles', { keyPath: 'id' })
      expect(mockIDBDatabase.createObjectStore).toHaveBeenCalledWith('squadVisits', { keyPath: 'squadId' })
    })
  })

  describe('article Data Operations', () => {
    const mockArticles: ArticleData[] = [
      {
        id: 'article-1',
        title: 'Test Article 1',
        image: 'https://example.com/image1.jpg',
        link: 'https://example.com/article1',
        upvotes: 10,
        comments: 5,
        extractedAt: new Date(),
        squadId: 'test-squad',
      },
      {
        id: 'article-2',
        title: 'Test Article 2',
        image: 'https://example.com/image2.jpg',
        link: 'https://example.com/article2',
        upvotes: 20,
        comments: 8,
        extractedAt: new Date(),
        squadId: 'test-squad',
      },
    ]

    beforeEach(() => {
      // Mock successful database operations
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess()
        }
      }, 0)

      // Mock transaction completion
      setTimeout(() => {
        if (mockIDBTransaction.oncomplete) {
          mockIDBTransaction.oncomplete()
        }
      }, 10)
    })

    it('should save squad data successfully', async () => {
      mockIDBIndex.getAll.mockImplementation(_key => ({
        onsuccess: null,
        onerror: null,
        result: [],
      }))

      mockIDBObjectStore.get.mockImplementation(_key => ({
        onsuccess: null,
        onerror: null,
        result: undefined,
      }))

      // Mock the getAll request for existing articles
      const getAllRequest = { result: [], onsuccess: null as any, onerror: null as any }
      mockIDBIndex.getAll.mockReturnValue(getAllRequest)
      setTimeout(() => getAllRequest.onsuccess?.(), 5)

      // Mock the get request for existing visit
      const getRequest = { result: undefined, onsuccess: null as any, onerror: null as any }
      mockIDBObjectStore.get.mockReturnValue(getRequest)
      setTimeout(() => getRequest.onsuccess?.(), 5)

      await expect(storageService.saveSquadData('test-squad', mockArticles)).resolves.toBeUndefined()

      expect(mockIDBObjectStore.add).toHaveBeenCalledTimes(2)
      expect(mockIDBObjectStore.put).toHaveBeenCalledTimes(1)
    })

    it('should retrieve squad data successfully', async () => {
      const getAllRequest = { result: mockArticles, onsuccess: null as any, onerror: null as any }
      mockIDBIndex.getAll.mockReturnValue(getAllRequest)
      setTimeout(() => getAllRequest.onsuccess?.(), 5)

      const result = await storageService.getSquadData('test-squad')

      expect(result).toHaveLength(2)
      expect(result[0].title).toBe('Test Article 1')
      expect(mockIDBIndex.getAll).toHaveBeenCalledWith('test-squad')
    })
  })

  describe('squad Visit Tracking', () => {
    beforeEach(() => {
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess()
        }
      }, 0)
    })

    it('should detect first visit correctly', async () => {
      const getRequest = { result: undefined, onsuccess: null as any, onerror: null as any }
      mockIDBObjectStore.get.mockReturnValue(getRequest)
      setTimeout(() => getRequest.onsuccess?.(), 5)

      const isFirst = await storageService.isFirstVisit('new-squad')

      expect(isFirst).toBe(true)
      expect(mockIDBObjectStore.get).toHaveBeenCalledWith('new-squad')
    })

    it('should detect returning visit correctly', async () => {
      const existingVisit = {
        squadId: 'existing-squad',
        firstVisit: new Date(),
        lastScrape: new Date(),
        articleCount: 10,
        isComplete: true,
      }

      const getRequest = { result: existingVisit, onsuccess: null as any, onerror: null as any }
      mockIDBObjectStore.get.mockReturnValue(getRequest)
      setTimeout(() => getRequest.onsuccess?.(), 5)

      const isFirst = await storageService.isFirstVisit('existing-squad')

      expect(isFirst).toBe(false)
    })
  })

  describe('error Handling', () => {
    it('should handle database connection errors', async () => {
      mockRequest.error = new Error('Connection failed')
      setTimeout(() => {
        if (mockRequest.onerror) {
          mockRequest.onerror()
        }
      }, 0)

      await expect(storageService.isFirstVisit('test-squad')).rejects.toThrow('Failed to open IndexedDB')
    })

    it('should handle transaction errors', async () => {
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess()
        }
      }, 0)

      mockIDBTransaction.onerror = new Error('Transaction failed')
      setTimeout(() => {
        if (mockIDBTransaction.onerror) {
          mockIDBTransaction.onerror()
        }
      }, 10)

      const getAllRequest = { result: [], onsuccess: null as any, onerror: null as any }
      mockIDBIndex.getAll.mockReturnValue(getAllRequest)
      setTimeout(() => getAllRequest.onsuccess?.(), 5)

      const getRequest = { result: undefined, onsuccess: null as any, onerror: null as any }
      mockIDBObjectStore.get.mockReturnValue(getRequest)
      setTimeout(() => getRequest.onsuccess?.(), 5)

      await expect(storageService.saveSquadData('test-squad', [])).rejects.toThrow('Failed to save squad data')
    })
  })
})
