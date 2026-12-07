import { skipToken, useQuery } from '@tanstack/react-query'
import type { ApiError } from '../../services/api'
import { detectIngredients } from '../../services/api/detectionApiService'
import { queryKeys } from '../../services/queries/queryKeys'
import type { DetectionDto } from '../../types/apiDetection'
import type { ImagePreviewData } from '../../types/ingredients'

/**
 * Runs ingredient detection once per photo. It is a query, not a mutation, so
 * re-rendering or coming back to the screen with the same photo reuses the
 * result instead of saving a second scan.
 */
export function useDetectIngredients(image: ImagePreviewData | undefined) {
  const dataUrl = image?.dataUrl

  return useQuery<DetectionDto, ApiError>({
    queryKey: dataUrl
      ? queryKeys.detections.forImage(dataUrl)
      : [...queryKeys.detections.all(), 'none'],
    queryFn: dataUrl
      ? () => detectIngredients(dataUrl, image?.name)
      : skipToken,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  })
}
