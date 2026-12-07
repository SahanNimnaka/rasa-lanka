import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  adminApi,
  listAllAdminIngredients,
} from '../../services/api/adminApiService'
import {
  listIngredientCategories,
  listRecipeCategories,
} from '../../services/api/categoryApiService'
import type {
  AdminFeedbackListParams,
  AdminIngredientListParams,
  AdminIngredientPayload,
  AdminPredictionListParams,
  AdminRecipeListParams,
  AdminRecipePayload,
  AdminUserListParams,
} from '../../types/admin'

export const adminKeys = {
  all: ['rasalanka', 'admin'] as const,
  me: () => [...adminKeys.all, 'me'] as const,
  recipes: () => [...adminKeys.all, 'recipes'] as const,
  recipeList: (params: AdminRecipeListParams) =>
    [...adminKeys.recipes(), 'list', params] as const,
  recipe: (id: number) => [...adminKeys.recipes(), 'detail', id] as const,
  ingredients: () => [...adminKeys.all, 'ingredients'] as const,
  ingredientList: (params: AdminIngredientListParams) =>
    [...adminKeys.ingredients(), 'list', params] as const,
  ingredientOptions: () => [...adminKeys.ingredients(), 'options'] as const,
  ingredient: (id: number) =>
    [...adminKeys.ingredients(), 'detail', id] as const,
  tags: () => [...adminKeys.all, 'tags'] as const,
  users: (params: AdminUserListParams) =>
    [...adminKeys.all, 'users', params] as const,
  feedback: (params: AdminFeedbackListParams) =>
    [...adminKeys.all, 'feedback', params] as const,
  analytics: (days: number) => [...adminKeys.all, 'analytics', days] as const,
  predictions: () => [...adminKeys.all, 'predictions'] as const,
  predictionList: (params: AdminPredictionListParams) =>
    [...adminKeys.predictions(), params] as const,
  categories: (kind: 'recipe' | 'ingredient') =>
    [...adminKeys.all, 'categories', kind] as const,
}

export function useAdminMe(enabled = true) {
  return useQuery({
    queryKey: adminKeys.me(),
    queryFn: adminApi.me,
    enabled,
    retry: false,
    staleTime: 60_000,
  })
}

export function useAdminRecipes(params: AdminRecipeListParams) {
  return useQuery({
    queryKey: adminKeys.recipeList(params),
    queryFn: () => adminApi.listRecipes(params),
    placeholderData: keepPreviousData,
  })
}

export function useAdminRecipe(id: number | null) {
  return useQuery({
    queryKey: adminKeys.recipe(id ?? 0),
    queryFn: () => adminApi.getRecipe(id as number),
    enabled: id !== null,
  })
}

export function useSaveAdminRecipe(id: number | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      payload,
      image,
    }: {
      payload: AdminRecipePayload
      image: File | null
    }) => {
      const saved = id
        ? await adminApi.updateRecipe(id, payload)
        : await adminApi.createRecipe(payload)
      return image ? adminApi.uploadRecipeImage(saved.id, image) : saved
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.recipes() })
      void queryClient.invalidateQueries({ queryKey: adminKeys.tags() })
    },
  })
}

export function useDeleteAdminRecipe() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: adminApi.deleteRecipe,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: adminKeys.recipes() }),
  })
}

export function useAdminIngredients(params: AdminIngredientListParams) {
  return useQuery({
    queryKey: adminKeys.ingredientList(params),
    queryFn: () => adminApi.listIngredients(params),
    placeholderData: keepPreviousData,
  })
}

export function useAdminIngredientOptions() {
  return useQuery({
    queryKey: adminKeys.ingredientOptions(),
    queryFn: listAllAdminIngredients,
    staleTime: 60_000,
  })
}

export function useAdminIngredient(id: number | null) {
  return useQuery({
    queryKey: adminKeys.ingredient(id ?? 0),
    queryFn: () => adminApi.getIngredient(id as number),
    enabled: id !== null,
  })
}

export function useSaveAdminIngredient(id: number | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      payload,
      image,
    }: {
      payload: AdminIngredientPayload
      image: File | null
    }) => {
      const saved = id
        ? await adminApi.updateIngredient(id, payload)
        : await adminApi.createIngredient(payload)
      return image ? adminApi.uploadIngredientImage(saved.id, image) : saved
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: adminKeys.ingredients() }),
  })
}

export function useDeleteAdminIngredient() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: adminApi.deleteIngredient,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: adminKeys.ingredients() }),
  })
}

export function useAdminTags() {
  return useQuery({ queryKey: adminKeys.tags(), queryFn: adminApi.listTags })
}

export function useRecipeCategoryOptions() {
  return useQuery({
    queryKey: adminKeys.categories('recipe'),
    queryFn: async () => (await listRecipeCategories({ per_page: 100 })).data,
    staleTime: 5 * 60_000,
  })
}

export function useIngredientCategoryOptions() {
  return useQuery({
    queryKey: adminKeys.categories('ingredient'),
    queryFn: async () =>
      (await listIngredientCategories({ per_page: 100 })).data,
    staleTime: 5 * 60_000,
  })
}

export function useAdminUsers(params: AdminUserListParams) {
  return useQuery({
    queryKey: adminKeys.users(params),
    queryFn: () => adminApi.listUsers(params),
    placeholderData: keepPreviousData,
  })
}

export function useSetUserActive() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, active }: { id: number; active: boolean }) =>
      active ? adminApi.enableUser(id) : adminApi.disableUser(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: [...adminKeys.all, 'users'] }),
  })
}

export function useAdminFeedback(params: AdminFeedbackListParams) {
  return useQuery({
    queryKey: adminKeys.feedback(params),
    queryFn: () => adminApi.listFeedback(params),
    placeholderData: keepPreviousData,
  })
}

export function useAdminAnalytics(days = 30) {
  return useQuery({
    queryKey: adminKeys.analytics(days),
    queryFn: async () => {
      const [summary, topIngredients, topRecipes] = await Promise.all([
        adminApi.analyticsSummary(),
        adminApi.topIngredients(days),
        adminApi.topRecipes(days),
      ])
      return { summary, topIngredients, topRecipes }
    },
  })
}

export function useAdminPredictions(params: AdminPredictionListParams) {
  return useQuery({
    queryKey: adminKeys.predictionList(params),
    queryFn: () => adminApi.listPredictions(params),
    placeholderData: keepPreviousData,
  })
}

export function useFlagPrediction() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      flag,
      correctedIngredientId = null,
      note = null,
    }: {
      id: number
      flag: boolean
      correctedIngredientId?: number | null
      note?: string | null
    }) =>
      flag
        ? adminApi.flagPrediction(id, {
            corrected_ingredient_id: correctedIngredientId,
            note,
          })
        : adminApi.unflagPrediction(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: adminKeys.predictions() }),
  })
}
