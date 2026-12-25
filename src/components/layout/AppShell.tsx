import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LuArrowLeft,
  LuBadgeCheck,
  LuChartColumn,
  LuBell,
  LuBookOpen,
  LuBuilding2,
  LuCalendarClock,
  LuSquareCheck,
  LuClipboardList,
  LuCoins,
  LuFileSpreadsheet,
  LuFileText,
  LuGraduationCap,
  LuHistory,
  LuHouse,
  LuLogOut,
  LuMegaphone,
  LuMenu,
  LuPalette,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuPrinter,
  LuSettings,
  LuShieldCheck,
  LuSparkles,
  LuTrendingUp,
  LuUsers,
  LuUserX,
  LuWallet,
  LuX,
} from 'react-icons/lu';
import type { NavItemConfig } from '@/lib/roleConfig';
import { getHomePathForRole, PALETTE_PRESETS, ROLE_MENUS } from '@/lib/roleConfig';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/cn';
import { AccountOverlay, WelcomeCard } from '@/components/ui/AccountOverlays';
import { PWAInstallButton } from '@/components/ui/PWAInstallButton';
import { OfflineIndicator } from '@/components/ui/OfflineIndicator';
import {
  listRecentSchoolEvents,
  subscribeSchoolEvents,
  type SchoolRealtimeEvent,
} from '@/lib/realtimeBus';

function NavIcon({ name, size = 18 }: { name: NavItemConfig['icon']; size?: number }) {
  switch (name) {
    case 'home': return <LuHouse size={size} />;
    case 'marks': return <LuBookOpen size={size} />;
    case 'attendance': return <LuSquareCheck size={size} />;
    case 'lessons': return <LuCalendarClock size={size} />;
    case 'stats': return <LuChartColumn size={size} />;
    case 'wallet': return <LuWallet size={size} />;
    case 'users': return <LuUsers size={size} />;
    case 'students': return <LuGraduationCap size={size} />;
    case 'rates': return <LuCoins size={size} />;
    case 'periods': return <LuCalendarClock size={size} />;
    case 'sheets': return <LuFileSpreadsheet size={size} />;
    case 'reportCards': return <LuFileText size={size} />;
    case 'design': return <LuPalette size={size} />;
    case 'payroll': return <LuBadgeCheck size={size} />;
    case 'roles': return <LuShieldCheck size={size} />;
    case 'reports': return <LuPrinter size={size} />;
    case 'settings': return <LuSettings size={size} />;
    case 'absences': return <LuUserX size={size} />;
    case 'discipline': return <LuClipboardList size={size} />;
    case 'children': return <LuGraduationCap size={size} />;
    case 'history': return <LuHistory size={size} />;
    case 'revenue': return <LuTrendingUp size={size} />;
    case 'schools': return <LuBuilding2 size={size} />;
    case 'announcements': return <LuMegaphone size={size} />;
    case 'aiPrep': return <LuSparkles size={size} />;
  }
}

export function AppShell({
  title,
  onBack,
  backLabel,
  children,
}: {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    session,
    school,
    palette,
    setPalette,
    language,
    setLanguage,
    sidebarCollapsed,
    toggleSidebar,
    mobileDrawerOpen,
    setMobileDrawerOpen,
    setAccountOverlayOpen,
    logout,
    switchRole,
    toastMessage,
    clearToast,
    showToast,
    popPreviousRoute,
  } = useAppStore();

  const [liveEvents, setLiveEvents] = useState<SchoolRealtimeEvent[]>([]);

  useEffect(() => {
    if (!session) return;
    const roleFilter: SchoolRealtimeEvent['targetRole'][] =
      session.activeRole === 'vp'
        ? ['vp', 'admin']
        : session.activeRole === 'dm'
        ? ['dm', 'admin']
        : session.activeRole === 'adm' || session.activeRole === 'secretary'
        ? ['admin']
        : session.activeRole === 'principal'
        ? ['principal', 'admin']
        : session.activeRole === 'teacher'
        ? ['teacher']
        : session.activeRole === 'parent'
        ? ['parent']
        : [];
    if (roleFilter.length === 0) {
      setLiveEvents([]);
      return;
    }
    setLiveEvents(listRecentSchoolEvents(roleFilter));
    return subscribeSchoolEvents(session.schoolId, (evt) => {
      if (roleFilter.includes(evt.targetRole)) {
        setLiveEvents((prev) => [evt, ...prev].slice(0, 20));
        showToast(evt.message);
      }
    });
  }, [session, showToast]);

  if (!session) return null;

  const menu = ROLE_MENUS[session.activeRole] ?? [];
  const bottomItems = menu.filter((m) => m.bottomTab).slice(0, 4);

  const isActive = (path: string) => {
    if (path === '/app/teacher' || path === '/app/overview' || path === '/platform') {
      return location.pathname === path;
    }
    return location.pathname.startsWith(path);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const homePath = getHomePathForRole(session.activeRole);
  const showBack = Boolean(onBack) || location.pathname !== homePath;

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    const target = popPreviousRoute(homePath);
    if (target === `${location.pathname}${location.search}` && location.pathname !== homePath) {
      navigate(homePath, { replace: true });
      return;
    }
    navigate(target, { replace: true });
  };

  const handleRoleChange = (role: typeof session.activeRole) => {
    switchRole(role);
    navigate(getHomePathForRole(role));
  };

  const renderBrand = (collapsed = false) => (
    <div className="flex items-center gap-2.5 px-3 py-4 shrink-0">
      <div className="w-9 h-9 rounded-[11px] bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0">
        <LuHouse size={18} />
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="text-sm font-extrabold text-white leading-tight truncate">
            {session.activeRole === 'platform' ? 'Platform' : school.shortName}
          </div>
          <div className="text-[11px] text-white/75 truncate leading-tight">
            {session.activeRole === 'platform' ? 'Multi-School Admin' : school.subtitle}
          </div>
        </div>
      )}
    </div>
  );

  const renderNavLinks = (collapsed = false, closeMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-2.5 flex flex-col gap-1 py-1">
      {menu.map((item) => {
        const active = isActive(item.path);
        return (
          <button
            key={item.path}
            type="button"
            title={collapsed ? t(item.labelKey) : undefined}
            onClick={() => {
              navigate(item.path);
              if (closeMobile) setMobileDrawerOpen(false);
            }}
            className={cn(
              'h-11 rounded-[12px] flex items-center gap-3 px-3 text-sm font-semibold transition-colors cursor-pointer shrink-0',
              collapsed && 'justify-center px-0',
              active
                ? 'bg-white text-[var(--p)] shadow-xs'
                : 'text-white/85 hover:bg-white/10 hover:text-white'
            )}
          >
            <NavIcon name={item.icon} />
            {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
          </button>
        );
      })}
    </nav>
  );

  const renderSidebarFooter = (collapsed = false) => (
    <div className="p-2.5 border-t border-white/15 flex flex-col gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => setAccountOverlayOpen(true)}
        className={cn(
          'rounded-[12px] bg-white/10 hover:bg-white/15 p-2 flex items-center gap-2.5 text-left cursor-pointer transition-colors',
          collapsed && 'justify-center p-2'
        )}
      >
        <div className="w-8 h-8 rounded-full bg-white text-[var(--p)] text-xs font-extrabold flex items-center justify-center shrink-0">
          {session.initials}
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">{session.fullName}</div>
            <div className="text-[10px] text-white/75 truncate">{session.phone}</div>
          </div>
        )}
      </button>
      <button
        type="button"
        onClick={handleLogout}
        className={cn(
          'h-9 rounded-[10px] flex items-center gap-2.5 px-3 text-xs font-semibold text-white/80 hover:text-white hover:bg-white/10 cursor-pointer',
          collapsed && 'justify-center px-0'
        )}
      >
        <LuLogOut size={15} />
        {!collapsed && <span>{t('common.logout')}</span>}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--ink)]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col bg-[var(--p2)] sticky top-0 h-screen transition-[width] duration-200 shrink-0 no-print',
          sidebarCollapsed ? 'w-[68px]' : 'w-[236px]'
        )}
      >
        {renderBrand(sidebarCollapsed)}
        {renderNavLinks(sidebarCollapsed)}
        {renderSidebarFooter(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex bg-[#0b1f1a]/45 backdrop-blur-[3px] no-print"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-[260px] max-w-[82vw] bg-[var(--p2)] h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pr-2">
              {renderBrand(false)}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
                aria-label="Close menu"
              >
                <LuX size={18} />
              </button>
            </div>
            {renderNavLinks(false, true)}
            {renderSidebarFooter(false)}
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="h-[60px] bg-white border-b border-[var(--line)] px-3 sm:px-5 flex items-center justify-between gap-3 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={toggleSidebar}
              className="hidden md:flex w-9 h-9 rounded-[10px] border border-[var(--line)] items-center justify-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer shrink-0"
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? <LuPanelLeftOpen size={17} /> : <LuPanelLeftClose size={17} />}
            </button>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="flex md:hidden w-9 h-9 rounded-[10px] border border-[var(--line)] items-center justify-center text-[var(--ink)] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <LuMenu size={18} />
            </button>
            {showBack && (
              <button
                type="button"
                onClick={handleBack}
                className="h-9 px-2.5 sm:px-3 rounded-[10px] border border-[var(--line)] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer shrink-0"
                aria-label={backLabel || t('common.back')}
                title={backLabel || t('common.back')}
              >
                <LuArrowLeft size={15} />
                <span className="hidden sm:inline">{backLabel || t('common.back')}</span>
              </button>
            )}
            <h1 className="text-[15px] sm:text-base font-extrabold text-[var(--ink)] truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Palette dots (demo-visible on desktop matching screenshot) */}
            <div className="hidden sm:flex items-center gap-1.5 pr-1">
              {(Object.keys(PALETTE_PRESETS) as Array<keyof typeof PALETTE_PRESETS>).map((key) => (
                <button
                  key={key}
                  type="button"
                  title={PALETTE_PRESETS[key].label}
                  onClick={() => setPalette(key)}
                  className={cn(
                    'w-4 h-4 rounded-full cursor-pointer transition-transform',
                    palette === key && 'ring-2 ring-offset-1 ring-[var(--p)] scale-110'
                  )}
                  style={{ backgroundColor: PALETTE_PRESETS[key].p }}
                />
              ))}
            </div>

            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'fr' : 'en')}
              className="h-8 px-2.5 rounded-[9px] border border-[var(--line)] text-[11px] font-bold text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
              title={t('common.language')}
            >
              {language.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={() => {
                if (liveEvents.length > 0) {
                  showToast(`${liveEvents.length} alert(s): ${liveEvents[0].message}`);
                } else {
                  showToast('No new notifications right now.');
                }
              }}
              className="relative w-9 h-9 rounded-[10px] border border-[var(--line)] flex items-center justify-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer"
              aria-label="Notifications"
            >
              <LuBell size={16} />
              {liveEvents.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--rose)] text-white text-[9px] font-extrabold flex items-center justify-center">
                  {liveEvents.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAccountOverlayOpen(true)}
              className="flex items-center gap-2.5 pl-1 pr-1 py-1 rounded-[12px] hover:bg-[var(--bg)] cursor-pointer"
            >
              <div className="hidden sm:block text-right leading-tight">
                <div className="text-xs font-bold text-[var(--ink)]">{session.fullName}</div>
                <div className="text-[10px] text-[var(--mut)]">{session.phone}</div>
              </div>
              <div className="w-9 h-9 rounded-full bg-[var(--tint)] text-[var(--p)] font-extrabold text-xs flex items-center justify-center shrink-0">
                {session.initials}
              </div>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-2.5 sm:px-3 rounded-[10px] border border-[var(--line)] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--mut)] hover:text-[#b91c1c] hover:border-[#fecaca] hover:bg-[#fef2f2] transition-colors cursor-pointer shrink-0"
              aria-label={t('common.logout')}
              title={t('common.logout')}
            >
              <LuLogOut size={15} />
              <span className="hidden lg:inline">{t('common.logout')}</span>
            </button>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (<= 760px / md) */}
      {bottomItems.length > 0 && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[64px] bg-white border-t border-[var(--line)] flex items-stretch justify-around px-1 no-print">
          {bottomItems.map((item) => {
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={cn(
                  'flex-1 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold cursor-pointer',
                  active ? 'text-[var(--p)]' : 'text-[var(--mut)]'
                )}
              >
                <NavIcon name={item.icon} size={19} />
                <span className="truncate max-w-[76px]">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Global Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[70] no-print">
          <button
            type="button"
            onClick={clearToast}
            className="px-4 py-2.5 rounded-full bg-[#0b1f1a] text-white text-xs font-semibold shadow-xl cursor-pointer whitespace-nowrap"
          >
            {toastMessage}
          </button>
        </div>
      )}

      <OfflineIndicator />
      <WelcomeCard />
      <AccountOverlay onLogout={handleLogout} onRoleChange={handleRoleChange} />
    </div>
  );
}
