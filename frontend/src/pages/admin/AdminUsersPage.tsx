import { useState } from 'react'
import {
  AdminPageHeader,
  ConfirmButton,
  Pagination,
  QueryState,
  SearchBox,
  SelectField,
  StatusBadge,
} from '../../components/admin/AdminUi'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import {
  useAdminMe,
  useAdminUsers,
  useSetUserActive,
} from '../../hooks/queries/useAdmin'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import {
  formatDate,
  tableClass,
  tdClass,
  thClass,
} from '../../utils/adminFormat'

export function AdminUsersPage() {
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search)
  const [status, setStatus] = useState<'' | 'active' | 'disabled'>('')
  const [page, setPage] = useState(1)

  const users = useAdminUsers({
    search: debouncedSearch,
    status: status || undefined,
    page,
  })
  const { data: me } = useAdminMe()
  const setActive = useSetUserActive()
  const rows = users.data?.data ?? []

  return (
    <>
      <AdminPageHeader
        description="See who uses RasaLanka and disable accounts when needed."
        title="Users"
      />

      <Card>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <SearchBox
            label="Search users"
            onChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            placeholder="Search by name or email"
            value={search}
          />
          <SelectField
            hideLabel
            label="Filter by status"
            onChange={(event) => {
              setStatus(event.target.value as '' | 'active' | 'disabled')
              setPage(1)
            }}
            value={status}
          >
            <option value="">All users</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </SelectField>
        </div>

        {setActive.error && (
          <p className="mb-3 font-medium text-chilli-red" role="alert">
            {setActive.error.message}
          </p>
        )}

        <QueryState
          emptyMessage="No users match these filters."
          error={users.error}
          isEmpty={rows.length === 0}
          isLoading={users.isPending}
        />

        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Name</th>
                  <th className={thClass}>Email</th>
                  <th className={thClass}>Joined</th>
                  <th className={thClass}>Scans</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((user) => (
                  <tr key={user.id}>
                    <td className={tdClass}>
                      <span className="font-semibold">{user.name}</span>
                      {user.role === 'admin' && (
                        <span className="ml-2">
                          <StatusBadge tone="orange">Admin</StatusBadge>
                        </span>
                      )}
                    </td>
                    <td className={tdClass}>{user.email}</td>
                    <td className={tdClass}>{formatDate(user.joined_at)}</td>
                    <td className={tdClass}>{user.scans_count ?? 0}</td>
                    <td className={tdClass}>
                      {user.is_active ? (
                        <StatusBadge tone="green">Active</StatusBadge>
                      ) : (
                        <StatusBadge tone="red">Disabled</StatusBadge>
                      )}
                    </td>
                    <td className={`${tdClass} text-right`}>
                      {user.id === me?.id ? (
                        <span className="text-sm text-muted">You</span>
                      ) : user.is_active ? (
                        <ConfirmButton
                          confirmLabel="Yes, disable"
                          disabled={setActive.isPending}
                          label="Disable"
                          onConfirm={() =>
                            setActive.mutate({ id: user.id, active: false })
                          }
                        />
                      ) : (
                        <Button
                          disabled={setActive.isPending}
                          onClick={() =>
                            setActive.mutate({ id: user.id, active: true })
                          }
                          size="sm"
                          variant="secondary"
                        >
                          Enable
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          onPageChange={setPage}
          pagination={users.data?.pagination}
        />
      </Card>
    </>
  )
}
