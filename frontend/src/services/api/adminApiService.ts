import { apiClient, bootstrapCsrf, toApiError } from '../api'
import type {
  ApiEnvelope,
  ApiListResult,
  PaginatedApiEnvelope,
} from '../../types/api'
import type {
  AdminAnalyticsSummary,
  AdminFeedbackDto,
  AdminFeedbackListParams,
  AdminIngredientDto,
  AdminIngredientListParams,
  AdminIngredientPayload,
  AdminPredictionDto,
  AdminPredictionListParams,
  AdminRecipeDto,
  AdminRecipeListParams,
  AdminRecipePayload,
  AdminTagDto,
  AdminUserDto,
  AdminUserListParams,
  TopIngredientDto,
  TopRecipeDto,
} from '../../types/admin'

/** Drops empty filters so they are not sent as `?search=`. */
function cleanParams(params: object): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(params)
      .filter(
        ([, value]) => value !== undefined && value !== null && value !== '',
      )
      .map(([key, value]) => [
        key,
        typeof value === 'boolean' ? Number(value) : (value as string | number),
      ]),
  )
}

async function getList<T>(
  url: string,
  params: object,
): Promise<ApiListResult<T>> {
  try {
    const response = await apiClient.get<PaginatedApiEnvelope<T>>(url, {
      params: cleanParams(params),
    })

    return {
      data: response.data.data,
      links: response.data.links,
      pagination: response.data.meta.pagination,
      meta: response.data.meta,
    }
  } catch (error) {
    throw toApiError(error)
  }
}

async function getItem<T>(url: string, params: object = {}): Promise<T> {
  try {
    const response = await apiClient.get<ApiEnvelope<T>>(url, {
      params: cleanParams(params),
    })
    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}

async function send<T>(
  method: 'post' | 'put' | 'patch' | 'delete',
  url: string,
  body?: unknown,
): Promise<T> {
  try {
    await bootstrapCsrf()
    const response = await apiClient.request<ApiEnvelope<T>>({
      method,
      url,
      data: body,
    })
    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}

async function uploadImage<T>(url: string, file: File): Promise<T> {
  const form = new FormData()
  form.append('image', file)

  try {
    await bootstrapCsrf()
    const response = await apiClient.post<ApiEnvelope<T>>(url, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}

export const adminApi = {
  me: () => getItem<AdminUserDto>('/admin/me'),

  listRecipes: (params: AdminRecipeListParams = {}) =>
    getList<AdminRecipeDto>('/admin/recipes', params),
  getRecipe: (id: number) => getItem<AdminRecipeDto>(`/admin/recipes/${id}`),
  createRecipe: (payload: AdminRecipePayload) =>
    send<AdminRecipeDto>('post', '/admin/recipes', payload),
  updateRecipe: (id: number, payload: AdminRecipePayload) =>
    send<AdminRecipeDto>('put', `/admin/recipes/${id}`, payload),
  deleteRecipe: (id: number) => send<null>('delete', `/admin/recipes/${id}`),
  uploadRecipeImage: (id: number, file: File) =>
    uploadImage<AdminRecipeDto>(`/admin/recipes/${id}/image`, file),

  listIngredients: (params: AdminIngredientListParams = {}) =>
    getList<AdminIngredientDto>('/admin/ingredients', params),
  getIngredient: (id: number) =>
    getItem<AdminIngredientDto>(`/admin/ingredients/${id}`),
  createIngredient: (payload: AdminIngredientPayload) =>
    send<AdminIngredientDto>('post', '/admin/ingredients', payload),
  updateIngredient: (id: number, payload: AdminIngredientPayload) =>
    send<AdminIngredientDto>('put', `/admin/ingredients/${id}`, payload),
  deleteIngredient: (id: number) =>
    send<null>('delete', `/admin/ingredients/${id}`),
  uploadIngredientImage: (id: number, file: File) =>
    uploadImage<AdminIngredientDto>(`/admin/ingredients/${id}/image`, file),

  listTags: () => getItem<AdminTagDto[]>('/admin/tags'),

  listUsers: (params: AdminUserListParams = {}) =>
    getList<AdminUserDto>('/admin/users', params),
  disableUser: (id: number) =>
    send<AdminUserDto>('patch', `/admin/users/${id}/disable`),
  enableUser: (id: number) =>
    send<AdminUserDto>('patch', `/admin/users/${id}/enable`),

  listFeedback: (params: AdminFeedbackListParams = {}) =>
    getList<AdminFeedbackDto>('/admin/feedback', params),

  analyticsSummary: () =>
    getItem<AdminAnalyticsSummary>('/admin/analytics/summary'),
  topIngredients: (days = 30) =>
    getItem<TopIngredientDto[]>('/admin/analytics/top-ingredients', { days }),
  topRecipes: (days = 30) =>
    getItem<TopRecipeDto[]>('/admin/analytics/top-recipes', { days }),

  listPredictions: (params: AdminPredictionListParams = {}) =>
    getList<AdminPredictionDto>('/admin/predictions', params),
  flagPrediction: (
    id: number,
    body: { corrected_ingredient_id: number | null; note: string | null },
  ) => send<AdminPredictionDto>('patch', `/admin/predictions/${id}/flag`, body),
  unflagPrediction: (id: number) =>
    send<AdminPredictionDto>('delete', `/admin/predictions/${id}/flag`),
}

/**
 * Loads every ingredient for pickers. The API returns at most 100 per page,
 * so this follows the pages until the last one.
 */
export async function listAllAdminIngredients(): Promise<AdminIngredientDto[]> {
  const first = await adminApi.listIngredients({ page: 1, per_page: 100 })
  const all = [...first.data]

  for (let page = 2; page <= first.pagination.last_page; page += 1) {
    const result = await adminApi.listIngredients({ page, per_page: 100 })
    all.push(...result.data)
  }

  return all
}
