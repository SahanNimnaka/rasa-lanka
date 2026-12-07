import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { CookingFlowProvider } from '../../context/CookingFlowContext'
import { COOKING_FLOW_STORAGE_KEY } from '../../context/cookingFlowStore'
import { mockApiAdapter } from '../../test/apiMock'
import {
  ingredientCategoryDto,
  ingredientDetailDto,
  ingredientDto,
  itemEnvelope,
  paginatedEnvelope,
} from '../../test/queryFixtures'
import {
  createQueryWrapper,
  makeAxiosError,
  makeAxiosResponse,
  setApiAdapter,
} from '../../test/queryTestUtils'
import type { DetectionDto } from '../../types/apiDetection'
import type {
  IngredientCategoryDto,
  IngredientDetailDto,
  IngredientDto,
} from '../../types/apiIngredients'
import type { IngredientQuantitiesState } from '../../types/ingredients'
import { IngredientRecognitionScreen } from './IngredientRecognitionScreen'

const IMAGE_DATA_URL = 'data:image/png;base64,AAAA'

const catalogueTurmeric: IngredientDto = {
  ...ingredientDto,
  id: 82,
  name: 'Laravel Turmeric Root',
  ingredient_key: 'laravel_turmeric_root',
}

const cataloguePepper: IngredientDto = {
  ...ingredientDto,
  id: 83,
  name: 'Laravel Black Peppercorn',
  ingredient_key: 'laravel_black_peppercorn',
}

const catalogueCardamom: IngredientDto = {
  ...ingredientDto,
  id: 91,
  name: 'Laravel Cardamom Pods',
  ingredient_key: 'laravel_cardamom_pods',
}

const detection: DetectionDto = {
  id: 501,
  model_version: 'best-abc123',
  image_url: 'http://localhost/storage/scans/501.png',
  items: [
    {
      id: 9001,
      label: 'red_lentils',
      confidence: 0.9812,
      bounding_box: { x1: 1, y1: 2, x2: 30, y2: 40 },
      ingredient: {
        id: 81,
        name: 'Red lentils (masoor dhal)',
        ingredient_key: 'red_lentils_masoor_dhal',
        name_si: null,
        name_ta: null,
        image_url: null,
      },
    },
    {
      id: 9002,
      label: 'brinjal',
      confidence: 0.874,
      bounding_box: null,
      ingredient: {
        id: 84,
        name: 'Brinjal',
        ingredient_key: 'brinjal',
        name_si: null,
        name_ta: null,
        image_url: null,
      },
    },
  ],
  unmapped_labels: [],
  created_at: '2026-12-07T10:00:00+00:00',
}

interface RecordedRequest {
  url: string
  method?: string
  params: Record<string, unknown>
  data?: unknown
}

interface MockCatalogueOptions {
  ingredients?: IngredientDto[]
  secondPageIngredients?: IngredientDto[]
  categories?: IngredientCategoryDto[]
  detail?: IngredientDetailDto
  detection?: DetectionDto
}

function apiPage<T>(data: T[], page = 1, lastPage = 1) {
  const envelope = paginatedEnvelope(data)
  return {
    ...envelope,
    links: {
      ...envelope.links,
      next:
        page < lastPage
          ? `http://localhost/api/v1/ingredients?page=${page + 1}`
          : null,
    },
    meta: {
      ...envelope.meta,
      pagination: {
        ...envelope.meta.pagination,
        current_page: page,
        last_page: lastPage,
        per_page: 10,
      },
    },
  }
}

function mockCatalogueApi(options: MockCatalogueOptions = {}) {
  const requests: RecordedRequest[] = []
  const state = { failIngredients: false, failDetection: false }
  const ingredients = options.ingredients ?? [catalogueTurmeric, cataloguePepper]
  const secondPageIngredients = options.secondPageIngredients ?? []
  const detail = options.detail ?? ingredientDetailDto

  setApiAdapter(async (config) => {
    const url = config.url ?? ''
    const params = (config.params ?? {}) as Record<string, unknown>
    requests.push({ url, method: config.method, params, data: config.data })

    if (url === '/detect') {
      if (state.failDetection) {
        throw makeAxiosError(
          config,
          503,
          'DETECTION_UNAVAILABLE',
          'Ingredient detection is not available right now.',
        )
      }
      return makeAxiosResponse(
        config,
        itemEnvelope(options.detection ?? detection),
        201,
      )
    }

    if (url === '/ingredients') {
      if (state.failIngredients) {
        throw makeAxiosError(config, 500, 'SERVER_ERROR', 'Backend unavailable')
      }
      const page = Number(params.page ?? 1)
      const rows = page === 1 ? ingredients : secondPageIngredients
      const search = String(params.search ?? '').trim().toLowerCase()
      const filtered = search
        ? rows.filter((row) => row.name.toLowerCase().includes(search))
        : rows
      return makeAxiosResponse(
        config,
        apiPage(filtered, page, secondPageIngredients.length > 0 ? 2 : 1),
      )
    }

    if (url === '/ingredient-categories') {
      return makeAxiosResponse(
        config,
        apiPage(options.categories ?? [ingredientCategoryDto]),
      )
    }

    const detailMatch = url.match(/^\/ingredients\/(\d+)$/)
    if (detailMatch) {
      return makeAxiosResponse(
        config,
        itemEnvelope({ ...detail, id: Number(detailMatch[1]) }),
      )
    }
    if (url.startsWith('/ingredients/')) {
      throw makeAxiosError(config, 404, 'NOT_FOUND', 'Ingredient not found')
    }

    throw new Error(`Unexpected request: ${url}`)
  })

  return { requests, state }
}

function ReceivedIngredients() {
  const location = useLocation()
  const ingredients =
    (location.state as IngredientQuantitiesState | null)?.ingredients ?? []

  return (
    <div data-testid="received-ingredients">
      {ingredients.map((ingredient) => (
        <span data-testid="received-ingredient" key={ingredient.id}>
          {ingredient.id}:{ingredient.name}
        </span>
      ))}
    </div>
  )
}

function renderRecognition() {
  const wrapper = createQueryWrapper()
  return render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: '/ingredients/recognition',
          state: {
            image: {
              dataUrl: IMAGE_DATA_URL,
              name: 'ingredients.png',
              source: 'upload',
            },
          },
        },
      ]}
    >
      <CookingFlowProvider>
        <Routes>
          <Route
            element={<IngredientRecognitionScreen />}
            path="/ingredients/recognition"
          />
          <Route
            element={<ReceivedIngredients />}
            path="/ingredients/quantities"
          />
        </Routes>
      </CookingFlowProvider>
    </MemoryRouter>,
    { wrapper },
  )
}

function storedIngredients(): unknown[] {
  const raw = sessionStorage.getItem(COOKING_FLOW_STORAGE_KEY) ?? '{}'
  const parsed = JSON.parse(raw) as { ingredients?: unknown[] }
  return parsed.ingredients ?? []
}

async function renderAndDetect() {
  const view = renderRecognition()
  await screen.findByRole('checkbox', {
    name: 'Select Red lentils (masoor dhal)',
  })
  return view
}

describe('IngredientRecognitionScreen', () => {
  beforeEach(() => {
    sessionStorage.clear()
    setApiAdapter(mockApiAdapter)
  })

  it('sends the photo to /detect and shows the detected ingredients, all selected', async () => {
    const { requests } = mockCatalogueApi()

    renderRecognition()

    expect(screen.getByAltText('Uploaded ingredients')).toHaveAttribute(
      'src',
      IMAGE_DATA_URL,
    )
    expect(
      screen.getByText('Finding ingredients in your photo...'),
    ).toBeInTheDocument()

    const lentils = await screen.findByRole('checkbox', {
      name: 'Select Red lentils (masoor dhal)',
    })
    expect(lentils).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Select Brinjal' })).toBeChecked()
    expect(screen.getByText('Model confidence: 98%')).toBeInTheDocument()
    expect(screen.getByText('Model confidence: 87%')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Final selection (2)' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Scan #501 · model best-abc123')).toBeInTheDocument()
    expect(screen.queryByText(/demo/i)).not.toBeInTheDocument()

    const detectRequests = requests.filter((request) => request.url === '/detect')
    expect(detectRequests).toHaveLength(1)
    expect(detectRequests[0].method).toBe('post')
    const form = detectRequests[0].data as FormData
    expect(form).toBeInstanceOf(FormData)
    const file = form.get('image') as File
    expect(file.type).toBe('image/png')
    expect(file.name).toBe('ingredients.png')
  })

  it('continues with the detected catalogue ingredients and remembers which scan they came from', async () => {
    mockCatalogueApi()
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(screen.getByRole('button', { name: 'Confirm & Continue' }))

    const received = screen.getAllByTestId('received-ingredient')
    expect(received.map((item) => item.textContent)).toEqual([
      '81:Red lentils (masoor dhal)',
      '84:Brinjal',
    ])
    expect(storedIngredients()).toEqual([
      expect.objectContaining({
        id: '81',
        source: 'catalogue',
        mappedFromDetectionId: 'detection-9001',
      }),
      expect.objectContaining({
        id: '84',
        source: 'catalogue',
        mappedFromDetectionId: 'detection-9002',
      }),
    ])
  })

  it('drops a detection the user unticks', async () => {
    mockCatalogueApi()
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(screen.getByRole('checkbox', { name: 'Select Brinjal' }))

    expect(
      screen.getByRole('heading', { name: 'Final selection (1)' }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirm & Continue' }))

    const received = screen.getAllByTestId('received-ingredient')
    expect(received).toHaveLength(1)
    expect(received[0]).toHaveTextContent('81:Red lentils (masoor dhal)')
  })

  it('corrects a wrong detection to a catalogue row and can undo it', async () => {
    mockCatalogueApi()
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(screen.getByRole('button', { name: 'Correct Brinjal' }))

    expect(
      await screen.findByRole('heading', { name: 'Correct Brinjal' }),
    ).toBeInTheDocument()
    await user.click(
      await screen.findByRole('checkbox', {
        name: 'Select Laravel Turmeric Root',
      }),
    )

    expect(
      screen.getByText('Corrected to Laravel Turmeric Root'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo correction' }))
    expect(
      screen.queryByText('Corrected to Laravel Turmeric Root'),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Correct Brinjal' }))
    await user.click(
      await screen.findByRole('checkbox', {
        name: 'Select Laravel Turmeric Root',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Confirm & Continue' }))

    const received = screen.getAllByTestId('received-ingredient')
    expect(received.map((item) => item.textContent)).toEqual([
      '81:Red lentils (masoor dhal)',
      '82:Laravel Turmeric Root',
    ])
  })

  it('corrects by numeric catalogue ID and rejects nonnumeric IDs', async () => {
    const { requests } = mockCatalogueApi()
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(screen.getByRole('button', { name: 'Correct Brinjal' }))
    const lookup = await screen.findByLabelText('Catalogue ingredient ID')

    await user.type(lookup, 'detection-9002')
    expect(
      screen.getByText('Enter a positive numeric catalogue ID'),
    ).toBeInTheDocument()

    await user.clear(lookup)
    await user.type(lookup, '83')

    expect(
      await screen.findByRole('button', { name: 'Use this ingredient' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(
        requests.some((request) => request.url === '/ingredients/83'),
      ).toBe(true)
    })

    await user.click(screen.getByRole('button', { name: 'Use this ingredient' }))
    await user.click(screen.getByRole('button', { name: 'Confirm & Continue' }))

    const received = screen.getAllByTestId('received-ingredient')
    expect(received).toHaveLength(2)
    expect(received[1]).toHaveTextContent(/^83:/)
    expect(screen.getByTestId('received-ingredients')).not.toHaveTextContent(
      /detection-|demo-|manual-/,
    )
  })

  it('explains when nothing in the photo was recognised', async () => {
    mockCatalogueApi({ detection: { ...detection, items: [] } })

    renderRecognition()

    expect(
      await screen.findByText(/No ingredients were recognised in this photo/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Final selection (0)' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    ).toBeInTheDocument()
  })

  it('shows a detection error, still allows manual entry, and recovers with Try again', async () => {
    const { state } = mockCatalogueApi()
    state.failDetection = true
    const user = userEvent.setup()

    renderRecognition()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ingredient detection is not available right now.',
    )
    expect(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    ).toBeInTheDocument()

    state.failDetection = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(
      await screen.findByRole('checkbox', {
        name: 'Select Red lentils (masoor dhal)',
      }),
    ).toBeChecked()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('opens a Laravel catalogue panel with numeric catalogue IDs', async () => {
    const { requests } = mockCatalogueApi()
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    )

    expect(
      await screen.findByRole('checkbox', {
        name: 'Select Laravel Turmeric Root',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Laravel catalogue ingredient #82'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Find an ingredient in the Laravel catalogue',
      }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(requests).toContainEqual(
        expect.objectContaining({
          url: '/ingredients',
          params: { page: 1, per_page: 10 },
        }),
      )
      expect(requests).toContainEqual(
        expect.objectContaining({
          url: '/ingredient-categories',
          params: { page: 1, per_page: 100 },
        }),
      )
    })
  })

  it('filters catalogue results through config.params.search', async () => {
    const { requests } = mockCatalogueApi()
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    )
    await screen.findByRole('checkbox', { name: 'Select Laravel Turmeric Root' })

    await user.type(
      screen.getByLabelText('Search ingredient catalogue'),
      'Pepper',
    )

    expect(
      await screen.findByRole('checkbox', {
        name: 'Select Laravel Black Peppercorn',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('checkbox', { name: 'Select Laravel Turmeric Root' }),
    ).not.toBeInTheDocument()
    expect(
      requests.some(
        (request) =>
          request.url === '/ingredients' && request.params.search === 'Pepper',
      ),
    ).toBe(true)
  })

  it('loads categories and sends the selected category id to the catalogue query', async () => {
    const { requests } = mockCatalogueApi()
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    )

    const categorySelect = await screen.findByLabelText('Category')
    expect(
      screen.getByRole('option', { name: 'Spice' }),
    ).toHaveValue(String(ingredientCategoryDto.id))

    await user.selectOptions(categorySelect, String(ingredientCategoryDto.id))

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.url === '/ingredients' &&
            request.params.ingredient_category_id === 13,
        ),
      ).toBe(true)
    })
  })

  it('paginates catalogue results with Previous and Next controls', async () => {
    const { requests } = mockCatalogueApi({
      secondPageIngredients: [catalogueCardamom],
    })
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    )
    await screen.findByRole('checkbox', { name: 'Select Laravel Turmeric Root' })

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(
      await screen.findByRole('checkbox', {
        name: 'Select Laravel Cardamom Pods',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    expect(
      requests.some(
        (request) =>
          request.url === '/ingredients' && request.params.page === 2,
      ),
    ).toBe(true)
  })

  it('adds a manual catalogue ingredient once and removes it without keeping a copy', async () => {
    mockCatalogueApi()
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(screen.getByRole('checkbox', { name: 'Select Brinjal' }))
    await user.click(
      screen.getByRole('checkbox', { name: 'Select Red lentils (masoor dhal)' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    )
    const catalogueCheckbox = await screen.findByRole('checkbox', {
      name: 'Select Laravel Turmeric Root',
    })

    await user.click(catalogueCheckbox)
    await user.click(catalogueCheckbox)
    expect(
      screen.getByRole('heading', { name: 'Final selection (1)' }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Remove Laravel Turmeric Root' }),
    )
    expect(
      screen.getByRole('heading', { name: 'Final selection (0)' }),
    ).toBeInTheDocument()

    await user.click(catalogueCheckbox)
    await user.click(screen.getByRole('button', { name: 'Confirm & Continue' }))

    const received = screen.getAllByTestId('received-ingredient')
    expect(received).toHaveLength(1)
    expect(received[0]).toHaveTextContent('82:Laravel Turmeric Root')
  })

  it('shows an empty state when no catalogue ingredients match', async () => {
    mockCatalogueApi({ ingredients: [] })
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    )

    expect(
      await screen.findByText('No catalogue ingredients match this search.'),
    ).toBeInTheDocument()
  })

  it('shows the catalogue error and recovers with Try again', async () => {
    const { state } = mockCatalogueApi()
    state.failIngredients = true
    const user = userEvent.setup()

    await renderAndDetect()
    await user.click(
      screen.getByRole('button', { name: 'Add Ingredient Manually' }),
    )

    expect(await screen.findByText('Catalogue unavailable.')).toBeInTheDocument()
    expect(screen.getByText('Backend unavailable')).toBeInTheDocument()

    state.failIngredients = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(
      await screen.findByRole('checkbox', {
        name: 'Select Laravel Turmeric Root',
      }),
    ).toBeInTheDocument()
  })
})
