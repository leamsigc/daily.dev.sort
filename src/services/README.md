# IndexedDB Storage Service

This service provides persistent storage for Daily.dev squad scraper data using IndexedDB.

## Features

- Store and retrieve article data by squad ID
- Track squad visit history
- Handle database errors gracefully
- Support for batch operations

## Usage Example

```typescript
import { type ArticleData, indexedDBStorage } from './indexedDBStorage'

// Check if this is the first visit to a squad
const isFirst = await indexedDBStorage.isFirstVisit('my-squad-id')

if (isFirst) {
  // Mark as visited
  await indexedDBStorage.markAsVisited('my-squad-id')

  // Save scraped articles
  const articles: ArticleData[] = [
    {
      id: 'article-1',
      title: 'Example Article',
      image: 'https://example.com/image.jpg',
      link: 'https://example.com/article',
      upvotes: 42,
      comments: 10,
      extractedAt: new Date(),
      squadId: 'my-squad-id'
    }
  ]

  await indexedDBStorage.saveSquadData('my-squad-id', articles)
}

// Retrieve stored articles
const storedArticles = await indexedDBStorage.getSquadData('my-squad-id')
console.log(`Found ${storedArticles.length} articles`)

// Get all scraped squads
const allSquads = await indexedDBStorage.getAllSquads()
console.log('Scraped squads:', allSquads)
```

## Database Schema

### Articles Store
- **Key**: `id` (string) - Unique article identifier
- **Indexes**:
  - `squadId` - For querying articles by squad
  - `extractedAt` - For sorting by extraction time
  - `upvotes` - For sorting by popularity
  - `comments` - For sorting by engagement

### Squad Visits Store
- **Key**: `squadId` (string) - Squad identifier
- **Indexes**:
  - `firstVisit` - When squad was first visited
  - `lastScrape` - When squad was last scraped

## Error Handling

All methods throw descriptive errors that can be caught and handled:

```typescript
try {
  await indexedDBStorage.saveSquadData('squad-id', articles)
}
catch (error) {
  console.error('Failed to save squad data:', error.message)
  // Handle error appropriately
}
```

## Performance Considerations

- Database connection is cached and reused
- Batch operations are used for better performance
- Indexes are created for common query patterns
- Transactions ensure data consistency
