// @vitest-environment node
import type { InternalAxiosRequestConfig } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { itemEnvelope, recipeSummaryDto } from '../../test/queryFixtures'
import {
  makeAxiosError,
  makeAxiosResponse,
  setApiAdapter,
} from '../../test/queryTestUtils'
import type { RecommendationListDto } from '../../types/apiRecommendations'
import { ApiError, csrfClient } from '../api'
import { mapRecommendationList } from '../mappers/recommendationMappers'
import {
  createRecommendations,
  sendRecommendationFeedback,
} from './recommendationApiService'

const listDto: RecommendationListDto = {
  ingredient_ids: [81],
  detection_id: null,
  can_give_feedback: true,
  recommendations: [
    {
      id: 501,
      rank: 1,
      score: 0.7619,
      match_percent: 76,
      matched_ingredients: [
        {
          id: 81,
          name: 'Coconut milk',
          is_main_ingredient: false,
          is_detectable: false,
        },
      ],
      missing_ingredients: [
        {
          id: 90,
          name: 'Fish',
          is_main_ingredient: true,
          is_detectable: false,
        },
      ],
      recipe: { ...recipeSummaryDto, id: 11, name: 'Fish Curry' },
    },
  ],
}

function trackCalls() {
  const calls: string[] = []
  csrfClient.defaults.adapter = vi.fn(
    async (config: InternalAxiosRequestConfig) => {
      calls.push('csrf')
      return makeAxiosResponse(config, null, 204)
    },
  )
  return calls
}

describe('recommendationApiService', () => {
  it('bootstraps CSRF, then posts the ingredient ids', async () => {
    const calls = trackCalls()
    let captured: InternalAxiosRequestConfig | undefined
    setApiAdapter(async (config) => {
      calls.push('api')
      captured = config
      return makeAxiosResponse(config, itemEnvelope(listDto), 201)
    })

    const result = await createRecommendations({ ingredient_ids: [81] })

    expect(calls).toEqual(['csrf', 'api'])
    expect(captured?.method).toBe('post')
    expect(captured?.url).toBe('/recommendations')
    expect(JSON.parse(String(captured?.data))).toEqual({ ingredient_ids: [81] })
    expect(result).toEqual(listDto)
  })

  it('posts a rating to the recommendation feedback endpoint', async () => {
    trackCalls()
    let captured: InternalAxiosRequestConfig | undefined
    setApiAdapter(async (config) => {
      captured = config
      return makeAxiosResponse(
        config,
        itemEnvelope({
          id: 9,
          recommendation_id: 501,
          rating: 5,
          comment: null,
        }),
        201,
      )
    })

    const result = await sendRecommendationFeedback(501, { rating: 5 })

    expect(captured?.url).toBe('/recommendations/501/feedback')
    expect(JSON.parse(String(captured?.data))).toEqual({ rating: 5 })
    expect(result.rating).toBe(5)
  })

  it('turns API failures into ApiError', async () => {
    trackCalls()
    setApiAdapter(async (config) => {
      throw makeAxiosError(config, 403, 'FORBIDDEN', 'Not yours')
    })

    await expect(
      sendRecommendationFeedback(501, { rating: 3 }),
    ).rejects.toMatchObject(new ApiError('Not yours', 403, 'FORBIDDEN'))
  })

  it('maps the response for the screens', () => {
    const view = mapRecommendationList(listDto)

    expect(view.canGiveFeedback).toBe(true)
    expect(view.recommendations[0]).toMatchObject({
      id: '11',
      recommendationId: '501',
      rank: 1,
      name: 'Fish Curry',
      matchPercent: 76,
      matchedIngredients: [{ id: '81', name: 'Coconut milk' }],
      missingIngredients: [
        { id: '90', name: 'Fish', isMainIngredient: true, isDetectable: false },
      ],
    })
  })
})
