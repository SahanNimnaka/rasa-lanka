import type {
  RecommendationDto,
  RecommendationIngredientDto,
  RecommendationListDto,
} from '../../types/apiRecommendations'
import { mapRecipeSummary, type RecipeSummaryViewModel } from './recipeMappers'

export interface RecommendationIngredientViewModel {
  id: string
  name: string
  isMainIngredient: boolean
  isDetectable: boolean
}

export interface RecommendationViewModel {
  /** Recipe id, so the item works with the shared sort and filter helpers. */
  id: string
  recommendationId: string
  rank: number
  name: string
  durationMinutes: number | null
  matchPercent: number
  matchedIngredients: RecommendationIngredientViewModel[]
  missingIngredients: RecommendationIngredientViewModel[]
  summary: RecipeSummaryViewModel
}

export interface RecommendationListViewModel {
  canGiveFeedback: boolean
  recommendations: RecommendationViewModel[]
}

function mapIngredient(
  dto: RecommendationIngredientDto,
): RecommendationIngredientViewModel {
  return {
    id: String(dto.id),
    name: dto.name,
    isMainIngredient: dto.is_main_ingredient,
    isDetectable: dto.is_detectable,
  }
}

export function mapRecommendation(
  dto: RecommendationDto,
): RecommendationViewModel {
  const summary = mapRecipeSummary(dto.recipe)

  return {
    id: summary.id,
    recommendationId: String(dto.id),
    rank: dto.rank,
    name: summary.name,
    durationMinutes: summary.durationMinutes,
    matchPercent: dto.match_percent,
    matchedIngredients: dto.matched_ingredients.map(mapIngredient),
    missingIngredients: dto.missing_ingredients.map(mapIngredient),
    summary,
  }
}

export function mapRecommendationList(
  dto: RecommendationListDto,
): RecommendationListViewModel {
  return {
    canGiveFeedback: dto.can_give_feedback,
    recommendations: dto.recommendations.map(mapRecommendation),
  }
}
