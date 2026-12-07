import type { DetectionDto } from '../types/apiDetection'
import type { SelectedIngredient } from '../types/ingredients'

/** One ingredient the model found, already matched to a catalogue entry. */
export interface RecognizedIngredient extends SelectedIngredient {
  source: 'detected'
  /** The catalogue ingredient the backend matched this detection to. */
  catalogue: SelectedIngredient
}

/** Row ids are per detection item, so they never clash with catalogue ids. */
export function detectionRowId(itemId: number): string {
  return `detection-${itemId}`
}

export function toRecognizedIngredients(
  detection: DetectionDto | undefined,
): RecognizedIngredient[] {
  return (detection?.items ?? []).map((item) => ({
    id: detectionRowId(item.id),
    name: item.ingredient.name,
    confidence: Math.round(item.confidence * 100),
    source: 'detected',
    catalogue: {
      id: String(item.ingredient.id),
      name: item.ingredient.name,
      source: 'catalogue',
    },
  }))
}
