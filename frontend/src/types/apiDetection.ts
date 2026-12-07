export interface DetectionBoundingBox {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface DetectedIngredientDto {
  id: number
  name: string
  ingredient_key: string
  name_si: string | null
  name_ta: string | null
  image_url: string | null
}

export interface DetectionItemDto {
  id: number
  label: string | null
  confidence: number
  bounding_box: DetectionBoundingBox | null
  ingredient: DetectedIngredientDto
}

/** Response of POST /api/v1/detect. */
export interface DetectionDto {
  id: number
  model_version: string
  image_url: string | null
  items: DetectionItemDto[]
  unmapped_labels: string[]
  created_at: string | null
}
