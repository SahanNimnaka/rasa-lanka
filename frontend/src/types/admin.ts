export const DETECTION_CLASSES = [
  'brinjal',
  'potato',
  'pumpkin',
  'jackfruit',
  'red_lentils',
  'chicken',
  'rice',
] as const

export type DetectionClass = (typeof DETECTION_CLASSES)[number]

export interface AdminUserDto {
  id: number
  name: string
  email: string
  role: string | null
  is_active: boolean
  disabled_at: string | null
  scans_count?: number
  joined_at: string | null
}

export interface AdminRecipeIngredientDto {
  ingredient_id: number
  name: string | null
  quantity: number | null
  unit: string | null
  original_quantity_text: string | null
}

export interface AdminRecipeDto {
  id: number
  name: string
  description: string | null
  recipe_category_id: number
  recipe_category?: { id: number; name: string }
  image_url: string | null
  servings: number | null
  preparation_time_minutes: number | null
  cooking_time_minutes: number | null
  total_time_minutes: number | null
  ingredients?: AdminRecipeIngredientDto[]
  steps?: string[]
  tags?: string[]
  created_at: string | null
  updated_at: string | null
}

export interface AdminRecipePayload {
  name: string
  description: string | null
  recipe_category_id: number
  servings: number | null
  preparation_time_minutes: number | null
  cooking_time_minutes: number | null
  ingredients: {
    ingredient_id: number
    quantity: number | null
    unit: string | null
  }[]
  steps: string[]
  tags: string[]
}

export interface AdminIngredientDto {
  id: number
  name: string
  name_si: string | null
  name_ta: string | null
  ingredient_key: string
  description: string | null
  image_url: string | null
  is_detectable: boolean
  model_class_label: DetectionClass | null
  categories?: { id: number; name: string }[]
  recipes_count?: number
  created_at: string | null
  updated_at: string | null
}

export interface AdminIngredientPayload {
  name: string
  name_si: string | null
  name_ta: string | null
  description: string | null
  category_ids: number[]
  is_detectable: boolean
  model_class_label: DetectionClass | null
}

export interface AdminTagDto {
  id: number
  name: string
  recipes_count: number
}

export interface AdminFeedbackDto {
  id: number
  rating: number
  comment: string | null
  user?: { id: number; name: string }
  recommendation_id: number
  recipe?: { id: number; name: string } | null
  created_at: string | null
}

export interface AdminAnalyticsSummary {
  total_users: number
  active_users: number
  total_scans: number
  total_recommendations: number
  total_ratings: number
  average_rating: number | null
  flagged_predictions: number
}

export interface TopIngredientDto {
  ingredient_id: number
  name: string
  model_class_label: string | null
  detections_count: number
  average_confidence: number
}

export interface TopRecipeDto {
  recipe_id: number
  name: string
  recommendations_count: number
  average_rating: number | null
}

interface PredictionIngredient {
  id: number
  name: string
  model_class_label: string | null
}

export interface AdminPredictionDto {
  id: number
  detection_id: number
  ingredient: PredictionIngredient | null
  confidence: number
  bounding_box: Record<string, number> | null
  image_url: string | null
  model_version: string | null
  user: { id: number; name: string } | null
  is_flagged_wrong: boolean
  corrected_ingredient: PredictionIngredient | null
  flag_note: string | null
  flagged_by: { id: number; name: string } | null
  flagged_at: string | null
  created_at: string | null
}

export interface AdminListParams {
  page?: number
  per_page?: number
  search?: string
}

export interface AdminRecipeListParams extends AdminListParams {
  category_id?: number
  tag?: string
}

export interface AdminIngredientListParams extends AdminListParams {
  category_id?: number
  detectable?: boolean
}

export interface AdminUserListParams extends AdminListParams {
  status?: 'active' | 'disabled'
}

export interface AdminFeedbackListParams {
  page?: number
  rating?: number
  recipe_id?: number
}

export interface AdminPredictionListParams {
  page?: number
  ingredient_id?: number
  flagged?: boolean
  min_confidence?: number
  max_confidence?: number
  sort?: 'newest' | 'lowest_confidence'
}
