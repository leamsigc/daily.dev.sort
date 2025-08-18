/**
 * IndexedDB Storage Service for Daily.dev Squad Scraper
 * Provides persistent storage for scraped article data
 */

export interface ArticleData {
  id: string // Unique identifier from Daily.dev
  title: string // Article title
  image: string // Article thumbnail URL
  link: string // Article permalink
  upvotes: number // Number of upvotes
  comments: number // Number of comments
  extractedAt: Date // When the data was scraped
  squadId: string // Associated squad identifier
}

export interface SquadVisit {
  squadId: string // Squad identifier
  firstVisit: Date // When first visited
  lastScrape: Date // When last scraped
  articleCount: number // Number of articles scraped
  isComplete: boolean // Whether scraping completed successfully
}

const DB_NAME = 'DailyDevSquadScraper'
const DB_VERSION = 1
const ARTICLES_STORE = 'articles'
const SQUAD_VISITS_STORE = 'squadVisits'

export class IndexedDBStorageService {
  private db: IDBDatabase | null = null
  private dbPromise: Promise<IDBDatabase> | null = null

  /**
   * Initialize the IndexedDB connection
   */
  private async initDB(): Promise<IDBDatabase> {
    if (this.db) {
      return this.db
    }

    if (this.dbPromise) {
      return this.dbPromise
    }

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)

      request.onerror = () => {
        reject(new Error(`Failed to open IndexedDB: ${request.error?.message}`))
      }

      request.onsuccess = () => {
        this.db = request.result
        resolve(this.db)
      }

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result

        // Create articles store
        if (!db.objectStoreNames.contains(ARTICLES_STORE)) {
          const articlesStore = db.createObjectStore(ARTICLES_STORE, { keyPath: 'id' })
          articlesStore.createIndex('squadId', 'squadId', { unique: false })
          articlesStore.createIndex('extractedAt', 'extractedAt', { unique: false })
          articlesStore.createIndex('upvotes', 'upvotes', { unique: false })
          articlesStore.createIndex('comments', 'comments', { unique: false })
        }

        // Create squad visits store
        if (!db.objectStoreNames.contains(SQUAD_VISITS_STORE)) {
          const squadVisitsStore = db.createObjectStore(SQUAD_VISITS_STORE, { keyPath: 'squadId' })
          squadVisitsStore.createIndex('firstVisit', 'firstVisit', { unique: false })
          squadVisitsStore.createIndex('lastScrape', 'lastScrape', { unique: false })
        }
      }
    })

    return this.dbPromise
  }

  /**
   * Save squad article data to IndexedDB
   */
  async saveSquadData(squadId: string, articles: ArticleData[]): Promise<void> {
    try {
      const db = await this.initDB()
      const transaction = db.transaction([ARTICLES_STORE, SQUAD_VISITS_STORE], 'readwrite')
      const articlesStore = transaction.objectStore(ARTICLES_STORE)
      const squadVisitsStore = transaction.objectStore(SQUAD_VISITS_STORE)

      // Clear existing articles for this squad
      const squadIndex = articlesStore.index('squadId')
      const existingArticles = await this.getAllFromIndex<ArticleData>(squadIndex, squadId)

      for (const article of existingArticles) {
        articlesStore.delete(article.id)
      }

      // Add new articles
      for (const article of articles) {
        articlesStore.add({
          ...article,
          squadId,
          extractedAt: new Date(),
        })
      }

      // Update squad visit record
      const now = new Date()
      const existingVisit = await this.getFromStore<SquadVisit>(squadVisitsStore, squadId)

      const squadVisit: SquadVisit = {
        squadId,
        firstVisit: existingVisit?.firstVisit || now,
        lastScrape: now,
        articleCount: articles.length,
        isComplete: true,
      }

      squadVisitsStore.put(squadVisit)

      await this.waitForTransaction(transaction)
    }
    catch (error) {
      throw new Error(`Failed to save squad data: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Retrieve squad article data from IndexedDB
   */
  async getSquadData(squadId: string): Promise<ArticleData[]> {
    try {
      const db = await this.initDB()
      const transaction = db.transaction([ARTICLES_STORE], 'readonly')
      const articlesStore = transaction.objectStore(ARTICLES_STORE)
      const squadIndex = articlesStore.index('squadId')

      const articles = await this.getAllFromIndex<ArticleData>(squadIndex, squadId)
      return articles.sort((a, b) => b.extractedAt.getTime() - a.extractedAt.getTime())
    }
    catch (error) {
      throw new Error(`Failed to get squad data: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Update existing squad data with new articles
   */
  async updateSquadData(squadId: string, articles: ArticleData[]): Promise<void> {
    await this.saveSquadData(squadId, articles)
  }

  /**
   * Delete squad data from IndexedDB
   */
  async deleteSquadData(squadId: string): Promise<void> {
    try {
      const db = await this.initDB()
      const transaction = db.transaction([ARTICLES_STORE, SQUAD_VISITS_STORE], 'readwrite')
      const articlesStore = transaction.objectStore(ARTICLES_STORE)
      const squadVisitsStore = transaction.objectStore(SQUAD_VISITS_STORE)

      // Delete all articles for this squad
      const squadIndex = articlesStore.index('squadId')
      const articles = await this.getAllFromIndex<ArticleData>(squadIndex, squadId)

      for (const article of articles) {
        articlesStore.delete(article.id)
      }

      // Delete squad visit record
      squadVisitsStore.delete(squadId)

      await this.waitForTransaction(transaction)
    }
    catch (error) {
      throw new Error(`Failed to delete squad data: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Get all squad IDs that have been scraped
   */
  async getAllSquads(): Promise<string[]> {
    try {
      const db = await this.initDB()
      const transaction = db.transaction([SQUAD_VISITS_STORE], 'readonly')
      const squadVisitsStore = transaction.objectStore(SQUAD_VISITS_STORE)

      const squadVisits = await this.getAllFromStore<SquadVisit>(squadVisitsStore)
      return squadVisits.map(visit => visit.squadId)
    }
    catch (error) {
      throw new Error(`Failed to get all squads: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Check if a squad has been visited before
   */
  async isFirstVisit(squadId: string): Promise<boolean> {
    try {
      const db = await this.initDB()
      const transaction = db.transaction([SQUAD_VISITS_STORE], 'readonly')
      const squadVisitsStore = transaction.objectStore(SQUAD_VISITS_STORE)

      const visit = await this.getFromStore<SquadVisit>(squadVisitsStore, squadId)
      return !visit
    }
    catch (error) {
      throw new Error(`Failed to check first visit: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  /**
   * Mark a squad as visited
   */
  async markAsVisited(squadId: string): Promise<void> {
    try {
      const db = await this.initDB()
      const transaction = db.transaction([SQUAD_VISITS_STORE], 'readwrite')
      const squadVisitsStore = transaction.objectStore(SQUAD_VISITS_STORE)

      const now = new Date()
      const existingVisit = await this.getFromStore<SquadVisit>(squadVisitsStore, squadId)

      const squadVisit: SquadVisit = {
        squadId,
        firstVisit: existingVisit?.firstVisit || now,
        lastScrape: existingVisit?.lastScrape || now,
        articleCount: existingVisit?.articleCount || 0,
        isComplete: existingVisit?.isComplete || false,
      }

      squadVisitsStore.put(squadVisit)
      await this.waitForTransaction(transaction)
    }
    catch (error) {
      throw new Error(`Failed to mark as visited: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
  }

  // Helper methods for IndexedDB operations

  private async getFromStore<T>(store: IDBObjectStore, key: string): Promise<T | undefined> {
    return new Promise((resolve, reject) => {
      const request = store.get(key)
      request.onsuccess = () => resolve(request.result as T | undefined)
      request.onerror = () => reject(request.error)
    })
  }

  private async getAllFromStore<T>(store: IDBObjectStore): Promise<T[]> {
    return new Promise((resolve, reject) => {
      const request = store.getAll()
      request.onsuccess = () => resolve(request.result as T[])
      request.onerror = () => reject(request.error)
    })
  }

  private async getAllFromIndex<T>(index: IDBIndex, key: string): Promise<T[]> {
    return new Promise((resolve, reject) => {
      const request = index.getAll(key)
      request.onsuccess = () => resolve(request.result as T[])
      request.onerror = () => reject(request.error)
    })
  }

  private async waitForTransaction(transaction: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(new Error('Transaction aborted'))
    })
  }

  /**
   * Close the database connection
   */
  close(): void {
    if (this.db) {
      this.db.close()
      this.db = null
      this.dbPromise = null
    }
  }
}

// Export a singleton instance
export const indexedDBStorage = new IndexedDBStorageService()
