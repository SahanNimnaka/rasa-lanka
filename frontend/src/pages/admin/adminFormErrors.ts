import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { toApiError } from '../../services/api'

/**
 * Puts the API's validation messages next to the matching form fields and
 * returns a short message for the top of the form.
 */
export function applyApiErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldMap: (apiField: string) => Path<T> | null,
): string {
  const apiError = toApiError(error)

  if (!apiError.details) {
    return apiError.message
  }

  let unmatched = ''
  for (const [apiField, messages] of Object.entries(apiError.details)) {
    const field = fieldMap(apiField)
    if (field) {
      setError(field, { message: messages[0] })
    } else if (!unmatched) {
      unmatched = messages[0]
    }
  }

  return unmatched || 'Please fix the highlighted fields.'
}
