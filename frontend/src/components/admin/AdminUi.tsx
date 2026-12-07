import {
  useId,
  useState,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import type { ApiPagination } from '../../types/api'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-heading-2">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function SearchBox({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  placeholder?: string
}) {
  return (
    <label className="relative block min-w-56 flex-1">
      <span className="sr-only">{label}</span>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
      />
      <input
        className="min-h-11 w-full rounded-xl border border-forest-green/15 bg-white pl-9 pr-3 text-sm focus:border-spice-orange focus:outline-none focus:ring-4 focus:ring-spice-orange/15"
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder ?? label}
        type="search"
        value={value}
      />
    </label>
  )
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  error?: string
  hideLabel?: boolean
}

export function SelectField({
  label,
  error,
  hideLabel,
  className,
  id,
  children,
  ...props
}: SelectFieldProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <div className="grid gap-2">
      <label
        className={cn('text-sm font-semibold', hideLabel && 'sr-only')}
        htmlFor={selectId}
      >
        {label}
      </label>
      <select
        aria-invalid={error ? true : undefined}
        className={cn(
          'min-h-11 rounded-xl border border-forest-green/15 bg-white px-3 text-sm focus:border-spice-orange focus:outline-none focus:ring-4 focus:ring-spice-orange/15',
          error && 'border-chilli-red',
          className,
        )}
        id={selectId}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p className="text-sm font-medium text-chilli-red" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export interface TextareaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
}

export function TextareaField({
  label,
  error,
  id,
  className,
  ...props
}: TextareaFieldProps) {
  const generatedId = useId()
  const textareaId = id ?? generatedId

  return (
    <div className="grid gap-2">
      <label className="text-sm font-semibold" htmlFor={textareaId}>
        {label}
      </label>
      <textarea
        aria-invalid={error ? true : undefined}
        className={cn(
          'min-h-24 rounded-xl border border-forest-green/15 bg-warm-cream/60 px-4 py-2.5 text-base focus:border-spice-orange focus:bg-white focus:outline-none focus:ring-4 focus:ring-spice-orange/15',
          error && 'border-chilli-red',
          className,
        )}
        id={textareaId}
        {...props}
      />
      {error && (
        <p className="text-sm font-medium text-chilli-red" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export function Pagination({
  pagination,
  onPageChange,
}: {
  pagination: ApiPagination | undefined
  onPageChange: (page: number) => void
}) {
  if (!pagination || pagination.last_page <= 1) {
    return null
  }

  return (
    <nav
      aria-label="Pagination"
      className="mt-4 flex items-center justify-between gap-3 text-sm"
    >
      <p className="text-muted">
        Showing {pagination.from}–{pagination.to} of {pagination.total}
      </p>
      <div className="flex gap-2">
        <Button
          disabled={pagination.current_page <= 1}
          onClick={() => onPageChange(pagination.current_page - 1)}
          size="sm"
          variant="secondary"
        >
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
          Previous
        </Button>
        <Button
          disabled={pagination.current_page >= pagination.last_page}
          onClick={() => onPageChange(pagination.current_page + 1)}
          size="sm"
          variant="secondary"
        >
          Next
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
    </nav>
  )
}

export function QueryState({
  isLoading,
  error,
  isEmpty,
  emptyMessage,
}: {
  isLoading: boolean
  error: Error | null
  isEmpty: boolean
  emptyMessage: string
}) {
  if (isLoading) {
    return <p className="py-8 text-center text-muted">Loading...</p>
  }
  if (error) {
    return (
      <p className="py-8 text-center font-medium text-chilli-red" role="alert">
        {error.message}
      </p>
    )
  }
  if (isEmpty) {
    return <p className="py-8 text-center text-muted">{emptyMessage}</p>
  }
  return null
}

/**
 * A delete or disable button that asks "Are you sure?" inline instead of
 * opening a browser dialog.
 */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  disabled,
  variant = 'danger',
}: {
  label: string
  confirmLabel: string
  onConfirm: () => void
  disabled?: boolean
  variant?: 'danger' | 'secondary'
}) {
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <Button
        disabled={disabled}
        onClick={() => setAsking(true)}
        size="sm"
        variant="secondary"
      >
        {label}
      </Button>
    )
  }

  return (
    <span className="inline-flex gap-2">
      <Button
        disabled={disabled}
        onClick={() => {
          setAsking(false)
          onConfirm()
        }}
        size="sm"
        variant={variant}
      >
        {confirmLabel}
      </Button>
      <Button onClick={() => setAsking(false)} size="sm" variant="ghost">
        Cancel
      </Button>
    </span>
  )
}

export function StatusBadge({
  tone,
  children,
}: {
  tone: 'green' | 'red' | 'orange' | 'gray'
  children: ReactNode
}) {
  const tones = {
    green: 'bg-fresh-green/12 text-fresh-green',
    red: 'bg-chilli-red/12 text-chilli-red',
    orange: 'bg-spice-orange/15 text-[#a35800]',
    gray: 'bg-ink/8 text-ink/70',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        tones[tone],
      )}
    >
      {children}
    </span>
  )
}
