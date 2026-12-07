import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { CookingFlowProvider } from '../../context/CookingFlowContext'
import {
  COOKING_FLOW_STORAGE_KEY,
  useCookingFlow,
} from '../../context/cookingFlowStore'
import {
  createQueryWrapper,
  makeAxiosError,
  makeAxiosResponse,
  setApiAdapter,
} from '../../test/queryTestUtils'
import { recipeSummaryDto } from '../../test/queryFixtures'
import type {
  RecommendationDto,
  RecommendationIngredientDto,
} from '../../types/apiRecommendations'
import { RecipeRecommendationsScreen } from './RecipeRecommendationsScreen'

function apiSummary(id: number, name: string, totalTime = 20) {
  return {
    ...recipeSummaryDto,
    id,
    name,
    total_time_minutes: totalTime,
  }
}

function ingredient(
  id: number,
  name: string,
  overrides: Partial<RecommendationIngredientDto> = {},
): RecommendationIngredientDto {
  return {
    id,
    name,
    is_main_ingredient: false,
    is_detectable: false,
    ...overrides,
  }
}

function recommendation(
  id: number,
  rank: number,
  recipe: ReturnType<typeof apiSummary>,
  matchPercent: number,
  matched: RecommendationIngredientDto[],
  missing: RecommendationIngredientDto[] = [],
): RecommendationDto {
  return {
    id,
    rank,
    score: matchPercent / 100,
    match_percent: matchPercent,
    matched_ingredients: matched,
    missing_ingredients: missing,
    recipe,
  }
}

function FlowProbe() {
  const flow = useCookingFlow()
  const ingredients = flow.ingredients
    .map((item) => `${item.id}:${item.name}:${item.quantity} ${item.unit}`)
    .join(', ')
  const recommendations = Object.entries(flow.recommendationIds)
    .map(([recipeId, recommendationId]) => `${recipeId}=${recommendationId}`)
    .join(',')
  return (
    <div data-testid="flow-probe">
      {`${ingredients} | ${flow.servings} | ${recommendations}`}
    </div>
  )
}

function RecipeDestination() {
  const { recipeId } = useParams()
  return <p>Recipe destination {recipeId}</p>
}

function renderScreen() {
  const wrapper = createQueryWrapper()
  return render(
    <MemoryRouter initialEntries={['/recipes/recommendations']}>
      <CookingFlowProvider>
        <FlowProbe />
        <Routes>
          <Route
            element={<RecipeRecommendationsScreen />}
            path="/recipes/recommendations"
          />
          <Route element={<RecipeDestination />} path="/recipes/:recipeId" />
        </Routes>
      </CookingFlowProvider>
    </MemoryRouter>,
    { wrapper },
  )
}

function seedFlow() {
  sessionStorage.setItem(
    COOKING_FLOW_STORAGE_KEY,
    JSON.stringify({
      ingredients: [
        {
          id: '81',
          name: 'Red lentils',
          source: 'catalogue',
          quantity: '200',
          unit: 'g',
        },
        {
          id: '82',
          name: 'Coconut',
          source: 'catalogue',
          quantity: '1',
          unit: 'cup',
        },
      ],
      servings: 4,
      favoriteRecipeIds: [],
      stepIndex: 0,
    }),
  )
}

const lentils = ingredient(81, 'Red lentils', {
  is_main_ingredient: true,
  is_detectable: true,
})
const coconut = ingredient(82, 'Coconut')

function mockRecommendationApi({ canGiveFeedback = true } = {}) {
  const requests: unknown[] = []

  setApiAdapter(async (config) => {
    if (config.url === '/recommendations' && config.method === 'post') {
      requests.push(JSON.parse(String(config.data)))
      return makeAxiosResponse(
        config,
        {
          success: true,
          data: {
            ingredient_ids: [81, 82],
            detection_id: null,
            can_give_feedback: canGiveFeedback,
            recommendations: [
              recommendation(
                501,
                1,
                apiSummary(11, 'Full Match Curry', 25),
                100,
                [lentils, coconut],
              ),
              recommendation(
                502,
                2,
                apiSummary(12, 'Partial Match Curry', 20),
                57,
                [lentils],
                [ingredient(83, 'Pepper')],
              ),
              recommendation(
                503,
                3,
                apiSummary(13, 'Fish Curry', 45),
                20,
                [coconut],
                [ingredient(90, 'Fish', { is_main_ingredient: true })],
              ),
            ],
          },
          meta: { api_version: 'v1' },
        },
        201,
      )
    }
    throw new Error(`Unexpected request: ${config.method} ${config.url}`)
  })

  return requests
}

describe('RecipeRecommendationsScreen', () => {
  beforeEach(() => {
    sessionStorage.clear()
    seedFlow()
  })

  it('asks the server for recommendations using the selected ingredient ids', async () => {
    const requests = mockRecommendationApi()

    renderScreen()

    expect(await screen.findByText('Full Match Curry')).toBeInTheDocument()
    expect(requests).toEqual([{ ingredient_ids: [81, 82] }])
    expect(screen.getByTestId('flow-probe')).toHaveTextContent(
      '81:Red lentils:200 g, 82:Coconut:1 cup | 4',
    )
  })

  it('keeps the server ranking and shows the match percentage', async () => {
    mockRecommendationApi()

    renderScreen()

    await waitFor(() => {
      const headings = screen
        .getAllByRole('heading', { level: 3 })
        .map((item) => item.textContent)
      expect(headings).toEqual([
        'Full Match Curry',
        'Partial Match Curry',
        'Fish Curry',
      ])
    })
    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(screen.getByText('57%')).toBeInTheDocument()
    expect(screen.getByText(/2 matching ingredients/)).toBeInTheDocument()
  })

  it('suggests a missing main ingredient the camera cannot detect', async () => {
    mockRecommendationApi()

    renderScreen()

    expect(await screen.findByText(/Also needs Fish/)).toBeInTheDocument()
    expect(screen.queryByText(/Also needs Pepper/)).not.toBeInTheDocument()
  })

  it('keeps filtering and sorting behavior with API candidates', async () => {
    mockRecommendationApi()
    const user = userEvent.setup()

    renderScreen()
    await screen.findByText('Full Match Curry')

    await user.click(screen.getByRole('button', { name: 'Filters' }))
    await user.click(screen.getByLabelText('Under 30 minutes'))

    expect(screen.getByText('Full Match Curry')).toBeInTheDocument()
    expect(screen.getByText('Partial Match Curry')).toBeInTheDocument()
    expect(screen.queryByText('Fish Curry')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByText('Fish Curry')).toBeInTheDocument()

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Sort recipes' }),
      'name',
    )
    const headings = screen
      .getAllByRole('heading', { level: 3 })
      .map((item) => item.textContent)
    expect(headings[0]).toBe('Fish Curry')
  })

  it('navigates with backend IDs and preserves favourites and servings', async () => {
    mockRecommendationApi()
    const user = userEvent.setup()

    renderScreen()
    await screen.findByText('Full Match Curry')

    await user.click(
      screen.getByRole('button', {
        name: 'Add Full Match Curry to favourites',
      }),
    )
    expect(
      screen.getByRole('button', {
        name: 'Remove Full Match Curry from favourites',
      }),
    ).toHaveAttribute('aria-pressed', 'true')

    await user.click(
      screen.getByRole('button', {
        name: /^100%ingredient match Full Match Curry/,
      }),
    )
    expect(screen.getByTestId('flow-probe')).toHaveTextContent('| 4 | 11=501')
    expect(screen.getByText('Recipe destination 11')).toBeInTheDocument()
  })

  it('does not keep the recommendation for guests, who cannot rate it', async () => {
    mockRecommendationApi({ canGiveFeedback: false })
    const user = userEvent.setup()

    renderScreen()
    await user.click(
      await screen.findByRole('button', {
        name: /^100%ingredient match Full Match Curry/,
      }),
    )

    expect(screen.getByText('Recipe destination 11')).toBeInTheDocument()
    expect(screen.getByTestId('flow-probe').textContent).toMatch(/\| 4 \| $/)
  })

  it('shows an error state when the recommendation request fails', async () => {
    setApiAdapter(async (config) => {
      throw makeAxiosError(config, 500, 'SERVER_ERROR', 'Backend unavailable')
    })

    renderScreen()

    expect(
      await screen.findByText('Recommendations unavailable.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Backend unavailable')).toBeInTheDocument()
  })

  it('says so when no recipe uses the ingredients', async () => {
    setApiAdapter(async (config) =>
      makeAxiosResponse(
        config,
        {
          success: true,
          data: {
            ingredient_ids: [81, 82],
            detection_id: null,
            can_give_feedback: true,
            recommendations: [],
          },
          meta: { api_version: 'v1' },
        },
        201,
      ),
    )

    renderScreen()

    expect(await screen.findByText('No recipes found')).toBeInTheDocument()
  })

  it('asks for ingredients first and makes no request without them', async () => {
    sessionStorage.clear()
    setApiAdapter(async (config) => {
      throw new Error(`Unexpected request: ${config.url}`)
    })

    renderScreen()

    expect(await screen.findByText('No ingredients yet')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Add ingredients' }),
    ).toBeInTheDocument()
  })
})
