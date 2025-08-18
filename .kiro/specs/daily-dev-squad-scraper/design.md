# Design Document

## Overview

The Daily.dev Squad Scraper is a browser extension feature that automatically collects article data from Daily.dev squad pages. The system integrates with the existing Vue.js content script architecture and uses IndexedDB for persistent storage. The scraper operates by detecting first-time visits to squad pages, performing infinite scroll to load all content, extracting article metadata, and storing it locally for offline access.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    A[Content Script] --> B[Squad Detection Service]
    A --> C[Auto Scroll Service]
    A --> D[Article Extractor Service]
    A --> E[Storage Service]

    B --> F[URL Monitor]
    B --> G[Visit Tracker]

    C --> H[Scroll Controller]
    C --> I[Load Detection]

    D --> J[DOM Parser]
    D --> K[Data Validator]

    E --> L[IndexedDB Manager]
    E --> M[Data Serializer]

    subgraph "External Dependencies"
        N[Daily.dev DOM]
        O[Browser APIs]
        P[IndexedDB]
    end

    F --> N
    H --> N
    J --> N
    L --> P
    G --> O
```

### Component Integration

The scraper integrates with the existing content script architecture:
- Extends the current `App.vue` component with scraping functionality
- Utilizes existing storage patterns but migrates to IndexedDB for better performance
- Maintains compatibility with current squad detection and API integration
- Preserves existing UI components while adding scraping status indicators

## Components and Interfaces

### 1. Squad Detection Service

**Purpose:** Detects when users visit Daily.dev squad pages and determines if scraping is needed.

**Interface:**
```typescript
interface SquadDetectionService {
  isSquadPage: () => boolean
  getSquadId: () => string | null
  isFirstVisit: (squadId: string) => Promise<boolean>
  markAsVisited: (squadId: string) => Promise<void>
}
```

**Implementation Details:**
- Monitors URL changes using existing `watch(() => window.location.pathname)`
- Maintains visit history in IndexedDB with squad IDs and timestamps
- Integrates with existing `squadId` computed property

### 2. Auto Scroll Service

**Purpose:** Performs infinite scroll to load all available articles on the squad page.

**Interface:**
```typescript
interface AutoScrollService {
  startAutoScroll: () => Promise<void>
  stopAutoScroll: () => void
  onProgress: (callback: (progress: ScrollProgress) => void) => void
}

interface ScrollProgress {
  articlesLoaded: number
  isComplete: boolean
  error?: string
}
```

**Implementation Details:**
- Uses `IntersectionObserver` to detect when new content loads
- Implements exponential backoff for scroll timing
- Provides cancellation mechanism for user interruption
- Monitors DOM changes to detect when no new articles are loading

### 3. Article Extractor Service

**Purpose:** Extracts article metadata from DOM elements.

**Interface:**
```typescript
interface ArticleExtractorService {
  extractArticles: () => Promise<ArticleData[]>
  validateArticleData: (article: ArticleData) => boolean
}

interface ArticleData {
  id: string
  title: string
  image: string
  link: string
  upvotes: number
  comments: number
  extractedAt: Date
}
```

**Implementation Details:**
- Queries all `.card` elements on the page
- Uses robust selectors to extract data from each card
- Implements fallback strategies for missing data
- Validates extracted data before storage

### 4. Storage Service

**Purpose:** Manages persistent storage of scraped article data using IndexedDB.

**Interface:**
```typescript
interface StorageService {
  saveSquadData: (squadId: string, articles: ArticleData[]) => Promise<void>
  getSquadData: (squadId: string) => Promise<ArticleData[]>
  updateSquadData: (squadId: string, articles: ArticleData[]) => Promise<void>
  deleteSquadData: (squadId: string) => Promise<void>
  getAllSquads: () => Promise<string[]>
}
```

**Implementation Details:**
- Uses IndexedDB for better performance with large datasets
- Implements database versioning for schema migrations
- Provides transaction-based operations for data consistency
- Includes error handling and retry mechanisms

### 5. Scraping Orchestrator

**Purpose:** Coordinates the entire scraping process and manages state.

**Interface:**
```typescript
interface ScrapingOrchestrator {
  startScraping: (squadId: string) => Promise<ScrapingResult>
  cancelScraping: () => void
  getScrapingStatus: () => ScrapingStatus
  onStatusChange: (callback: (status: ScrapingStatus) => void) => void
}

interface ScrapingResult {
  success: boolean
  articlesScraped: number
  error?: string
  duration: number
}

interface ScrapingStatus {
  isActive: boolean
  phase: 'scrolling' | 'extracting' | 'storing' | 'complete' | 'error'
  progress: number
  message: string
}
```

## Data Models

### Article Data Model

```typescript
interface ArticleData {
  id: string // Unique identifier from Daily.dev
  title: string // Article title
  image: string // Article thumbnail URL
  link: string // Article permalink
  upvotes: number // Number of upvotes
  comments: number // Number of comments
  extractedAt: Date // When the data was scraped
  squadId: string // Associated squad identifier
}
```

### Squad Visit Model

```typescript
interface SquadVisit {
  squadId: string // Squad identifier
  firstVisit: Date // When first visited
  lastScrape: Date // When last scraped
  articleCount: number // Number of articles scraped
  isComplete: boolean // Whether scraping completed successfully
}
```

### IndexedDB Schema

```typescript
interface DatabaseSchema {
  version: 1
  stores: {
    articles: {
      keyPath: 'id'
      indexes: {
        squadId: string
        extractedAt: Date
        upvotes: number
        comments: number
      }
    }
    squadVisits: {
      keyPath: 'squadId'
      indexes: {
        firstVisit: Date
        lastScrape: Date
      }
    }
  }
}
```

## Error Handling

### Error Categories

3. **Storage Errors**
   - IndexedDB quota exceeded
   - Database corruption
   - Transaction failures

4. **User Interruption**
   - Page navigation during scraping
   - Manual cancellation
   - Browser tab closure

### Error Recovery Strategies

- **Graceful Degradation:** Continue with partial data when possible
- **User Notification:** Clear error messages with actionable suggestions

## Testing Strategy

### Unit Testing

- **Data Validation:** Test article extraction with various DOM structures
- **Storage Operations:** Test IndexedDB operations with mock data

### Integration Testing

- **End-to-End Scraping:** Test complete scraping workflow on test pages
- **Cross-Browser Compatibility:** Test on Chrome, Firefox, Edge
- **Performance Testing:** Test with large datasets and slow networks

### Test Data

- **Mock DOM Structures:** Various Daily.dev page layouts
- **Browser Variations:** Different extension environments

### Testing Tools

- **Vitest:** Unit testing framework
- **Playwright:** End-to-end testing
- **Mock Service Worker:** API mocking
- **Fake IndexedDB:** Storage testing

## Performance Considerations

### Optimization Strategies

1. **Lazy Loading:** Load scraping services only when needed
2. **Batch Processing:** Process articles in chunks to avoid blocking
3. **Memory Management:** Clean up DOM observers and event listeners
4. **Storage Optimization:** Use efficient IndexedDB transactions
5. **Background Processing:** Utilize web workers for heavy operations

### Resource Limits
- **Storage Quota:** Implement quota management and cleanup strategies

## Security Considerations

### Data Protection

- **Local Storage Only:** No data transmission to external servers

### Privacy Measures
- **User Control:** Provide data deletion and export options
- **Transparent Operation:** Clear indicators when scraping is active
