import { useState } from 'react'
import { Star } from 'lucide-react'
import {
  AdminPageHeader,
  Pagination,
  QueryState,
  SelectField,
} from '../../components/admin/AdminUi'
import { Card } from '../../components/ui/Card'
import { useAdminFeedback } from '../../hooks/queries/useAdmin'
import { formatDate } from '../../utils/adminFormat'

function Stars({ rating }: { rating: number }) {
  return (
    <span
      aria-label={`${rating} out of 5 stars`}
      className="inline-flex"
      role="img"
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          aria-hidden="true"
          className={
            value <= rating
              ? 'h-4 w-4 fill-spice-orange text-spice-orange'
              : 'h-4 w-4 text-progress-track'
          }
          key={value}
        />
      ))}
    </span>
  )
}

export function AdminFeedbackPage() {
  const [rating, setRating] = useState('')
  const [page, setPage] = useState(1)
  const feedback = useAdminFeedback({
    rating: rating ? Number(rating) : undefined,
    page,
  })
  const rows = feedback.data?.data ?? []

  return (
    <>
      <AdminPageHeader
        actions={
          <SelectField
            hideLabel
            label="Filter by rating"
            onChange={(event) => {
              setRating(event.target.value)
              setPage(1)
            }}
            value={rating}
          >
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value} star{value === 1 ? '' : 's'}
              </option>
            ))}
          </SelectField>
        }
        description="What users think of the recipes they were recommended."
        title="Feedback"
      />

      <QueryState
        emptyMessage="No ratings yet."
        error={feedback.error}
        isEmpty={rows.length === 0}
        isLoading={feedback.isPending}
      />

      <ul className="grid gap-3">
        {rows.map((item) => (
          <li key={item.id}>
            <Card className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {item.recipe?.name ?? 'Deleted recipe'}
                </p>
                <Stars rating={item.rating} />
              </div>
              {item.comment && <p className="mt-2">{item.comment}</p>}
              <p className="mt-2 text-sm text-muted">
                {item.user?.name ?? 'Unknown user'} ·{' '}
                {formatDate(item.created_at)}
              </p>
            </Card>
          </li>
        ))}
      </ul>

      <Pagination
        onPageChange={setPage}
        pagination={feedback.data?.pagination}
      />
    </>
  )
}
