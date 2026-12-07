import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { useFieldArray, useForm, type Path } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import {
  AdminPageHeader,
  QueryState,
  SelectField,
  TextareaField,
} from '../../components/admin/AdminUi'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import {
  useAdminIngredientOptions,
  useAdminRecipe,
  useRecipeCategoryOptions,
  useSaveAdminRecipe,
} from '../../hooks/queries/useAdmin'
import { parseApiId } from '../../services/queries/queryKeys'
import type { AdminRecipeDto, AdminRecipePayload } from '../../types/admin'
import { applyApiErrors } from './adminFormErrors'

const optionalNumber = (message: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === '' || Number(value) >= 0, message)

const recipeSchema = z.object({
  name: z.string().trim().min(1, 'Enter the recipe name.').max(255),
  description: z.string().max(5000),
  recipe_category_id: z.string().min(1, 'Choose a category.'),
  servings: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || Number(value) > 0,
      'Servings must be more than 0.',
    ),
  preparation_time_minutes: optionalNumber('Use a whole number of minutes.'),
  cooking_time_minutes: optionalNumber('Use a whole number of minutes.'),
  ingredients: z
    .array(
      z.object({
        ingredient_id: z.string().min(1, 'Choose an ingredient.'),
        quantity: optionalNumber('Quantity must be 0 or more.'),
        unit: z.string().trim().max(50),
      }),
    )
    .min(1, 'Add at least one ingredient.'),
  steps: z
    .array(
      z.object({
        text: z.string().trim().min(1, 'Write this step or remove it.'),
      }),
    )
    .min(1, 'Add at least one step.'),
  tags: z.string(),
})

export type RecipeFormValues = z.infer<typeof recipeSchema>

function toFormValues(recipe?: AdminRecipeDto): RecipeFormValues {
  const text = (value: number | null | undefined) =>
    value === null || value === undefined ? '' : String(value)

  return {
    name: recipe?.name ?? '',
    description: recipe?.description ?? '',
    recipe_category_id: recipe ? String(recipe.recipe_category_id) : '',
    servings: text(recipe?.servings),
    preparation_time_minutes: text(recipe?.preparation_time_minutes),
    cooking_time_minutes: text(recipe?.cooking_time_minutes),
    ingredients: recipe?.ingredients?.length
      ? recipe.ingredients.map((row) => ({
          ingredient_id: String(row.ingredient_id),
          quantity: text(row.quantity),
          unit: row.unit ?? '',
        }))
      : [{ ingredient_id: '', quantity: '', unit: '' }],
    steps: recipe?.steps?.length
      ? recipe.steps.map((step) => ({ text: step }))
      : [{ text: '' }],
    tags: recipe?.tags?.join(', ') ?? '',
  }
}

function toPayload(values: RecipeFormValues): AdminRecipePayload {
  const number = (value: string) => (value.trim() === '' ? null : Number(value))

  return {
    name: values.name.trim(),
    description: values.description.trim() || null,
    recipe_category_id: Number(values.recipe_category_id),
    servings: number(values.servings),
    preparation_time_minutes: number(values.preparation_time_minutes),
    cooking_time_minutes: number(values.cooking_time_minutes),
    ingredients: values.ingredients.map((row) => ({
      ingredient_id: Number(row.ingredient_id),
      quantity: number(row.quantity),
      unit: row.unit.trim() || null,
    })),
    steps: values.steps.map((step) => step.text.trim()),
    tags: values.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
  }
}

/** Maps API field names such as "steps.2" to this form's field names. */
function mapApiField(apiField: string): Path<RecipeFormValues> | null {
  if (/^steps\.\d+$/.test(apiField)) {
    return `${apiField}.text` as Path<RecipeFormValues>
  }
  if (/^ingredients\.\d+\.(ingredient_id|quantity|unit)$/.test(apiField)) {
    return apiField as Path<RecipeFormValues>
  }
  if (apiField.startsWith('tags')) {
    return 'tags'
  }
  const direct: string[] = [
    'name',
    'description',
    'recipe_category_id',
    'servings',
    'preparation_time_minutes',
    'cooking_time_minutes',
  ]
  return direct.includes(apiField) ? (apiField as Path<RecipeFormValues>) : null
}

function RecipeForm({ recipe }: { recipe?: AdminRecipeDto }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const categories = useRecipeCategoryOptions()
  const ingredientOptions = useAdminIngredientOptions()
  const save = useSaveAdminRecipe(recipe?.id ?? null)

  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    setError,
  } = useForm<RecipeFormValues>({
    defaultValues: toFormValues(recipe),
    resolver: zodResolver(recipeSchema),
  })
  const ingredientRows = useFieldArray({ control, name: 'ingredients' })
  const stepRows = useFieldArray({ control, name: 'steps' })

  async function onSubmit(values: RecipeFormValues) {
    setFormError('')
    try {
      await save.mutateAsync({ payload: toPayload(values), image })
      navigate('/admin/recipes')
    } catch (error) {
      setFormError(applyApiErrors(error, setError, mapApiField))
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)}>
      {formError && (
        <p
          className="mb-4 rounded-xl bg-chilli-red/10 p-3 font-medium text-chilli-red"
          role="alert"
        >
          {formError}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card className="grid gap-4">
          <h2 className="text-heading-3">Details</h2>
          <Input
            label="Name"
            {...register('name')}
            error={errors.name?.message}
          />
          <TextareaField
            label="Description"
            {...register('description')}
            error={errors.description?.message}
          />
          <SelectField
            label="Category"
            {...register('recipe_category_id')}
            error={errors.recipe_category_id?.message}
          >
            <option value="">Choose a category</option>
            {categories.data?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              inputMode="decimal"
              label="Servings"
              {...register('servings')}
              error={errors.servings?.message}
            />
            <Input
              inputMode="numeric"
              label="Prep time (min)"
              {...register('preparation_time_minutes')}
              error={errors.preparation_time_minutes?.message}
            />
            <Input
              inputMode="numeric"
              label="Cook time (min)"
              {...register('cooking_time_minutes')}
              error={errors.cooking_time_minutes?.message}
            />
          </div>
          <Input
            hint="Separate tags with commas, for example: spicy, vegetarian"
            label="Tags"
            {...register('tags')}
            error={errors.tags?.message}
          />
        </Card>

        <Card className="grid content-start gap-3">
          <h2 className="text-heading-3">Photo</h2>
          {recipe?.image_url && !image && (
            <img
              alt={`Current photo of ${recipe.name}`}
              className="aspect-video w-full rounded-xl object-cover"
              src={recipe.image_url}
            />
          )}
          <label className="grid gap-2 text-sm font-semibold">
            {recipe?.image_url ? 'Replace photo' : 'Upload photo'}
            <input
              accept="image/jpeg,image/png,image/webp"
              className="text-sm font-normal"
              onChange={(event) => setImage(event.target.files?.[0] ?? null)}
              type="file"
            />
          </label>
          <p className="text-sm text-muted">JPEG, PNG or WebP, up to 5 MB.</p>
        </Card>
      </div>

      <Card className="mt-4">
        <h2 className="text-heading-3">Ingredients</h2>
        {errors.ingredients?.message && (
          <p className="mt-2 text-sm font-medium text-chilli-red" role="alert">
            {errors.ingredients.message}
          </p>
        )}
        <ol className="mt-4 grid gap-3">
          {ingredientRows.fields.map((field, index) => (
            <li
              className="grid items-start gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]"
              key={field.id}
            >
              <SelectField
                label={`Ingredient ${index + 1}`}
                {...register(`ingredients.${index}.ingredient_id`)}
                error={errors.ingredients?.[index]?.ingredient_id?.message}
              >
                <option value="">Choose an ingredient</option>
                {ingredientOptions.data?.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </SelectField>
              <Input
                inputMode="decimal"
                label="Quantity"
                {...register(`ingredients.${index}.quantity`)}
                error={errors.ingredients?.[index]?.quantity?.message}
              />
              <Input
                label="Unit"
                placeholder="g, tsp, cup"
                {...register(`ingredients.${index}.unit`)}
                error={errors.ingredients?.[index]?.unit?.message}
              />
              <Button
                aria-label={`Remove ingredient ${index + 1}`}
                className="sm:mt-7"
                disabled={ingredientRows.fields.length === 1}
                onClick={() => ingredientRows.remove(index)}
                size="sm"
                variant="ghost"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ol>
        <Button
          className="mt-3"
          onClick={() =>
            ingredientRows.append({ ingredient_id: '', quantity: '', unit: '' })
          }
          size="sm"
          variant="secondary"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add ingredient
        </Button>
      </Card>

      <Card className="mt-4">
        <h2 className="text-heading-3">Steps</h2>
        {errors.steps?.message && (
          <p className="mt-2 text-sm font-medium text-chilli-red" role="alert">
            {errors.steps.message}
          </p>
        )}
        <ol className="mt-4 grid gap-3">
          {stepRows.fields.map((field, index) => (
            <li
              className="grid items-start gap-3 sm:grid-cols-[1fr_auto]"
              key={field.id}
            >
              <TextareaField
                className="min-h-16"
                label={`Step ${index + 1}`}
                {...register(`steps.${index}.text`)}
                error={errors.steps?.[index]?.text?.message}
              />
              <Button
                aria-label={`Remove step ${index + 1}`}
                className="sm:mt-7"
                disabled={stepRows.fields.length === 1}
                onClick={() => stepRows.remove(index)}
                size="sm"
                variant="ghost"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ol>
        <Button
          className="mt-3"
          onClick={() => stepRows.append({ text: '' })}
          size="sm"
          variant="secondary"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add step
        </Button>
      </Card>

      <div className="mt-6 flex justify-end gap-3">
        <Link
          className="btn-variant-secondary inline-flex min-h-11 items-center rounded-full border px-4 font-semibold"
          to="/admin/recipes"
        >
          Cancel
        </Link>
        <Button disabled={isSubmitting} type="submit">
          {isSubmitting
            ? 'Saving...'
            : recipe
              ? 'Save changes'
              : 'Create recipe'}
        </Button>
      </div>
    </form>
  )
}

export function AdminRecipeFormPage() {
  const { recipeId } = useParams()
  const id = recipeId === undefined ? null : parseApiId(recipeId)
  const recipe = useAdminRecipe(id)
  const isEdit = recipeId !== undefined

  return (
    <>
      <Link
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-fresh-green"
        to="/admin/recipes"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        All recipes
      </Link>
      <AdminPageHeader title={isEdit ? 'Edit recipe' : 'Add recipe'} />
      {isEdit ? (
        <>
          <QueryState
            emptyMessage="Recipe not found."
            error={recipe.error}
            isEmpty={id === null}
            isLoading={id !== null && recipe.isPending}
          />
          {recipe.data && (
            <RecipeForm key={recipe.data.id} recipe={recipe.data} />
          )}
        </>
      ) : (
        <RecipeForm />
      )}
    </>
  )
}
