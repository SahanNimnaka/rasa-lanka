import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  AdminPageHeader,
  ConfirmButton,
  Pagination,
  QueryState,
  SearchBox,
  SelectField,
  StatusBadge,
} from '../../components/admin/AdminUi'
import { Card } from '../../components/ui/Card'
import {
  useAdminIngredients,
  useDeleteAdminIngredient,
  useIngredientCategoryOptions,
} from '../../hooks/queries/useAdmin'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { tableClass, tdClass, thClass } from '../../utils/adminFormat'

export function AdminIngredientsPage() {
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search)
  const [categoryId, setCategoryId] = useState('')
  const [detectable, setDetectable] = useState('')
  const [page, setPage] = useState(1)

  const ingredients = useAdminIngredients({
    search: debouncedSearch,
    category_id: categoryId ? Number(categoryId) : undefined,
    detectable: detectable === '' ? undefined : detectable === 'yes',
    page,
  })
  const categories = useIngredientCategoryOptions()
  const deleteIngredient = useDeleteAdminIngredient()
  const rows = ingredients.data?.data ?? []

  return (
    <>
      <AdminPageHeader
        actions={
          <Link
            className="btn-variant-primary inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold"
            to="/admin/ingredients/new"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add ingredient
          </Link>
        }
        description="Manage ingredient names, photos and which ones the camera can detect."
        title="Ingredients"
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <SearchBox
            label="Search ingredients"
            onChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            placeholder="Search in English, Sinhala or Tamil"
            value={search}
          />
          <SelectField
            hideLabel
            label="Filter by category"
            onChange={(event) => {
              setCategoryId(event.target.value)
              setPage(1)
            }}
            value={categoryId}
          >
            <option value="">All categories</option>
            {categories.data?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            hideLabel
            label="Filter by detection"
            onChange={(event) => {
              setDetectable(event.target.value)
              setPage(1)
            }}
            value={detectable}
          >
            <option value="">Detected and suggested</option>
            <option value="yes">Detected by camera</option>
            <option value="no">Suggested only</option>
          </SelectField>
        </div>

        {deleteIngredient.error && (
          <p className="mb-3 font-medium text-chilli-red" role="alert">
            {deleteIngredient.error.message}
          </p>
        )}

        <QueryState
          emptyMessage="No ingredients match these filters."
          error={ingredients.error}
          isEmpty={rows.length === 0}
          isLoading={ingredients.isPending}
        />

        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Ingredient</th>
                  <th className={thClass}>Sinhala / Tamil</th>
                  <th className={thClass}>Category</th>
                  <th className={thClass}>Detection</th>
                  <th className={thClass}>Recipes</th>
                  <th className={thClass}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((ingredient) => (
                  <tr key={ingredient.id}>
                    <td className={tdClass}>
                      <div className="flex items-center gap-3">
                        {ingredient.image_url ? (
                          <img
                            alt=""
                            className="h-10 w-10 rounded-lg object-cover"
                            src={ingredient.image_url}
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="h-10 w-10 rounded-lg bg-forest-green/8"
                          />
                        )}
                        <span className="font-semibold">{ingredient.name}</span>
                      </div>
                    </td>
                    <td className={tdClass}>
                      {[ingredient.name_si, ingredient.name_ta]
                        .filter(Boolean)
                        .join(' / ') || '—'}
                    </td>
                    <td className={tdClass}>
                      {ingredient.categories?.map((c) => c.name).join(', ') ||
                        '—'}
                    </td>
                    <td className={tdClass}>
                      {ingredient.is_detectable ? (
                        <StatusBadge tone="green">
                          Camera: {ingredient.model_class_label}
                        </StatusBadge>
                      ) : (
                        <StatusBadge tone="gray">Suggested</StatusBadge>
                      )}
                    </td>
                    <td className={tdClass}>{ingredient.recipes_count ?? 0}</td>
                    <td className={`${tdClass} text-right`}>
                      <div className="inline-flex gap-2">
                        <Link
                          aria-label={`Edit ${ingredient.name}`}
                          className="btn-variant-secondary inline-flex min-h-9 items-center rounded-full border px-3 text-sm font-semibold"
                          to={`/admin/ingredients/${ingredient.id}/edit`}
                        >
                          Edit
                        </Link>
                        <ConfirmButton
                          confirmLabel="Yes, delete"
                          disabled={deleteIngredient.isPending}
                          label="Delete"
                          onConfirm={() =>
                            deleteIngredient.mutate(ingredient.id)
                          }
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          onPageChange={setPage}
          pagination={ingredients.data?.pagination}
        />
      </Card>
    </>
  )
}
