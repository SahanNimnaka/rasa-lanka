import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft } from 'lucide-react'
import { Controller, useForm, useWatch, type Path } from 'react-hook-form'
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
import { ToggleSwitch } from '../../components/ui/ToggleSwitch'
import {
  useAdminIngredient,
  useIngredientCategoryOptions,
  useSaveAdminIngredient,
} from '../../hooks/queries/useAdmin'
import { parseApiId } from '../../services/queries/queryKeys'
import {
  DETECTION_CLASSES,
  type AdminIngredientDto,
  type AdminIngredientPayload,
  type DetectionClass,
} from '../../types/admin'
import { applyApiErrors } from './adminFormErrors'

const ingredientSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter the ingredient name.').max(200),
    name_si: z.string().trim().max(200),
    name_ta: z.string().trim().max(200),
    description: z.string().max(5000),
    category_ids: z.array(z.string()),
    is_detectable: z.boolean(),
    model_class_label: z.string(),
  })
  .refine(
    (values) => !values.is_detectable || values.model_class_label !== '',
    {
      message: 'Choose the label the camera model uses for this ingredient.',
      path: ['model_class_label'],
    },
  )

type IngredientFormValues = z.infer<typeof ingredientSchema>

const classNames: Record<DetectionClass, string> = {
  brinjal: 'Brinjal',
  potato: 'Potato',
  pumpkin: 'Pumpkin',
  jackfruit: 'Jackfruit',
  red_lentils: 'Red lentils (parippu)',
  chicken: 'Chicken',
  rice: 'Raw rice',
}

function toFormValues(ingredient?: AdminIngredientDto): IngredientFormValues {
  return {
    name: ingredient?.name ?? '',
    name_si: ingredient?.name_si ?? '',
    name_ta: ingredient?.name_ta ?? '',
    description: ingredient?.description ?? '',
    category_ids: ingredient?.categories?.map((c) => String(c.id)) ?? [],
    is_detectable: ingredient?.is_detectable ?? false,
    model_class_label: ingredient?.model_class_label ?? '',
  }
}

function toPayload(values: IngredientFormValues): AdminIngredientPayload {
  return {
    name: values.name.trim(),
    name_si: values.name_si.trim() || null,
    name_ta: values.name_ta.trim() || null,
    description: values.description.trim() || null,
    category_ids: values.category_ids.map(Number),
    is_detectable: values.is_detectable,
    model_class_label: values.is_detectable
      ? (values.model_class_label as DetectionClass)
      : null,
  }
}

function mapApiField(apiField: string): Path<IngredientFormValues> | null {
  if (apiField.startsWith('category_ids')) {
    return 'category_ids'
  }
  const direct = [
    'name',
    'name_si',
    'name_ta',
    'description',
    'model_class_label',
  ]
  return direct.includes(apiField)
    ? (apiField as Path<IngredientFormValues>)
    : null
}

function IngredientForm({ ingredient }: { ingredient?: AdminIngredientDto }) {
  const navigate = useNavigate()
  const [formError, setFormError] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const categories = useIngredientCategoryOptions()
  const save = useSaveAdminIngredient(ingredient?.id ?? null)

  const {
    control,
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
    setError,
  } = useForm<IngredientFormValues>({
    defaultValues: toFormValues(ingredient),
    resolver: zodResolver(ingredientSchema),
  })
  const isDetectable = useWatch({ control, name: 'is_detectable' })

  async function onSubmit(values: IngredientFormValues) {
    setFormError('')
    try {
      await save.mutateAsync({ payload: toPayload(values), image })
      navigate('/admin/ingredients')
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
          <h2 className="text-heading-3">Names</h2>
          <Input
            label="Name (English)"
            {...register('name')}
            error={errors.name?.message}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Sinhala name"
              lang="si"
              {...register('name_si')}
              error={errors.name_si?.message}
            />
            <Input
              label="Tamil name"
              lang="ta"
              {...register('name_ta')}
              error={errors.name_ta?.message}
            />
          </div>
          <TextareaField
            label="Description"
            {...register('description')}
            error={errors.description?.message}
          />
          <fieldset>
            <legend className="text-sm font-semibold">Categories</legend>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
              {categories.data?.map((category) => (
                <label
                  className="inline-flex items-center gap-2 text-sm"
                  key={category.id}
                >
                  <input
                    type="checkbox"
                    value={String(category.id)}
                    {...register('category_ids')}
                  />
                  {category.name}
                </label>
              ))}
            </div>
            {errors.category_ids?.message && (
              <p
                className="mt-2 text-sm font-medium text-chilli-red"
                role="alert"
              >
                {errors.category_ids.message}
              </p>
            )}
          </fieldset>
        </Card>

        <div className="grid content-start gap-4">
          <Card className="grid gap-3">
            <h2 className="text-heading-3">Camera detection</h2>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm">
                The camera model can detect this ingredient
              </p>
              <Controller
                control={control}
                name="is_detectable"
                render={({ field }) => (
                  <ToggleSwitch
                    checked={field.value}
                    label="Detected by camera"
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
            {isDetectable ? (
              <SelectField
                label="Model class label"
                {...register('model_class_label')}
                error={errors.model_class_label?.message}
              >
                <option value="">Choose a label</option>
                {DETECTION_CLASSES.map((label) => (
                  <option key={label} value={label}>
                    {classNames[label]} ({label})
                  </option>
                ))}
              </SelectField>
            ) : (
              <p className="text-sm text-muted">
                Not detected. The system suggests it from recipes instead.
              </p>
            )}
          </Card>

          <Card className="grid gap-3">
            <h2 className="text-heading-3">Photo</h2>
            {ingredient?.image_url && !image && (
              <img
                alt={`Current photo of ${ingredient.name}`}
                className="aspect-square w-32 rounded-xl object-cover"
                src={ingredient.image_url}
              />
            )}
            <label className="grid gap-2 text-sm font-semibold">
              {ingredient?.image_url ? 'Replace photo' : 'Upload photo'}
              <input
                accept="image/jpeg,image/png,image/webp"
                className="text-sm font-normal"
                onChange={(event) => setImage(event.target.files?.[0] ?? null)}
                type="file"
              />
            </label>
          </Card>
        </div>
      </div>

      <div className="mt-6 flex justify-end gap-3">
        <Link
          className="btn-variant-secondary inline-flex min-h-11 items-center rounded-full border px-4 font-semibold"
          to="/admin/ingredients"
        >
          Cancel
        </Link>
        <Button disabled={isSubmitting} type="submit">
          {isSubmitting
            ? 'Saving...'
            : ingredient
              ? 'Save changes'
              : 'Create ingredient'}
        </Button>
      </div>
    </form>
  )
}

export function AdminIngredientFormPage() {
  const { ingredientId } = useParams()
  const id = ingredientId === undefined ? null : parseApiId(ingredientId)
  const ingredient = useAdminIngredient(id)
  const isEdit = ingredientId !== undefined

  return (
    <>
      <Link
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-fresh-green"
        to="/admin/ingredients"
      >
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        All ingredients
      </Link>
      <AdminPageHeader title={isEdit ? 'Edit ingredient' : 'Add ingredient'} />
      {isEdit ? (
        <>
          <QueryState
            emptyMessage="Ingredient not found."
            error={ingredient.error}
            isEmpty={id === null}
            isLoading={id !== null && ingredient.isPending}
          />
          {ingredient.data && (
            <IngredientForm
              ingredient={ingredient.data}
              key={ingredient.data.id}
            />
          )}
        </>
      ) : (
        <IngredientForm />
      )}
    </>
  )
}
