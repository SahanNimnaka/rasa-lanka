import { useMemo, useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MobileScreen } from '../../components/layout/MobileScreen'
import { ScreenHeader } from '../../components/layout/ScreenHeader'
import { RecipeCard } from '../../components/recipes/RecipeCard'
import { RecipeFilters } from '../../components/recipes/RecipeFilters'
import { Button } from '../../components/ui/Button'
import { LoadingIndicator } from '../../components/ui/LoadingIndicator'
import { useCookingFlow } from '../../context/cookingFlowStore'
import { useNavigateBack } from '../../hooks/useNavigateBack'
import { useRecommendations, useToggleSavedRecipe } from '../../hooks/queries'
import type { RecommendationViewModel } from '../../services/mappers/recommendationMappers'
import {
  DEFAULT_RECIPE_FILTERS,
  DEFAULT_SORT_OPTION,
  getRecommendedRecipes,
  type RecipeFilterOptions,
} from '../../services/recommendationService'
import type { RecipeSortOption } from '../../types/recipe'
import {
  recipeDurationLabel,
  recipeMetaLabel,
} from '../../utils/recipePresentation'

interface RecommendationsRouteState {
  servings?: number
}

const SORT_OPTIONS: Array<{
  value: RecipeSortOption
  label: string
}> = [
  { value: 'best-match', label: 'Best match' },
  { value: 'rating', label: 'Rating' },
  { value: 'prep-time', label: 'Prep time' },
  { value: 'name', label: 'Name (A–Z)' },
]

function recommendationMeta(item: RecommendationViewModel): string | null {
  const parts = [recipeMetaLabel(item.summary)]
  const count = item.matchedIngredients.length
  if (count > 0) {
    parts.push(`${count} matching ingredient${count === 1 ? '' : 's'}`)
  }
  // Main ingredients the user has not added yet, such as fish, which the
  // camera cannot detect and must be suggested.
  const missingMain = item.missingIngredients
    .filter((ingredient) => ingredient.isMainIngredient)
    .map((ingredient) => ingredient.name)
  if (missingMain.length > 0) {
    parts.push(`Also needs ${missingMain.join(', ')}`)
  }
  return parts.filter(Boolean).join(' · ') || null
}

export function RecipeRecommendationsScreen() {
  const navigate = useNavigate()
  const location = useLocation()
  const goBack = useNavigateBack('/ingredients/serving-size')
  const flow = useCookingFlow()
  const toggleSavedRecipe = useToggleSavedRecipe()

  const routeServings = (location.state as RecommendationsRouteState | null)
    ?.servings
  const servings = flow.ingredients.length
    ? flow.servings
    : (routeServings ?? flow.servings)

  const [sort, setSort] = useState<RecipeSortOption>(DEFAULT_SORT_OPTION)
  const [filters, setFilters] = useState<RecipeFilterOptions>(
    DEFAULT_RECIPE_FILTERS,
  )
  const [showFilters, setShowFilters] = useState(false)

  const ingredientIds = useMemo(
    () => flow.ingredients.map((ingredient) => ingredient.id),
    [flow.ingredients],
  )
  const recommendationsQuery = useRecommendations(ingredientIds)
  const canGiveFeedback = recommendationsQuery.data?.canGiveFeedback ?? false

  const recipes = useMemo(
    () =>
      getRecommendedRecipes(recommendationsQuery.data?.recommendations ?? [], {
        servings,
        sort,
        filters,
      }),
    [filters, recommendationsQuery.data, servings, sort],
  )

  function handleSelectRecipe(recipe: RecommendationViewModel) {
    const recipeId = recipe.id
    flow.setServings(servings)
    flow.selectRecipe(recipeId)
    if (canGiveFeedback) {
      flow.rememberRecommendation(recipeId, recipe.recommendationId)
    }
    navigate(`/recipes/${recipeId}`, {
      state: { recipeId, servings },
    })
  }

  return (
    <MobileScreen aria-labelledby="recommendations-title" className="pb-12">
      <ScreenHeader onBack={goBack} />

      <section className="mt-3">
        <p className="eyebrow-label">Picked for your ingredients</p>
        <h1
          className="mt-1 text-[1.8rem] font-extrabold"
          id="recommendations-title"
        >
          Recommended Recipes
        </h1>
        <p className="mt-2 text-sm text-muted">
          Recipes for {servings} {servings === 1 ? 'person' : 'people'}
        </p>
        <p className="glass-panel mt-3 rounded-xl px-3 py-2 text-xs leading-5 text-muted">
          Recipes are ranked by how much of each recipe your ingredients cover,
          with main ingredients counting the most.
          {canGiveFeedback
            ? ' You can rate a recommendation after you cook it.'
            : ''}
        </p>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(220px,280px)_minmax(0,1fr)]">
          <aside>
            <Button
              aria-controls="recipe-filter-panel"
              aria-expanded={showFilters}
              className="lg:hidden"
              onClick={() => setShowFilters((current) => !current)}
              size="sm"
              variant="secondary"
            >
              <SlidersHorizontal aria-hidden="true" size={16} />
              Filters
            </Button>
            <div
              className={showFilters ? 'block' : 'hidden lg:block'}
              id="recipe-filter-panel"
            >
              <RecipeFilters
                filters={filters}
                onChange={setFilters}
                onClear={() => setFilters(DEFAULT_RECIPE_FILTERS)}
              />
            </div>
          </aside>

          <div className="min-w-0">
            <div className="flex items-center justify-end gap-3">
              <label className="flex items-center gap-2 text-xs text-muted">
                <span>Sort:</span>
                <select
                  aria-label="Sort recipes"
                  className="rounded-xl border border-forest-green/15 bg-white/90 px-2 py-2 text-xs font-bold text-ink shadow-sm focus:border-spice-orange focus:outline-none focus:ring-4 focus:ring-spice-orange/15"
                  onChange={(event) =>
                    setSort(event.target.value as RecipeSortOption)
                  }
                  value={sort}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {ingredientIds.length === 0 ? (
              <div className="mt-8 rounded-card border border-dashed border-forest-green/20 p-6 text-center">
                <h2 className="text-base font-bold">No ingredients yet</h2>
                <p className="mt-2 text-sm text-muted">
                  Scan or add the ingredients you have to get recipe
                  recommendations.
                </p>
                <Button
                  className="mt-4"
                  onClick={() => navigate('/ingredients/camera')}
                  size="sm"
                >
                  Add ingredients
                </Button>
              </div>
            ) : recommendationsQuery.isPending ? (
              <div className="mt-8">
                <LoadingIndicator label="Finding recipes for your ingredients..." />
              </div>
            ) : recommendationsQuery.isError ? (
              <div className="mt-8 rounded-card border border-chilli-red/20 bg-white/70 p-6 text-center">
                <h2 className="text-base font-bold">
                  Recommendations unavailable.
                </h2>
                <p className="mt-2 text-sm text-muted">
                  {recommendationsQuery.error?.message ??
                    'The recipe service is temporarily unavailable.'}
                </p>
                <Button
                  className="mt-4"
                  onClick={() => void recommendationsQuery.refetch()}
                  size="sm"
                >
                  Try again
                </Button>
              </div>
            ) : recommendationsQuery.data.recommendations.length === 0 ? (
              <div className="mt-8 rounded-card border border-dashed border-forest-green/20 p-6 text-center">
                <h2 className="text-base font-bold">No recipes found</h2>
                <p className="mt-2 text-sm text-muted">
                  None of our recipes use these ingredients yet. Try adding
                  another ingredient.
                </p>
              </div>
            ) : recipes.length === 0 ? (
              <div className="mt-8 rounded-card border border-dashed border-forest-green/20 p-6 text-center">
                <h2 className="text-base font-bold">No matching recipes</h2>
                <p className="mt-2 text-sm text-muted">
                  Try clearing a filter to see more recipes.
                </p>
                <Button
                  className="mt-4"
                  onClick={() => setFilters(DEFAULT_RECIPE_FILTERS)}
                  size="sm"
                >
                  Clear filters
                </Button>
              </div>
            ) : (
              <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {recipes.map((recipe) => (
                  <RecipeCard
                    duration={recipeDurationLabel(
                      recipe.summary.durationMinutes,
                    )}
                    isFavorite={flow.favoriteRecipeIds.includes(recipe.id)}
                    key={recipe.id}
                    matchPercent={recipe.matchPercent}
                    meta={recommendationMeta(recipe)}
                    name={recipe.summary.name}
                    onSelect={() => handleSelectRecipe(recipe)}
                    onToggleFavorite={() => void toggleSavedRecipe(recipe.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </MobileScreen>
  )
}
