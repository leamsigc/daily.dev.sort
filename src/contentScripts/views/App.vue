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
      <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><g fill="none"><g clip-path="url(#SVGw9scfcdR)"><path fill="#00034a" stroke="#00034a" stroke-linecap="round" stroke-miterlimit="10" d="M36.97 10.153c-.85 0-1.54.69-1.54 1.54c0 .951 1.122 2.232 2.084 2.232c.85 0 1.54-.689 1.54-1.54c0-.95-1.122-2.232-2.084-2.232ZM30.752 1.83c-1.19 0-2.154.965-2.154 2.154c0 1.31 1.567 2.846 2.875 2.846c1.19 0 2.154-.964 2.154-2.153c0-1.31-1.568-2.847-2.875-2.847ZM24.32 5.816c-.851 0-1.54.69-1.54 1.54c0 .939 1.115 2.096 2.056 2.096c.85 0 1.54-.69 1.54-1.54c0-.939-1.115-2.096-2.056-2.096Z" stroke-width="1" /><path fill="#00034a" stroke="#00034a" stroke-miterlimit="10" d="M9.213 1.226c2.904-.39 6.783-.838 7.592-.565c.828.205 1.83.438 2.436 1.075c.316.334.53.75.617 1.201a2.4 2.4 0 0 1-1.229 2.252a2.6 2.6 0 0 1-.652.195c.39 2.046.711 4.22.974 6.169c.75 5.545 1.54 12.923.663 14.502c-.341 1.5-3.012 3.333-5.37 3.645c-2.06.272-6.314-.448-7.409-2.491c-1.238-1.248-2.427-8.577-3.167-14.112c-.26-1.926-.52-4.08-.724-6.133a2 2 0 0 1-.127-.077a2.4 2.4 0 0 1-.524-.077A2.38 2.38 0 0 1 .51 4.96a2.41 2.41 0 0 1 1.228-2.261c.702-.497 4.57-1.082 7.475-1.472z" stroke-width="1" /><path fill="#9bff00" stroke="#00034a" stroke-miterlimit="10" d="M16.805.66c-.809-.272-4.688.176-7.592.566s-6.773.975-7.475 1.472A2.41 2.41 0 0 0 .51 4.958A2.38 2.38 0 0 0 2.293 6.81q.317.083.644.078c.204 2.076.467 4.26.73 6.209c.741 5.535 1.93 12.864 3.168 14.112c.731 1.364 3.781 2.407 6.14 2.095s5.029-2.144 5.37-3.645c.877-1.579.088-8.956-.663-14.502c-.263-1.95-.584-4.122-.974-6.17q.34-.053.653-.194a2.4 2.4 0 0 0 1.228-2.251A2.41 2.41 0 0 0 16.805.66Z" stroke-width="1" /><path fill="#fff" stroke="#00034a" stroke-miterlimit="10" d="M7.264 15.806c.088.975.195 1.95.321 2.807c.342 2.514.897 5.847 1.58 6.403c.39.604 2.056 1.043 3.371.867c1.316-.175 2.817-1.043 3.022-1.735c.506-.73.175-4.073-.166-6.588a66 66 0 0 0-.439-2.797z" stroke-width="1" /><path stroke="#00034a" stroke-linecap="round" stroke-miterlimit="10" d="M5.86 6.372a60 60 0 0 0 7.982-1.092m-1.549 3.626a16 16 0 0 0 2.007-.273m-1.617 3.333a15 15 0 0 0 2.007-.273" stroke-width="1" /><path fill="#00034a" d="M12.517 19.178a1.014 1.014 0 1 0 .064-2.026a1.014 1.014 0 0 0-.064 2.026m-1.462 4.278a1.014 1.014 0 1 0 .064-2.026a1.014 1.014 0 0 0-.064 2.026" /><path fill="#9bff00" stroke="#00034a" stroke-linecap="round" stroke-miterlimit="10" d="M30.752 6.138a2.154 2.154 0 1 0 0-4.308a2.154 2.154 0 0 0 0 4.308ZM24.32 8.896a1.54 1.54 0 1 0 0-3.08a1.54 1.54 0 0 0 0 3.08Zm12.65 4.337a1.54 1.54 0 1 0 0-3.08a1.54 1.54 0 0 0 0 3.08Z" stroke-width="1" /><path fill="#00034a" stroke="#00034a" stroke-miterlimit="10" d="M14.236 33.666c-.63.612-1.144 1.214-1.154 1.534c.034 1.656 2.072 3.924 3.743 4.193c.506.059 1.89-1.033 2.923-1.949c.497-.4 5.663-4.844 6.19-9.151c4.286.125 9.39-4.215 10.008-4.74l.02-.016c.974-.868 2.3-2.066 2.31-2.583a2.92 2.92 0 0 0-.8-1.95c-.721-.929-1.73-2.044-2.933-2.243a3.7 3.7 0 0 0-1.561.794l-.067-.07q-.217-.227-.45-.479c-.23-.248-.47-.506-.71-.74c.624-.614 1.14-1.208 1.15-1.53a2.8 2.8 0 0 0-.799-1.95c-.722-.93-1.729-2.044-2.933-2.243c-.507-.058-1.89 1.033-2.924 1.9c-.526.449-5.701 4.874-6.218 9.2c-4.337-.136-9.512 4.308-10.029 4.757c-.974.867-2.29 2.066-2.31 2.573c.03 1.442 2.176 4.544 3.743 4.183c.582-.13 1.123-.4 1.578-.783l.06.07c.341.396.718.785 1.105 1.156z" stroke-width="1" /><path fill="#fff" stroke="#00034a" stroke-miterlimit="10" d="M24.836 27.14c4.337.127 9.512-4.317 10.028-4.756c.975-.867 2.3-2.066 2.31-2.582a2.92 2.92 0 0 0-.799-1.95a2.92 2.92 0 0 0-1.832-1.09a3.67 3.67 0 0 0-1.696.915c-.322-.458-.672-.974-1.033-1.345c-.36-.37-.76-.828-1.16-1.218c.624-.614 1.14-1.209 1.15-1.53a2.8 2.8 0 0 0-.799-1.95a2.92 2.92 0 0 0-1.832-1.09c-.507-.06-1.89 1.032-2.924 1.9c-.526.448-5.701 4.873-6.218 9.2c-4.337-.137-9.512 4.308-10.029 4.756c-.974.867-2.29 2.066-2.31 2.573c.016.726.3 1.421.8 1.949c.546.633 1.462 1.17 1.842 1.082a3.7 3.7 0 0 0 1.705-.897c.322.458.673.916 1.033 1.335c.361.42.76.829 1.17 1.219c-.634.614-1.15 1.218-1.16 1.54c.015.726.3 1.42.8 1.949a2.92 2.92 0 0 0 1.841 1.091c.507.059 1.891-1.033 2.924-1.949c.497-.4 5.663-4.844 6.189-9.152Z" stroke-width="1" /><path stroke="#00034a" stroke-miterlimit="10" d="M14.369 29.158a8.15 8.15 0 0 1 2.154 2.495l.253-.214a8.2 8.2 0 0 1-2.144-2.535zM17 26.868a8.15 8.15 0 0 1 2.144 2.504l.254-.224a8.25 8.25 0 0 1-2.145-2.495zm13.518-7.271a8.3 8.3 0 0 1-2.144-2.505l-.254.225a8.2 8.2 0 0 1 2.105 2.494zm-2.622 2.251a8 8 0 0 1-2.154-2.494l-.253.224a8 8 0 0 1 2.154 2.495z" stroke-width="1" /><path stroke="#00034a" stroke-linecap="round" stroke-miterlimit="10" d="M24.836 27.14a11.1 11.1 0 0 1-4.26-1.169m-.516-4.386c1.484.1 2.933.498 4.26 1.17" stroke-width="1" /><path stroke="#00034a" stroke-miterlimit="10" d="m22.75 22.112l.673-.575c.2.47.507.887.896 1.218m-2.309 3.811l-.556.643a5.7 5.7 0 0 0-.828-1.19" stroke-width="1" /></g><defs><clipPath id="SVGw9scfcdR"><path fill="#fff" d="M0 0h40v40H0z" /></clipPath></defs></g></svg>
    </button>
  </div>
</template>
