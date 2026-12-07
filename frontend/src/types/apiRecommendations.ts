import type { RecipeSummaryDto } from './apiRecipes'

export interface RecommendationIngredientDto {
  id: number
  name: string
  is_main_ingredient: boolean
  /** False for ingredients the image model cannot see, such as fish. */
  is_detectable: boolean
}

export interface RecommendationDto {
  /** The saved recommendation; send it to the feedback endpoint. */
  id: number
  rank: number
  score: number
  match_percent: number
  matched_ingredients: RecommendationIngredientDto[]
  missing_ingredients: RecommendationIngredientDto[]
  recipe: RecipeSummaryDto
}

export interface RecommendationListDto {
  ingredient_ids: number[]
  detection_id: number | null
  /** False for guests: their recommendations are saved but cannot be rated. */
  can_give_feedback: boolean
  recommendations: RecommendationDto[]
}

export interface RecommendationRequestPayload {
  ingredient_ids: number[]
  detection_id?: number | null
  limit?: number
}

export interface RecommendationFeedbackPayload {
  rating: number
  comment?: string | null
}

export interface RecommendationFeedbackDto {
  id: number
  recommendation_id: number
  rating: number
  comment: string | null
}
