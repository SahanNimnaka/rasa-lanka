import {
  BarChart3,
  Carrot,
  CookingPot,
  LogOut,
  MessageSquareText,
  ScanSearch,
  Users,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/authStore'
import { useAdminMe } from '../../hooks/queries/useAdmin'
import { cn } from '../../utils/cn'

const navItems = [
  { to: '/admin', label: 'Overview', icon: BarChart3, end: true },
  { to: '/admin/recipes', label: 'Recipes', icon: CookingPot, end: false },
  { to: '/admin/ingredients', label: 'Ingredients', icon: Carrot, end: false },
  {
    to: '/admin/predictions',
    label: 'Predictions',
    icon: ScanSearch,
    end: false,
  },
  {
    to: '/admin/feedback',
    label: 'Feedback',
    icon: MessageSquareText,
    end: false,
  },
  { to: '/admin/users', label: 'Users', icon: Users, end: false },
] as const

export function AdminLayout() {
  const { logout } = useAuth()
  const { data: admin } = useAdminMe()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-dvh text-ink md:flex">
      <aside className="border-b border-forest-green/10 bg-white/90 md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-3 p-4 md:block md:p-6">
          <div>
            <p className="text-lg font-bold text-forest-green">RasaLanka</p>
            <p className="text-sm text-muted">Admin dashboard</p>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-ink hover:bg-ink/5 md:hidden"
            onClick={() => void handleLogout()}
            type="button"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            Log out
          </button>
        </div>
        <nav aria-label="Admin navigation" className="px-2 pb-3 md:px-4">
          <ul className="flex gap-1 overflow-x-auto md:flex-col">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                      isActive
                        ? 'bg-forest-green text-white'
                        : 'text-ink/80 hover:bg-forest-green/8',
                    )
                  }
                  end={end}
                  to={to}
                >
                  <Icon aria-hidden="true" className="h-4 w-4" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden border-t border-forest-green/10 p-4 md:absolute md:inset-x-0 md:bottom-0 md:block">
          {admin && (
            <p className="mb-2 truncate text-sm text-muted" title={admin.email}>
              Signed in as{' '}
              <span className="font-semibold text-ink">{admin.name}</span>
            </p>
          )}
          <button
            className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-ink hover:bg-ink/5"
            onClick={() => void handleLogout()}
            type="button"
          >
            <LogOut aria-hidden="true" className="h-4 w-4" />
            Log out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  )
}
