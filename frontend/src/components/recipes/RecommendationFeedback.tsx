import { useState, type FormEvent } from 'react'
import { Star } from 'lucide-react'
import { useRecommendationFeedback } from '../../hooks/queries'
import { parseApiId } from '../../services/queries/queryKeys'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'

export interface RecommendationFeedbackProps {
  recommendationId: string
  recipeName: string
}

const RATINGS = [1, 2, 3, 4, 5] as const

/**
 * Lets a logged-in user rate the recommendation they just cooked. The rating
 * is shown to admins on the Feedback page of the dashboard.
 */
export function RecommendationFeedback({
  recommendationId,
  recipeName,
}: RecommendationFeedbackProps) {
  const feedback = useRecommendationFeedback()
  const [rating, setRating] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const numericId = parseApiId(recommendationId)

  if (numericId === null) {
    return null
  }

  if (feedback.isSuccess) {
    return (
      <p
        aria-live="polite"
        className="mt-4 text-sm font-semibold text-fresh-green"
      >
        Thanks! Your rating helps us improve recommendations.
      </p>
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (rating === null || numericId === null) {
      return
    }
    feedback.mutate({
      recommendationId: numericId,
      rating,
      comment: comment.trim() || null,
    })
  }

  return (
    <form
      aria-label={`Rate the recommendation for ${recipeName}`}
      className="mt-5 border-t border-forest-green/10 pt-4 text-left"
      onSubmit={handleSubmit}
    >
      <fieldset>
        <legend className="text-sm font-bold">
          How good was this recommendation?
        </legend>
        <div className="mt-2 flex gap-1">
          {RATINGS.map((value) => (
            <button
              aria-label={`${value} out of 5`}
              aria-pressed={rating === value}
              className="rounded-full p-1 text-spice-orange transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-spice-orange"
              key={value}
              onClick={() => setRating(value)}
              type="button"
            >
              <Star
                aria-hidden="true"
                className={cn(
                  rating !== null && value <= rating && 'fill-spice-orange',
                )}
                size={26}
              />
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-3 block text-xs font-semibold text-muted">
        Comment (optional)
        <textarea
          className="mt-1 block w-full rounded-xl border border-forest-green/15 bg-white/90 px-3 py-2 text-sm text-ink shadow-sm focus:border-spice-orange focus:outline-none focus:ring-4 focus:ring-spice-orange/15"
          maxLength={1000}
          onChange={(event) => setComment(event.target.value)}
          rows={2}
          value={comment}
        />
      </label>

      {feedback.isError && (
        <p className="mt-2 text-xs text-chilli-red" role="alert">
          {feedback.error.message || 'Your rating could not be sent.'}
        </p>
      )}

      <Button
        className="mt-3"
        disabled={rating === null || feedback.isPending}
        size="sm"
        type="submit"
      >
        {feedback.isPending ? 'Sending...' : 'Send rating'}
      </Button>
    </form>
  )
}
