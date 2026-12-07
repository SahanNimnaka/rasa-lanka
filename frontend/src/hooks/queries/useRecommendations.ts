import { use } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AuthContext } from '../../context/authStore'
import type { ApiError } from '../../services/api'
import {
  createRecommendations,
  sendRecommendationFeedback,
} from '../../services/api/recommendationApiService'
import { mapRecommendationList } from '../../services/mappers/recommendationMappers'
import { parseApiId, queryKeys } from '../../services/queries/queryKeys'
import type {
  RecommendationFeedbackDto,
  RecommendationFeedbackPayload,
} from '../../types/apiRecommendations'

/**
 * Server-side recommendations for the selected ingredients.
 *
 * Each request saves new rows on the server, so the result is cached for the
 * whole session (per ingredient set and per user) instead of being refetched
 * on every visit or window focus.
 */
export function useRecommendations(ingredientIds: string[]) {
  const userId = use(AuthContext)?.user?.id ?? null
  const ids = [
    ...new Set(
      ingredientIds.map(parseApiId).filter((id): id is number => id !== null),
    ),
  ].sort((a, b) => a - b)

  return useQuery({
    queryKey: queryKeys.recommendations.list(ids, userId),
    queryFn: () => createRecommendations({ ingredient_ids: ids }),
    enabled: ids.length > 0,
    select: mapRecommendationList,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useRecommendationFeedback() {
  return useMutation<
    RecommendationFeedbackDto,
    ApiError,
    { recommendationId: number } & RecommendationFeedbackPayload
  >({
    mutationFn: ({ recommendationId, ...payload }) =>
      sendRecommendationFeedback(recommendationId, payload),
  })
}
