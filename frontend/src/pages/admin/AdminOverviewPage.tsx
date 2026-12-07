import { useState } from 'react'
import {
  AdminPageHeader,
  QueryState,
  SelectField,
} from '../../components/admin/AdminUi'
import { Card } from '../../components/ui/Card'
import { useAdminAnalytics } from '../../hooks/queries/useAdmin'
import { formatPercent } from '../../utils/adminFormat'

function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold text-ink">{value}</p>
    </Card>
  )
}

function BarList({
  title,
  rows,
  emptyMessage,
}: {
  title: string
  rows: { key: number; label: string; value: number; detail: string }[]
  emptyMessage: string
}) {
  const max = Math.max(1, ...rows.map((row) => row.value))

  return (
    <Card>
      <h2 className="text-heading-3">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-muted">{emptyMessage}</p>
      ) : (
        <ol className="mt-4 grid gap-3">
          {rows.map((row) => (
            <li key={row.key}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="font-semibold">{row.label}</span>
                <span className="text-muted">
                  {row.value} · {row.detail}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 h-2 overflow-hidden rounded-full bg-forest-green/8"
              >
                <div
                  className="h-full rounded-full bg-fresh-green"
                  style={{ width: `${(row.value / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

export function AdminOverviewPage() {
  const [days, setDays] = useState(30)
  const { data, isPending, error } = useAdminAnalytics(days)

  return (
    <>
      <AdminPageHeader
        actions={
          <SelectField
            hideLabel
            label="Time period"
            onChange={(event) => setDays(Number(event.target.value))}
            value={days}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last year</option>
          </SelectField>
        }
        description="How people are using RasaLanka."
        title="Overview"
      />

      <QueryState
        emptyMessage=""
        error={error}
        isEmpty={false}
        isLoading={isPending}
      />

      {data && (
        <>
          <section
            aria-label="Totals"
            className="grid grid-cols-2 gap-3 lg:grid-cols-4"
          >
            <StatTile label="Total users" value={data.summary.total_users} />
            <StatTile label="Active users" value={data.summary.active_users} />
            <StatTile label="Photo scans" value={data.summary.total_scans} />
            <StatTile
              label="Recommendations"
              value={data.summary.total_recommendations}
            />
            <StatTile label="Ratings" value={data.summary.total_ratings} />
            <StatTile
              label="Average rating"
              value={
                data.summary.average_rating === null
                  ? '—'
                  : `${data.summary.average_rating.toFixed(1)} / 5`
              }
            />
            <StatTile
              label="Flagged predictions"
              value={data.summary.flagged_predictions}
            />
          </section>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <BarList
              emptyMessage="No scans in this period yet."
              rows={data.topIngredients.map((row) => ({
                key: row.ingredient_id,
                label: row.name,
                value: row.detections_count,
                detail: `avg ${formatPercent(row.average_confidence)} sure`,
              }))}
              title="Most-detected ingredients"
            />
            <BarList
              emptyMessage="No recommendations in this period yet."
              rows={data.topRecipes.map((row) => ({
                key: row.recipe_id,
                label: row.name,
                value: row.recommendations_count,
                detail:
                  row.average_rating === null
                    ? 'no ratings'
                    : `${row.average_rating.toFixed(1)} ★`,
              }))}
              title="Most-recommended recipes"
            />
          </div>
        </>
      )}
    </>
  )
}
