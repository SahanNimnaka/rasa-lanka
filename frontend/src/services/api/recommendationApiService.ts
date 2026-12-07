import { apiClient, bootstrapCsrf, toApiError } from '../api'
import type { ApiEnvelope } from '../../types/api'
import type {
  RecommendationFeedbackDto,
  RecommendationFeedbackPayload,
  RecommendationListDto,
  RecommendationRequestPayload,
} from '../../types/apiRecommendations'

/**
 * Asks the server to rank recipes for the given ingredient ids. The server
 * saves every result, so each call returns fresh recommendation ids.
 */
export async function createRecommendations(
  payload: RecommendationRequestPayload,
): Promise<RecommendationListDto> {
  try {
    await bootstrapCsrf()
    const response = await apiClient.post<ApiEnvelope<RecommendationListDto>>(
      '/recommendations',
      payload,
    )

    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}

export async function sendRecommendationFeedback(
  recommendationId: number,
  payload: RecommendationFeedbackPayload,
): Promise<RecommendationFeedbackDto> {
  try {
    await bootstrapCsrf()
    const response = await apiClient.post<
      ApiEnvelope<RecommendationFeedbackDto>
    >(`/recommendations/${recommendationId}/feedback`, payload)

    return response.data.data
  } catch (error) {
    throw toApiError(error)
  }
}
