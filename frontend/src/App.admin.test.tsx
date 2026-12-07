import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from './App'
import { queryClient } from './lib/queryClient'
import { apiClient } from './services/api'
import { apiMockState, mockApiAdapter } from './test/apiMock'
import { makeAxiosError, makeAxiosResponse } from './test/queryTestUtils'
import type {
  AdminIngredientDto,
  AdminPredictionDto,
  AdminRecipeDto,
  AdminUserDto,
} from './types/admin'

const pagination = (total: number) => ({
  current_page: 1,
  per_page: 20,
  total,
  last_page: 1,
  from: total ? 1 : null,
  to: total || null,
})

const list = <T,>(data: T[]) => ({
  success: true,
  data,
  links: { first: null, last: null, prev: null, next: null },
  meta: { api_version: 'v1', pagination: pagination(data.length) },
})

const item = <T,>(data: T) => ({
  success: true,
  data,
  meta: { api_version: 'v1' },
})

const admin: AdminUserDto = {
  id: 1,
  name: 'Sahan Perera',
  email: 'sahan@example.com',
  role: 'admin',
  is_active: true,
  disabled_at: null,
  joined_at: '2026-11-20T00:00:00Z',
}

const brinjal: AdminIngredientDto = {
  id: 10,
  name: 'Brinjal',
  name_si: 'වම්බටු',
  name_ta: null,
  ingredient_key: 'brinjal',
  description: null,
  image_url: null,
  is_detectable: true,
  model_class_label: 'brinjal',
  categories: [{ id: 3, name: 'Vegetable' }],
  recipes_count: 2,
  created_at: null,
  updated_at: null,
}

const recipe: AdminRecipeDto = {
  id: 5,
  name: 'Wambatu Curry',
  description: 'Fried brinjal curry',
  recipe_category_id: 2,
  recipe_category: { id: 2, name: 'Curries' },
  image_url: null,
  servings: 4,
  preparation_time_minutes: 15,
  cooking_time_minutes: 25,
  total_time_minutes: 40,
  ingredients: [
    {
      ingredient_id: 10,
      name: 'Brinjal',
      quantity: 250,
      unit: 'g',
      original_quantity_text: null,
    },
  ],
  steps: ['Cut the brinjal.', 'Fry until golden.'],
  tags: ['spicy'],
  created_at: null,
  updated_at: null,
}

const prediction: AdminPredictionDto = {
  id: 7,
  detection_id: 3,
  ingredient: { id: 10, name: 'Brinjal', model_class_label: 'brinjal' },
  confidence: 0.42,
  bounding_box: null,
  image_url: null,
  model_version: 'v1',
  user: { id: 2, name: 'Nimal' },
  is_flagged_wrong: false,
  corrected_ingredient: null,
  flag_note: null,
  flagged_by: null,
  flagged_at: null,
  created_at: '2026-12-01T00:00:00Z',
}

interface Sent {
  method: string
  url: string
  body: unknown
}

let isAdmin: boolean
let sent: Sent[]
let users: AdminUserDto[]

function body(config: InternalAxiosRequestConfig): unknown {
  return typeof config.data === 'string' ? JSON.parse(config.data) : undefined
}

const adminAdapter: AxiosAdapter = async (config) => {
  const method = config.method?.toLowerCase() ?? 'get'
  const url = config.url ?? ''

  if (method !== 'get') {
    sent.push({ method, url, body: body(config) })
  }

  if (url === '/admin/me') {
    return isAdmin
      ? makeAxiosResponse(config, item(admin))
      : Promise.reject(
          makeAxiosError(config, 403, 'FORBIDDEN', 'Admin access is required.'),
        )
  }
  if (url === '/admin/analytics/summary') {
    return makeAxiosResponse(
      config,
      item({
        total_users: 12,
        active_users: 11,
        total_scans: 40,
        total_recommendations: 90,
        total_ratings: 8,
        average_rating: 4.25,
        flagged_predictions: 3,
      }),
    )
  }
  if (url === '/admin/analytics/top-ingredients') {
    return makeAxiosResponse(
      config,
      item([
        {
          ingredient_id: 10,
          name: 'Brinjal',
          model_class_label: 'brinjal',
          detections_count: 25,
          average_confidence: 0.91,
        },
      ]),
    )
  }
  if (url === '/admin/analytics/top-recipes') {
    return makeAxiosResponse(config, item([]))
  }
  if (url === '/admin/recipes' && method === 'get') {
    return makeAxiosResponse(config, list([recipe]))
  }
  if (url === '/admin/recipes' && method === 'post') {
    return makeAxiosResponse(config, item({ ...recipe, id: 6 }), 201)
  }
  if (url === '/admin/recipes/5' && method === 'get') {
    return makeAxiosResponse(config, item(recipe))
  }
  if (url === '/admin/recipes/5' && method === 'put') {
    return makeAxiosResponse(config, item(recipe))
  }
  if (url === '/admin/ingredients' && method === 'get') {
    return makeAxiosResponse(config, list([brinjal]))
  }
  if (url === '/admin/ingredients' && method === 'post') {
    return Promise.reject(
      makeAxiosError(
        config,
        422,
        'VALIDATION_FAILED',
        'The given data was invalid.',
      ),
    )
  }
  if (url === '/admin/tags') {
    return makeAxiosResponse(
      config,
      item([{ id: 1, name: 'spicy', recipes_count: 1 }]),
    )
  }
  if (url === '/recipe-categories' || url === '/ingredient-categories') {
    return makeAxiosResponse(
      config,
      list(
        url === '/recipe-categories'
          ? [{ id: 2, name: 'Curries', description: null }]
          : [{ id: 3, name: 'Vegetable', description: null }],
      ),
    )
  }
  if (url === '/admin/users') {
    return makeAxiosResponse(config, list(users))
  }
  const disable = url.match(/^\/admin\/users\/(\d+)\/disable$/)
  if (disable) {
    const id = Number(disable[1])
    users = users.map((u) => (u.id === id ? { ...u, is_active: false } : u))
    return makeAxiosResponse(config, item(users.find((u) => u.id === id)))
  }
  if (url === '/admin/predictions') {
    return makeAxiosResponse(config, list([prediction]))
  }
  if (url === '/admin/predictions/7/flag') {
    return makeAxiosResponse(
      config,
      item({ ...prediction, is_flagged_wrong: true }),
    )
  }

  return mockApiAdapter(config)
}

function renderAdmin(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  queryClient.clear()
  isAdmin = true
  sent = []
  users = [
    admin,
    {
      id: 2,
      name: 'Nimal',
      email: 'nimal@example.com',
      role: null,
      is_active: true,
      disabled_at: null,
      scans_count: 4,
      joined_at: '2026-12-01T00:00:00Z',
    },
  ]
  apiClient.defaults.adapter = adminAdapter
})

describe('admin dashboard access', () => {
  it('sends a guest to the login page', async () => {
    apiMockState.authenticated = false
    renderAdmin('/admin')

    expect(
      await screen.findByRole('heading', {
        name: /welcome back|log in|sign in/i,
      }),
    ).toBeInTheDocument()
  })

  it('tells a normal user the area is admin only', async () => {
    isAdmin = false
    renderAdmin('/admin')

    expect(
      await screen.findByRole('heading', { name: 'Admin access only' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('navigation', { name: 'Admin navigation' }),
    ).toBeNull()
  })

  it('shows the overview numbers to an admin', async () => {
    renderAdmin('/admin')

    expect(
      await screen.findByRole('heading', { name: 'Overview' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Total users')).toBeInTheDocument()
    expect(screen.getByText('12')).toBeInTheDocument()
    expect(screen.getByText('4.3 / 5')).toBeInTheDocument()
    expect(screen.getByText('Brinjal')).toBeInTheDocument()
    expect(
      screen.getByText('No recommendations in this period yet.'),
    ).toBeInTheDocument()
  })
})

describe('admin recipes', () => {
  it('lists recipes with their category and tags', async () => {
    renderAdmin('/admin/recipes')

    const row = (await screen.findByText('Wambatu Curry')).closest('tr')!
    expect(within(row).getByText('Curries')).toBeInTheDocument()
    expect(within(row).getByText('40 min')).toBeInTheDocument()
    expect(within(row).getByText('spicy')).toBeInTheDocument()
  })

  it('validates the form before sending it', async () => {
    const user = userEvent.setup()
    renderAdmin('/admin/recipes/new')

    await user.click(
      await screen.findByRole('button', { name: 'Create recipe' }),
    )

    expect(
      await screen.findByText('Enter the recipe name.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Choose a category.')).toBeInTheDocument()
    expect(sent).toHaveLength(0)
  })

  it('creates a recipe with ingredients, steps and tags', async () => {
    const user = userEvent.setup()
    renderAdmin('/admin/recipes/new')

    await user.type(await screen.findByLabelText('Name'), 'Parippu')
    await screen.findByRole('option', { name: 'Curries' })
    await user.selectOptions(screen.getByLabelText('Category'), '2')
    await user.type(screen.getByLabelText('Servings'), '4')
    await screen.findByRole('option', { name: 'Brinjal' })
    await user.selectOptions(screen.getByLabelText('Ingredient 1'), '10')
    await user.type(screen.getByLabelText('Quantity'), '200')
    await user.type(screen.getByLabelText('Unit'), 'g')
    await user.type(screen.getByLabelText('Step 1'), 'Wash the dhal.')
    await user.click(screen.getByRole('button', { name: 'Add step' }))
    await user.type(screen.getByLabelText('Step 2'), 'Boil until soft.')
    await user.type(screen.getByLabelText('Tags'), 'vegetarian, quick')
    await user.click(screen.getByRole('button', { name: 'Create recipe' }))

    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({
      method: 'post',
      url: '/admin/recipes',
      body: {
        name: 'Parippu',
        recipe_category_id: 2,
        servings: 4,
        ingredients: [{ ingredient_id: 10, quantity: 200, unit: 'g' }],
        steps: ['Wash the dhal.', 'Boil until soft.'],
        tags: ['vegetarian', 'quick'],
      },
    })
    expect(
      await screen.findByRole('heading', { name: 'Recipes' }),
    ).toBeInTheDocument()
  })

  it('loads an existing recipe into the edit form', async () => {
    const user = userEvent.setup()
    renderAdmin('/admin/recipes/5/edit')

    expect(await screen.findByDisplayValue('Wambatu Curry')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Fry until golden.')).toBeInTheDocument()
    expect(screen.getByDisplayValue('spicy')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(sent[0]?.method).toBe('put'))
    expect(sent[0]?.url).toBe('/admin/recipes/5')
  })
})

describe('admin ingredients', () => {
  it('shows names, detection label and recipe count', async () => {
    renderAdmin('/admin/ingredients')

    const row = (await screen.findByText('Brinjal')).closest('tr')!
    expect(within(row).getByText('වම්බටු')).toBeInTheDocument()
    expect(within(row).getByText('Camera: brinjal')).toBeInTheDocument()
  })

  it('asks for a model label when detection is switched on', async () => {
    const user = userEvent.setup()
    renderAdmin('/admin/ingredients/new')

    await user.type(await screen.findByLabelText('Name (English)'), 'Polos')
    await user.click(screen.getByRole('switch', { name: 'Detected by camera' }))
    await user.click(screen.getByRole('button', { name: 'Create ingredient' }))

    expect(
      await screen.findByText(
        'Choose the label the camera model uses for this ingredient.',
      ),
    ).toBeInTheDocument()
    expect(sent).toHaveLength(0)
  })
})

describe('admin users', () => {
  it('disables a user after confirming', async () => {
    const user = userEvent.setup()
    renderAdmin('/admin/users')

    const row = (await screen.findByText('nimal@example.com')).closest('tr')!
    expect(within(row).getByText('Active')).toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: 'Disable' }))
    await user.click(within(row).getByRole('button', { name: 'Yes, disable' }))

    await waitFor(() =>
      expect(sent).toContainEqual(
        expect.objectContaining({
          method: 'patch',
          url: '/admin/users/2/disable',
        }),
      ),
    )
    expect(await within(row).findByText('Disabled')).toBeInTheDocument()
  })

  it('does not offer to disable your own account', async () => {
    renderAdmin('/admin/users')

    const row = (await screen.findByText('sahan@example.com')).closest('tr')!
    expect(within(row).getByText('You')).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: 'Disable' })).toBeNull()
  })
})

describe('admin predictions log', () => {
  it('shows confidence and flags a wrong prediction', async () => {
    const user = userEvent.setup()
    renderAdmin('/admin/predictions')

    const row = (await screen.findByText('42%')).closest('tr')!
    expect(within(row).getByText('Brinjal')).toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: 'Flag as wrong' }))
    await user.type(screen.getByLabelText('Note (optional)'), 'It was pumpkin')
    await user.click(screen.getByRole('button', { name: 'Save flag' }))

    await waitFor(() =>
      expect(sent).toContainEqual({
        method: 'patch',
        url: '/admin/predictions/7/flag',
        body: { corrected_ingredient_id: null, note: 'It was pumpkin' },
      }),
    )
  })
})
