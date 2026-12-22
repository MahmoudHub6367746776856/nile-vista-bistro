import { motion } from 'framer-motion';
import { CalendarCheck, LayoutDashboard, LogOut, UserRound, UtensilsCrossed } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../ui/Button';
import { cn } from '../lib/cn';

const STAFF_ROLES = new Set(['HOSTESS', 'MANAGER', 'SUPER_ADMIN']);

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function Navbar() {
  const { user, authenticated, logout, loading } = useAuth();
  const navigate = useNavigate();
  const isStaff = Boolean(user && STAFF_ROLES.has(user.role));

  return (
    <motion.header
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="sticky top-0 z-40 border-b border-black/[0.06] bg-paper/85 backdrop-blur-xl"
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          to="/"
          className="group flex items-center gap-3"
          onClick={() => {
            window.dispatchEvent(new CustomEvent('nvb:reset-wizard'));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface shadow-soft">
            <UtensilsCrossed className="h-4 w-4 text-gold transition-transform duration-500 group-hover:rotate-90" />
          </span>
          <span className="leading-tight">
            <span className="block font-serif text-lg font-medium tracking-tight text-ink">
              Nile Vista
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.32em] text-ink-muted">
              Bistro · Cairo
            </span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          <NavLink
            to="/"
            className={({ isActive }) =>
              cn(
                'rounded-full px-4 py-2 text-sm transition-colors',
                isActive ? 'bg-ink/[0.05] text-ink' : 'text-ink-muted hover:text-ink',
              )
            }
          >
            Reserve a Table
          </NavLink>
          <NavLink
            to="/my-reservations"
            className={({ isActive }) =>
              cn(
                'rounded-full px-4 py-2 text-sm transition-colors',
                isActive ? 'bg-ink/[0.05] text-ink' : 'text-ink-muted hover:text-ink',
              )
            }
          >
            My Bookings
          </NavLink>
          {isStaff ? (
            <NavLink
              to="/staff"
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-1.5 rounded-full px-4 py-2 text-sm transition-colors',
                  isActive
                    ? 'bg-ink/[0.05] text-ink'
                    : 'text-gold hover:bg-gold/10 hover:text-[#8A6D1F]',
                )
              }
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Live Board
            </NavLink>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          {loading ? (
            <div className="h-9 w-9 animate-pulse rounded-full bg-ink/[0.06]" />
          ) : authenticated && user ? (
            <>
              <Link
                to="/my-reservations"
                className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 shadow-soft transition-colors hover:bg-paper sm:flex"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold/15 text-[11px] font-semibold text-[#8A6D1F]">
                  {initials(user.fullName)}
                </span>
                <span className="max-w-[140px] truncate text-sm text-ink">{user.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <Button size="sm" onClick={() => navigate('/')}>
              <UserRound className="h-4 w-4" />
              Sign in to reserve
            </Button>
          )}
        </div>
      </nav>
      <div className="flex items-center justify-center gap-1 border-t border-black/[0.06] pb-1 md:hidden">
        <NavLink
          to="/"
          className={({ isActive }) =>
            cn(
              'flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium',
              isActive ? 'text-ink' : 'text-ink-muted',
            )
          }
        >
          <CalendarCheck className="h-3.5 w-3.5" /> Reserve
        </NavLink>
        <NavLink
          to="/my-reservations"
          className={({ isActive }) =>
            cn(
              'flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium',
              isActive ? 'text-ink' : 'text-ink-muted',
            )
          }
        >
          <CalendarCheck className="h-3.5 w-3.5" /> My Bookings
        </NavLink>
        {isStaff ? (
          <NavLink
            to="/staff"
            className={({ isActive }) =>
              cn(
                'flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium',
                isActive ? 'text-ink' : 'text-ink-muted',
              )
            }
          >
            <LayoutDashboard className="h-3.5 w-3.5" /> Live Board
          </NavLink>
        ) : null}
      </div>
    </motion.header>
  );
}