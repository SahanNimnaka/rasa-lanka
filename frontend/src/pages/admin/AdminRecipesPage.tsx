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
  useAdminRecipes,
  useAdminTags,
  useDeleteAdminRecipe,
  useRecipeCategoryOptions,
} from '../../hooks/queries/useAdmin'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { tableClass, tdClass, thClass } from '../../utils/adminFormat'

export function AdminRecipesPage() {
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search)
  const [categoryId, setCategoryId] = useState('')
  const [tag, setTag] = useState('')
  const [page, setPage] = useState(1)

  const recipes = useAdminRecipes({
    search: debouncedSearch,
    category_id: categoryId ? Number(categoryId) : undefined,
    tag: tag || undefined,
    page,
  })
  const categories = useRecipeCategoryOptions()
  const tags = useAdminTags()
  const deleteRecipe = useDeleteAdminRecipe()
  const rows = recipes.data?.data ?? []

  return (
    <>
      <AdminPageHeader
        actions={
          <Link
            className="btn-variant-primary inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold"
            to="/admin/recipes/new"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add recipe
          </Link>
        }
        description="Create, edit and remove the recipes the app can recommend."
        title="Recipes"
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <SearchBox
            label="Search recipes"
            onChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            placeholder="Search by name or description"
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
            label="Filter by tag"
            onChange={(event) => {
              setTag(event.target.value)
              setPage(1)
            }}
            value={tag}
          >
            <option value="">All tags</option>
            {tags.data?.map((item) => (
              <option key={item.id} value={item.name}>
                {item.name}
              </option>
            ))}
          </SelectField>
        </div>

        {deleteRecipe.error && (
          <p className="mb-3 font-medium text-chilli-red" role="alert">
            {deleteRecipe.error.message}
          </p>
        )}

        <QueryState
          emptyMessage="No recipes match these filters."
          error={recipes.error}
          isEmpty={rows.length === 0}
          isLoading={recipes.isPending}
        />

        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Recipe</th>
                  <th className={thClass}>Category</th>
                  <th className={thClass}>Time</th>
                  <th className={thClass}>Tags</th>
                  <th className={thClass}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((recipe) => (
                  <tr key={recipe.id}>
                    <td className={tdClass}>
                      <div className="flex items-center gap-3">
                        {recipe.image_url ? (
                          <img
                            alt=""
                            className="h-10 w-10 rounded-lg object-cover"
                            src={recipe.image_url}
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="h-10 w-10 rounded-lg bg-forest-green/8"
                          />
                        )}
                        <span className="font-semibold">{recipe.name}</span>
                      </div>
                    </td>
                    <td className={tdClass}>
                      {recipe.recipe_category?.name ?? '—'}
                    </td>
                    <td className={tdClass}>
                      {recipe.total_time_minutes
                        ? `${recipe.total_time_minutes} min`
                        : '—'}
                    </td>
                    <td className={tdClass}>
                      <div className="flex flex-wrap gap-1">
                        {recipe.tags?.map((name) => (
                          <StatusBadge key={name} tone="gray">
                            {name}
                          </StatusBadge>
                        ))}
                      </div>
                    </td>
                    <td className={`${tdClass} text-right`}>
                      <div className="inline-flex gap-2">
                        <Link
                          aria-label={`Edit ${recipe.name}`}
                          className="btn-variant-secondary inline-flex min-h-9 items-center rounded-full border px-3 text-sm font-semibold"
                          to={`/admin/recipes/${recipe.id}/edit`}
                        >
                          Edit
                        </Link>
                        <ConfirmButton
                          confirmLabel="Yes, delete"
                          disabled={deleteRecipe.isPending}
                          label="Delete"
                          onConfirm={() => deleteRecipe.mutate(recipe.id)}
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
          pagination={recipes.data?.pagination}
        />
      </Card>
    </>
  )
}
