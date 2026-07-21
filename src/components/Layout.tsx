import { NavLink, Outlet } from 'react-router-dom'
import { CalendarCheck, Gift, ListTodo, Trophy, UserCog, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { colorFor } from '../utils/colors'

const navItems = [
  { to: '/', label: 'Today', icon: CalendarCheck, end: true },
  { to: '/chores', label: 'Chores', icon: ListTodo },
  { to: '/rewards', label: 'Rewards', icon: Gift },
  { to: '/leaderboard', label: 'Board', icon: Trophy },
  { to: '/settings', label: 'Family', icon: UserCog },
]

export function Layout() {
  const { currentMember, selectMember, error, clearError, completions } = useApp()
  const color = currentMember ? colorFor(currentMember.color) : null
  const pendingApprovalCount =
    currentMember?.role === 'parent' ? completions.filter((c) => !c.approved).length : 0

  return (
    <div className="mx-auto flex min-h-svh max-w-lg flex-col pb-20">
      <header className="flex items-center justify-between px-4 py-3">
        <h1 className="text-lg font-bold">🏡 Family Chores</h1>
        {currentMember && (
          <button
            onClick={() => selectMember(null)}
            className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-medium ${color!.bg} ${color!.text}`}
          >
            <span className="text-lg">{currentMember.avatar}</span>
            {currentMember.name}
          </button>
        )}
      </header>

      {error && (
        <div className="mx-4 mb-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <span className="flex-1">{error}</span>
          <button onClick={clearError} aria-label="Dismiss" className="shrink-0">
            <X size={16} />
          </button>
        </div>
      )}

      <main className="flex-1 px-4">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 mx-auto flex max-w-lg border-t border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex flex-1 flex-col items-center gap-1 py-2 text-xs ${
                isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'
              }`
            }
          >
            <span className="relative">
              <Icon size={20} />
              {to === '/' && pendingApprovalCount > 0 && (
                <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
                  {pendingApprovalCount}
                </span>
              )}
            </span>
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
