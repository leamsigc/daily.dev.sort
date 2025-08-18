<script setup lang="ts">
import { useToggle } from '@vueuse/core'
import { computed, onMounted, ref, watch } from 'vue'
import 'uno.css'
import {
  type ArticleData,
  type ScrollProgress,
  articleExtractor,
  autoScrollService,
  indexedDBStorage,
  squadDetectionService,
} from '../../services'

const [show, toggle] = useToggle(false)

const showPopular = ref(false)
const visibleItemsBaseOnSort = ref<ArticleData[]>([])
const isScrapingInProgress = ref(false)
const scrapingProgress = ref<ScrollProgress | null>(null)
const scrapingMessage = ref('')
const lastScrapedCount = ref(0)

const squadId = computed(() => {
  return window.location.pathname.split('/')[2]
})

const userIsInDailyDev = computed(() => {
  return window.location.hostname === 'app.daily.dev'
})

// Watch for squad page changes and trigger scraping on first visit
watch(() => window.location.pathname, async (_newPath) => {
  if (squadDetectionService.isSquadPage()) {
    const currentSquadId = squadDetectionService.getSquadId()
    if (currentSquadId) {
      await checkAndTriggerFirstVisitScraping(currentSquadId)
    }
  }
}, { immediate: true })

onMounted(async () => {
  // Check if we're on a squad page and trigger scraping if needed
  if (squadDetectionService.isSquadPage()) {
    const currentSquadId = squadDetectionService.getSquadId()
    if (currentSquadId) {
      await checkAndTriggerFirstVisitScraping(currentSquadId)
    }
  }
})

async function checkAndTriggerFirstVisitScraping(squadId: string) {
  try {
    const isFirstVisit = await squadDetectionService.isFirstVisit(squadId)
    if (isFirstVisit) {
      // Mark as visited first to prevent multiple triggers
      await squadDetectionService.markAsVisited(squadId)
      // Trigger automatic scraping
      await loadAllItems(squadId)
    }
    else {
      // Load existing data if available
      await loadExistingSquadData(squadId)
    }
  }
  catch (error) {
    console.error('Error checking first visit:', error)
    scrapingMessage.value = 'Error checking squad visit status'
  }
}

async function loadExistingSquadData(squadId: string) {
  try {
    const existingData = await indexedDBStorage.getSquadData(squadId)
    if (existingData.length > 0) {
      visibleItemsBaseOnSort.value = existingData
      showPopular.value = true
      lastScrapedCount.value = existingData.length
      scrapingMessage.value = `Loaded ${existingData.length} articles from storage`
    }
  }
  catch (error) {
    console.error('Error loading existing squad data:', error)
  }
}

async function loadAllItems(squadId: string) {
  if (isScrapingInProgress.value) {
    scrapingMessage.value = 'Scraping already in progress'
    return
  }

  isScrapingInProgress.value = true
  scrapingProgress.value = null
  scrapingMessage.value = 'Starting scraping process...'

  try {
    // Set up progress monitoring
    autoScrollService.onProgress((progress: ScrollProgress) => {
      scrapingProgress.value = progress
      if (progress.error) {
        scrapingMessage.value = `Error: ${progress.error}`
      }
      else if (progress.isComplete) {
        scrapingMessage.value = `Scraping complete! Found ${progress.articlesLoaded} articles`
      }
      else {
        scrapingMessage.value = `Scrolling... Found ${progress.articlesLoaded} articles`
      }
    })

    // Start auto-scroll to load all articles
    scrapingMessage.value = 'Auto-scrolling to load all articles...'
    await autoScrollService.startAutoScroll()

    // Extract article data from DOM
    scrapingMessage.value = 'Extracting article data...'
    const articles = await articleExtractor.extractArticles()

    if (articles.length === 0) {
      scrapingMessage.value = 'No articles found to extract'
      return
    }

    // Store scraped data in IndexedDB
    scrapingMessage.value = 'Saving articles to storage...'
    await indexedDBStorage.saveSquadData(squadId, articles)

    // Update UI with scraped data
    visibleItemsBaseOnSort.value = articles
    showPopular.value = true
    lastScrapedCount.value = articles.length
    scrapingMessage.value = `Successfully scraped and stored ${articles.length} articles!`
  }
  catch (error) {
    console.error('Error during scraping process:', error)
    scrapingMessage.value = `Scraping failed: ${error instanceof Error ? error.message : 'Unknown error'}`
  }
  finally {
    isScrapingInProgress.value = false

    // Clear progress message after 5 seconds
    setTimeout(() => {
      if (!isScrapingInProgress.value) {
        scrapingMessage.value = ''
        scrapingProgress.value = null
      }
    }, 5000)
  }
}

function goToDailyDevSquads() {
  window.open('https://app.daily.dev/squads/nuxtandvue', '_blank')
}

function sortByUpvotes() {
  if (visibleItemsBaseOnSort.value.length > 0) {
    visibleItemsBaseOnSort.value.sort((a, b) => b.upvotes - a.upvotes)
    showPopular.value = true
  }
}

function sortByComments() {
  if (visibleItemsBaseOnSort.value.length > 0) {
    visibleItemsBaseOnSort.value.sort((a, b) => b.comments - a.comments)
    showPopular.value = true
  }
}

function sortByNewest() {
  if (visibleItemsBaseOnSort.value.length > 0) {
    visibleItemsBaseOnSort.value.sort((a, b) => new Date(b.extractedAt).getTime() - new Date(a.extractedAt).getTime())
    showPopular.value = true
  }
}

function sortByOldest() {
  if (visibleItemsBaseOnSort.value.length > 0) {
    visibleItemsBaseOnSort.value.sort((a, b) => new Date(a.extractedAt).getTime() - new Date(b.extractedAt).getTime())
    showPopular.value = true
  }
}

function cancelScraping() {
  if (isScrapingInProgress.value) {
    autoScrollService.stopAutoScroll()
    scrapingMessage.value = 'Scraping cancelled by user'
  }
}

async function manualScraping() {
  const currentSquadId = squadDetectionService.getSquadId()
  if (!currentSquadId) {
    scrapingMessage.value = 'Error: Could not detect squad ID'
    return
  }

  if (isScrapingInProgress.value) {
    scrapingMessage.value = 'Scraping already in progress'
    return
  }

  // Trigger manual scraping (refresh squad data)
  await loadAllItems(currentSquadId)
}

function clearSquad() {
  indexedDBStorage.deleteSquadData(squadId.value)
  visibleItemsBaseOnSort.value = []
  lastScrapedCount.value = 0
  scrapingMessage.value = 'Squad data cleared'
}
</script>

<template>
  <div class="fixed right-0 bottom-0 m-5 z-100 flex items-end font-sans select-none leading-1em">
    <div
      v-show="show" class="bg-white text-gray-800 rounded-lg shadow w-max h-min max-w-md " p="x-4 y-2" m="y-auto r-2"
      transition="opacity duration-300" :class="show ? 'opacity-100' : 'opacity-0'"
    >
      <h1 class="text-lg">
        Daily dev sort {{ squadId }}
      </h1>
      <!-- Go to the  https://app.daily.dev/squads/nuxtandvue -->
      <button v-if="!userIsInDailyDev" class="mt-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600" @click="goToDailyDevSquads">
        Go to Daily.dev Squads
      </button>
      <button
        class="mt-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
        :disabled="isScrapingInProgress" @click="loadAllItems(squadId)"
      >
        {{ isScrapingInProgress ? 'Scraping...' : 'Load all items' }}
      </button>

      <!-- Manual scraping button -->
      <button
        v-if="squadDetectionService.isSquadPage()"
        class="mt-2 ml-2 px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
        :disabled="isScrapingInProgress" @click="manualScraping"
      >
        {{ isScrapingInProgress ? 'Refreshing...' : 'Refresh Squad Data' }}
      </button>

      <!-- Cancel button during scraping -->
      <button
        v-if="isScrapingInProgress" class="mt-2 ml-2 px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
        @click="cancelScraping"
      >
        Cancel
      </button>
      <button
        v-if="squadDetectionService.isSquadPage()"
        class="mt-2 ml-2 px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600" @click="clearSquad"
      >
        Delete Squad Data
      </button>
      <!-- Scraping Status -->
      <div
        v-if="scrapingMessage || isScrapingInProgress || lastScrapedCount > 0"
        class="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg"
      >
        <div class="flex items-center">
          <div v-if="isScrapingInProgress" class="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2" />
          <span class="text-sm text-blue-800">{{ scrapingMessage }}</span>
        </div>
        <div v-if="scrapingProgress && !scrapingProgress.isComplete" class="mt-2">
          <div class="text-xs text-blue-600">
            Articles found: {{ scrapingProgress.articlesLoaded }}
          </div>
        </div>
        <!-- Display last scraped count -->
        <div v-if="lastScrapedCount > 0 && !isScrapingInProgress" class="mt-2">
          <div class="text-xs text-green-600 font-medium">
            Last scrape: {{ lastScrapedCount }} articles collected
          </div>
        </div>
      </div>

      <!-- Sort options -->
      <div v-if="userIsInDailyDev" class="mt-4 p-4 bg-gray-100 rounded-lg shadow-inner">
        <h2 class="text-md font-semibold mb-2">
          Sort Options
        </h2>
        <div class="flex flex-col space-y-2">
          <button
            class="px-3 py-1 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-left"
            @click="sortByUpvotes"
          >
            Most upvotes
          </button>
          <button
            class="px-3 py-1 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-left"
            @click="sortByComments"
          >
            Most comments
          </button>
          <button class="px-3 py-1 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-left" @click="sortByNewest">
            Sort from new to old
          </button>
          <button class="px-3 py-1 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-left" @click="sortByOldest">
            Sort from Old to New
          </button>
        </div>

        <!-- Show when the showPopular is true, grid with visibleItemsBaseOnSort  -->
        <div v-if="showPopular" class="mt-4 grid grid-cols-2 gap-4 overflow-y-auto max-h-sm">
          <div
            v-for="item in visibleItemsBaseOnSort" :key="item.id"
            class="bg-white rounded-lg shadow-md overflow-hidden"
          >
            <img :src="item.image" alt="Post Image" class="w-full h-32 object-cover">
            <div class="p-4">
              <h3 class="font-semibold mb-2">
                {{ item.title.length > 80 ? `${item.title.substring(0, 80)}...` : item.title }}
              </h3>
              <div class="flex items-center justify-between text-gray-600 text-sm mb-2">
                <div class="flex items-center">
                  <span class="i-carbon-thumbs-up mr-1" />
                  <span>{{ item.upvotes }}</span>
                </div>
                <div class="flex items-center">
                  <span class="i-carbon-chat mr-1" />
                  <span>{{ item.comments }}</span>
                </div>
              </div>
              <a :href="item.link" target="_blank" class="text-blue-500 hover:underline text-sm">Read More</a>
            </div>
          </div>
        </div>
      </div>
    </div>
    <button
      class="flex w-10 h-10 rounded-full shadow cursor-pointer border-none" bg="teal-600 hover:teal-700"
      @click="toggle()"
    >
      <pixelarticons-power class="block m-auto text-white text-lg" />
    </button>
  </div>
</template>
