import { useState } from 'react'
import {
  AdminPageHeader,
  Pagination,
  QueryState,
  SelectField,
  StatusBadge,
} from '../../components/admin/AdminUi'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import {
  useAdminIngredientOptions,
  useAdminPredictions,
  useFlagPrediction,
} from '../../hooks/queries/useAdmin'
import type { AdminPredictionDto } from '../../types/admin'
import {
  formatDate,
  formatPercent,
  tableClass,
  tdClass,
  thClass,
} from '../../utils/adminFormat'

function confidenceTone(confidence: number) {
  if (confidence >= 0.8) return 'green' as const
  if (confidence >= 0.5) return 'orange' as const
  return 'red' as const
}

function FlagForm({
  prediction,
  onDone,
}: {
  prediction: AdminPredictionDto
  onDone: () => void
}) {
  const ingredients = useAdminIngredientOptions()
  const flag = useFlagPrediction()
  const [correctedId, setCorrectedId] = useState('')
  const [note, setNote] = useState('')

  return (
    <div className="grid gap-3 rounded-xl bg-warm-cream p-3 sm:grid-cols-[1fr_1fr_auto]">
      <SelectField
        label="What was it really?"
        onChange={(event) => setCorrectedId(event.target.value)}
        value={correctedId}
      >
        <option value="">Not sure</option>
        {ingredients.data
          ?.filter((option) => option.id !== prediction.ingredient?.id)
          .map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
      </SelectField>
      <Input
        label="Note (optional)"
        onChange={(event) => setNote(event.target.value)}
        value={note}
      />
      <div className="flex items-end gap-2">
        <Button
          disabled={flag.isPending}
          onClick={() =>
            flag.mutate(
              {
                id: prediction.id,
                flag: true,
                correctedIngredientId: correctedId ? Number(correctedId) : null,
                note: note.trim() || null,
              },
              { onSuccess: onDone },
            )
          }
          size="sm"
          variant="danger"
        >
          Save flag
        </Button>
        <Button onClick={onDone} size="sm" variant="ghost">
          Cancel
        </Button>
      </div>
      {flag.error && (
        <p
          className="text-sm font-medium text-chilli-red sm:col-span-3"
          role="alert"
        >
          {flag.error.message}
        </p>
      )}
    </div>
  )
}

export function AdminPredictionsPage() {
  const [ingredientId, setIngredientId] = useState('')
  const [flagged, setFlagged] = useState('')
  const [sort, setSort] = useState<'newest' | 'lowest_confidence'>('newest')
  const [page, setPage] = useState(1)
  const [flaggingId, setFlaggingId] = useState<number | null>(null)

  const predictions = useAdminPredictions({
    ingredient_id: ingredientId ? Number(ingredientId) : undefined,
    flagged: flagged === '' ? undefined : flagged === 'yes',
    sort,
    page,
  })
  const ingredients = useAdminIngredientOptions()
  const unflag = useFlagPrediction()
  const rows = predictions.data?.data ?? []

  return (
    <>
      <AdminPageHeader
        description="Every ingredient the camera detected, with how sure the model was. Flag the wrong ones so they can be used to retrain the model."
        title="Predictions log"
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <SelectField
            hideLabel
            label="Filter by ingredient"
            onChange={(event) => {
              setIngredientId(event.target.value)
              setPage(1)
            }}
            value={ingredientId}
          >
            <option value="">All ingredients</option>
            {ingredients.data
              ?.filter((option) => option.is_detectable)
              .map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
          </SelectField>
          <SelectField
            hideLabel
            label="Filter by flag"
            onChange={(event) => {
              setFlagged(event.target.value)
              setPage(1)
            }}
            value={flagged}
          >
            <option value="">Flagged and not flagged</option>
            <option value="yes">Flagged as wrong</option>
            <option value="no">Not flagged</option>
          </SelectField>
          <SelectField
            hideLabel
            label="Sort predictions"
            onChange={(event) => {
              setSort(event.target.value as 'newest' | 'lowest_confidence')
              setPage(1)
            }}
            value={sort}
          >
            <option value="newest">Newest first</option>
            <option value="lowest_confidence">Lowest confidence first</option>
          </SelectField>
        </div>

        <QueryState
          emptyMessage="No predictions yet. They appear here once users start scanning photos."
          error={predictions.error}
          isEmpty={rows.length === 0}
          isLoading={predictions.isPending}
        />

        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Photo</th>
                  <th className={thClass}>Detected as</th>
                  <th className={thClass}>Confidence</th>
                  <th className={thClass}>User</th>
                  <th className={thClass}>Date</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((prediction) => (
                  <PredictionRow
                    isFlagging={flaggingId === prediction.id}
                    key={prediction.id}
                    onCancelFlag={() => setFlaggingId(null)}
                    onStartFlag={() => setFlaggingId(prediction.id)}
                    onUnflag={() =>
                      unflag.mutate({ id: prediction.id, flag: false })
                    }
                    prediction={prediction}
                    unflagPending={unflag.isPending}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          onPageChange={setPage}
          pagination={predictions.data?.pagination}
        />
      </Card>
    </>
  )
}

function PredictionRow({
  prediction,
  isFlagging,
  onStartFlag,
  onCancelFlag,
  onUnflag,
  unflagPending,
}: {
  prediction: AdminPredictionDto
  isFlagging: boolean
  onStartFlag: () => void
  onCancelFlag: () => void
  onUnflag: () => void
  unflagPending: boolean
}) {
  return (
    <>
      <tr>
        <td className={tdClass}>
          {prediction.image_url ? (
            <img
              alt={`Scan ${prediction.detection_id}`}
              className="h-12 w-12 rounded-lg object-cover"
              src={prediction.image_url}
            />
          ) : (
            <span className="text-muted">—</span>
          )}
        </td>
        <td className={tdClass}>
          <span className="font-semibold">
            {prediction.ingredient?.name ?? 'Unknown'}
          </span>
          {prediction.corrected_ingredient && (
            <p className="text-xs text-muted">
              Really: {prediction.corrected_ingredient.name}
            </p>
          )}
        </td>
        <td className={tdClass}>
          <StatusBadge tone={confidenceTone(prediction.confidence)}>
            {formatPercent(prediction.confidence)}
          </StatusBadge>
        </td>
        <td className={tdClass}>{prediction.user?.name ?? '—'}</td>
        <td className={tdClass}>{formatDate(prediction.created_at)}</td>
        <td className={tdClass}>
          {prediction.is_flagged_wrong ? (
            <StatusBadge tone="red">Flagged wrong</StatusBadge>
          ) : (
            <StatusBadge tone="gray">Not flagged</StatusBadge>
          )}
        </td>
        <td className={`${tdClass} text-right`}>
          {prediction.is_flagged_wrong ? (
            <Button
              disabled={unflagPending}
              onClick={onUnflag}
              size="sm"
              variant="secondary"
            >
              Remove flag
            </Button>
          ) : (
            !isFlagging && (
              <Button onClick={onStartFlag} size="sm" variant="secondary">
                Flag as wrong
              </Button>
            )
          )}
        </td>
      </tr>
      {isFlagging && (
        <tr>
          <td className={tdClass} colSpan={7}>
            <FlagForm onDone={onCancelFlag} prediction={prediction} />
          </td>
        </tr>
      )}
    </>
  )
}
