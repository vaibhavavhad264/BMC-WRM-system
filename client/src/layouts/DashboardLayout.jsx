import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  Droplets,
  MapPin,
  Building2,
  FlaskConical,
  CloudRain,
  MessageSquareWarning,
  PlusCircle,
  BellRing,
  BarChart3,
  Sprout,
  ShieldCheck,
  PlugZap,
  Bell,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  LogOut,
  LogIn,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import NotificationBell from '../components/NotificationBell';
import Button from '../components/ui/Button';

export default function DashboardLayout({ title, subtitle, breadcrumbs = [], actions, children }) {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    document.title = title ? `${title} | ${t('app.name')}` : t('app.name');
  }, [title, t]);

  const navGroups = [
    {
      label: t('nav.monitoring'),
      items: [
        { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
        { to: '/sources', label: t('nav.reservoirs'), icon: Droplets },
        { to: '/weather', label: t('nav.weather'), icon: CloudRain },
        { to: '/map', label: t('nav.map'), icon: MapPin },
        { to: '/wards', label: t('nav.wards'), icon: Building2 },
        { to: '/quality', label: t('nav.quality'), icon: FlaskConical },
      ],
    },
    {
      label: t('nav.civicOps'),
      items: [
        ...(user?.role === 'citizen'
          ? [{ to: '/complaints/new', label: t('nav.reportIssue'), icon: PlusCircle }]
          : []),
        ...(user
          ? [
              {
                to: '/complaints',
                label: user.role === 'citizen' ? t('nav.myComplaints') : t('nav.complaintQueue'),
                icon: MessageSquareWarning,
              },
              { to: '/notifications', label: t('nav.notifications'), icon: Bell },
            ]
          : []),
        { to: '/alerts', label: t('nav.alerts'), icon: BellRing },
        { to: '/analytics', label: t('nav.analytics'), icon: BarChart3 },
        { to: '/conservation', label: t('nav.conservation'), icon: Sprout },
      ],
    },
    ...(user?.role === 'admin'
      ? [
          {
            label: t('nav.administration'),
            items: [
              { to: '/admin', label: t('nav.admin'), icon: ShieldCheck },
              { to: '/admin/integrations', label: t('nav.integrations'), icon: PlugZap },
            ],
          },
        ]
      : []),
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const SidebarBody = ({ mobile = false }) => (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className="flex h-16 items-center justify-between px-4 border-b border-white/10">
        <Link to="/" className="min-w-0" onClick={() => mobile && setMobileOpen(false)}>
          <BrandLogo dark compact={collapsed && !mobile} />
        </Link>
        {mobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-300 hover:bg-white/10 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {mobile && (
        <div className="px-4 py-3 border-b border-white/10">
          <LanguageSwitcher dark />
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4" aria-label="Dashboard navigation">
        {navGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || mobile) && (
              <div className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/complaints' || item.to === '/admin'}
                    onClick={() => mobile && setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-water-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`
                    }
                    title={collapsed && !mobile ? item.label : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!collapsed || mobile) && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10">
        {user ? (
          <div className="space-y-2">
            {(!collapsed || mobile) && (
              <div className="px-2.5 py-2 rounded-lg bg-white/5">
                <div className="text-xs font-semibold text-white truncate">{user.name}</div>
                <div className="text-[11px] text-aqua uppercase tracking-wide mt-0.5">{user.role}</div>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-control text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {(!collapsed || mobile) && <span>{t('nav.signOut')}</span>}
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            state={{ from: location.pathname }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-control bg-water-600 hover:bg-water-700 text-xs font-semibold text-white"
          >
            <LogIn className="h-4 w-4" />
            {(!collapsed || mobile) && <span>{t('nav.signIn')}</span>}
          </Link>
        )}
      </div>
    </div>
  );

  // Mobile bottom quick navigation for effortless citizen usability
  const mobileBottomItems = [
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    user?.role === 'citizen'
      ? { to: '/complaints/new', label: t('nav.reportIssue'), icon: PlusCircle }
      : { to: '/sources', label: t('nav.reservoirs'), icon: Droplets },
    { to: '/weather', label: t('nav.weather'), icon: CloudRain },
    user
      ? { to: '/complaints', label: user.role === 'citizen' ? t('nav.myComplaints') : t('nav.complaintQueue'), icon: MessageSquareWarning }
      : { to: '/alerts', label: t('nav.alerts'), icon: BellRing },
  ];

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 border-r border-navy-900 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarBody />
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-navy/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10 shadow-elevated">
            <SidebarBody mobile />
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col pb-16 lg:pb-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-line px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-line text-ink hover:bg-slate-50 shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {breadcrumbs.length > 0 && (
                <div className="text-[11px] text-ink-muted flex items-center gap-1.5 truncate">
                  {breadcrumbs.map((b, idx) => (
                    <React.Fragment key={idx}>
                      {b.to ? (
                        <Link to={b.to} className="hover:text-water-600">
                          {b.label}
                        </Link>
                      ) : (
                        <span>{b.label}</span>
                      )}
                      {idx < breadcrumbs.length - 1 && <span>/</span>}
                    </React.Fragment>
                  ))}
                </div>
              )}
              <h1 className="text-base sm:text-xl font-bold text-ink truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:block">
              <LanguageSwitcher compact />
            </div>
            {actions}
            <NotificationBell />
            <Link
              to="/alerts"
              className="hidden sm:inline-flex p-2 rounded-control border border-line text-ink-muted hover:text-ink hover:bg-slate-50 transition-colors"
              title={t('nav.alerts')}
              aria-label={t('nav.alerts')}
            >
              <BellRing className="h-4 w-4" />
            </Link>
            {user ? (
              <Link
                to="/notifications"
                className="hidden sm:flex items-center gap-2 pl-2 border-l border-line hover:opacity-80"
                title={t('nav.notifications')}
              >
                <UserCircle2 className="h-5 w-5 text-water-600" />
                <div className="text-xs leading-tight">
                  <div className="font-semibold text-ink max-w-[130px] truncate">{user.name}</div>
                  <div className="text-[10px] uppercase tracking-wider text-ink-muted">{user.role}</div>
                </div>
              </Link>
            ) : (
              <Link to="/login">
                <Button size="sm" variant="water">
                  {t('nav.signIn')}
                </Button>
              </Link>
            )}
          </div>
        </header>

        {subtitle && (
          <div className="bg-white border-b border-line px-4 sm:px-6 py-2.5 text-xs sm:text-sm text-ink-muted">
            {subtitle}
          </div>
        )}

        <main className="flex-1 min-w-0 overflow-x-hidden p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line grid grid-cols-4 h-16 px-1"
        aria-label="Mobile quick navigation"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium ${
                  isActive ? 'text-water-600 font-semibold' : 'text-ink-muted'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
