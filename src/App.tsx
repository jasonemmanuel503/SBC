import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/app/ThemeProvider';
import { useAppStore } from '@/store/useAppStore';
import { PWAUpdatePrompt } from '@/components/ui/PWAUpdatePrompt';
import { attachAndroidBackButton, syncNativeStatusBar } from '@/lib/nativeBridge';
import { recordRouteView } from '@/lib/monitoring';
import { getHomePathForRole, PALETTE_PRESETS } from '@/lib/roleConfig';
import { detectDeviceLanguage, getSavedLanguageOverride } from '@/i18n';

// Eager entry routes for instant first paint on low-end Android devices
import { LandingPage } from '@/features/auth/LandingPage';
import { LoginPage } from '@/features/auth/LoginPage';

// Code-split routes by role and workflow
const SectionPickerPage = lazy(() =>
  import('@/features/auth/SectionPickerPage').then((m) => ({ default: m.SectionPickerPage }))
);
const ActivationPage = lazy(() =>
  import('@/features/auth/ActivationPage').then((m) => ({ default: m.ActivationPage }))
);
const PrimaryNurseryPage = lazy(() =>
  import('@/features/sections/PrimaryNurseryPage').then((m) => ({ default: m.PrimaryNurseryPage }))
);
const VerifyReportPage = lazy(() =>
  import('@/features/reports/VerifyReportPage').then((m) => ({ default: m.VerifyReportPage }))
);

// Teacher portal chunk group
const TeacherHomePage = lazy(() =>
  import('@/features/teacher/TeacherHomePage').then((m) => ({ default: m.TeacherHomePage }))
);
const TeacherMarksPage = lazy(() =>
  import('@/features/teacher/TeacherMarksPage').then((m) => ({ default: m.TeacherMarksPage }))
);
const TeacherAttendancePage = lazy(() =>
  import('@/features/teacher/TeacherAttendancePage').then((m) => ({ default: m.TeacherAttendancePage }))
);
const TeacherLessonsPage = lazy(() =>
  import('@/features/teacher/TeacherLessonsPage').then((m) => ({ default: m.TeacherLessonsPage }))
);
const TeacherStatsPage = lazy(() =>
  import('@/features/teacher/TeacherStatsPage').then((m) => ({ default: m.TeacherStatsPage }))
);
const TeacherPayPage = lazy(() =>
  import('@/features/teacher/TeacherPayPage').then((m) => ({ default: m.TeacherPayPage }))
);

// Administration, Discipline, Finance & Reports chunk groups
const AdminOverviewPage = lazy(() =>
  import('@/features/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage }))
);
const StaffPage = lazy(() =>
  import('@/features/admin/StaffPage').then((m) => ({ default: m.StaffPage }))
);
const StudentsPage = lazy(() =>
  import('@/features/admin/StudentsPage').then((m) => ({ default: m.StudentsPage }))
);
const PayRatesPage = lazy(() =>
  import('@/features/admin/PayRatesPage').then((m) => ({ default: m.PayRatesPage }))
);
const TeacherPeriodsPage = lazy(() =>
  import('@/features/admin/TeacherPeriodsPage').then((m) => ({ default: m.TeacherPeriodsPage }))
);
const MarkSheetsPage = lazy(() =>
  import('@/features/admin/MarkSheetsPage').then((m) => ({ default: m.MarkSheetsPage }))
);
const RolesAccessPage = lazy(() =>
  import('@/features/admin/RolesAccessPage').then((m) => ({ default: m.RolesAccessPage }))
);
const SchoolSettingsPage = lazy(() =>
  import('@/features/admin/SchoolSettingsPage').then((m) => ({ default: m.SchoolSettingsPage }))
);
const AbsencesPage = lazy(() =>
  import('@/features/discipline/AbsencesPage').then((m) => ({ default: m.AbsencesPage }))
);
const DisciplinePage = lazy(() =>
  import('@/features/discipline/DisciplinePage').then((m) => ({ default: m.DisciplinePage }))
);
const ReportCardsPage = lazy(() =>
  import('@/features/reports/ReportCardsPage').then((m) => ({ default: m.ReportCardsPage }))
);
const ReportCardDesignPage = lazy(() =>
  import('@/features/reports/ReportCardDesignPage').then((m) => ({ default: m.ReportCardDesignPage }))
);
const ReportsHubPage = lazy(() =>
  import('@/features/reports/ReportsHubPage').then((m) => ({ default: m.ReportsHubPage }))
);
const FeesLedgerPage = lazy(() =>
  import('@/features/finance/FeesLedgerPage').then((m) => ({ default: m.FeesLedgerPage }))
);
const PayrollPage = lazy(() =>
  import('@/features/finance/PayrollPage').then((m) => ({ default: m.PayrollPage }))
);
const SponsorRevenuePage = lazy(() =>
  import('@/features/finance/SponsorRevenuePage').then((m) => ({ default: m.SponsorRevenuePage }))
);
const ParentPortalPage = lazy(() =>
  import('@/features/parent/ParentPortalPage').then((m) => ({ default: m.ParentPortalPage }))
);
const PlatformSchoolsPage = lazy(() =>
  import('@/features/platform/PlatformSchoolsPage').then((m) => ({ default: m.PlatformSchoolsPage }))
);
const AnnouncementsPage = lazy(() =>
  import('@/features/announcements/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

function RequireAuth({ children }: { children: ReactNode }) {
  const session = useAppStore((s) => s.session);
  if (!session) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3 text-[var(--mut)] text-xs font-semibold">
        <div className="w-7 h-7 rounded-full border-2 border-[var(--line)] border-t-[var(--p)] animate-spin" />
        <span>Loading workspace…</span>
      </div>
    </div>
  );
}

function AppLifecycleBridge() {
  const location = useLocation();
  const navigate = useNavigate();
  const palette = useAppStore((s) => s.palette);
  const pushRoute = useAppStore((s) => s.pushRoute);
  const popPreviousRoute = useAppStore((s) => s.popPreviousRoute);
  const syncSystemLanguage = useAppStore((s) => s.syncSystemLanguage);

  useEffect(() => {
    const handleLanguageChange = () => {
      if (!getSavedLanguageOverride()) {
        syncSystemLanguage(detectDeviceLanguage());
      }
    };
    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, [syncSystemLanguage]);

  useEffect(() => {
    recordRouteView(location.pathname);
    pushRoute(`${location.pathname}${location.search}`);
  }, [location.pathname, location.search, pushRoute]);

  useEffect(() => {
    const preset = PALETTE_PRESETS[palette] ?? PALETTE_PRESETS.emerald;
    void syncNativeStatusBar(preset.p);
  }, [palette]);

  useEffect(() => {
    return attachAndroidBackButton(() => {
      const activeSession = useAppStore.getState().session;
      const home = activeSession ? getHomePathForRole(activeSession.activeRole) : '/';
      if (location.pathname !== '/' && location.pathname !== home) {
        const target = popPreviousRoute(home);
        navigate(target, { replace: true });
        return true;
      }
      return false;
    });
  }, [location.pathname, navigate, popPreviousRoute]);

  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AppLifecycleBridge />
          <PWAUpdatePrompt />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public auth & entry flows */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/sections" element={<SectionPickerPage />} />
              <Route path="/sections/primary" element={<PrimaryNurseryPage section="primary" />} />
              <Route path="/sections/nursery" element={<PrimaryNurseryPage section="nursery" />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/activate" element={<ActivationPage />} />
              <Route path="/verify" element={<VerifyReportPage />} />
              <Route path="/verify/:reportNo" element={<VerifyReportPage />} />

              {/* Teacher Portal */}
              <Route path="/app/teacher" element={<RequireAuth><TeacherHomePage /></RequireAuth>} />
              <Route path="/app/teacher/marks" element={<RequireAuth><TeacherMarksPage /></RequireAuth>} />
              <Route path="/app/teacher/attendance" element={<RequireAuth><TeacherAttendancePage /></RequireAuth>} />
              <Route path="/app/teacher/lessons" element={<RequireAuth><TeacherLessonsPage /></RequireAuth>} />
              <Route path="/app/teacher/ai-prep" element={<RequireAuth><TeacherLessonsPage initialTab="ai" /></RequireAuth>} />
              <Route path="/app/teacher/statistics" element={<RequireAuth><TeacherStatsPage /></RequireAuth>} />
              <Route path="/app/teacher/pay" element={<RequireAuth><TeacherPayPage /></RequireAuth>} />

              {/* Administration, Discipline, Finance & Reports */}
              <Route path="/app/overview" element={<RequireAuth><AdminOverviewPage /></RequireAuth>} />
              <Route path="/app/staff" element={<RequireAuth><StaffPage /></RequireAuth>} />
              <Route path="/app/students" element={<RequireAuth><StudentsPage /></RequireAuth>} />
              <Route path="/app/pay-rates" element={<RequireAuth><PayRatesPage /></RequireAuth>} />
              <Route path="/app/teacher-periods" element={<RequireAuth><TeacherPeriodsPage /></RequireAuth>} />
              <Route path="/app/mark-sheets" element={<RequireAuth><MarkSheetsPage /></RequireAuth>} />
              <Route path="/app/report-cards" element={<RequireAuth><ReportCardsPage /></RequireAuth>} />
              <Route path="/app/report-card-design" element={<RequireAuth><ReportCardDesignPage /></RequireAuth>} />
              <Route path="/app/fees" element={<RequireAuth><FeesLedgerPage /></RequireAuth>} />
              <Route path="/app/payroll" element={<RequireAuth><PayrollPage /></RequireAuth>} />
              <Route path="/app/roles" element={<RequireAuth><RolesAccessPage /></RequireAuth>} />
              <Route path="/app/reports" element={<RequireAuth><ReportsHubPage /></RequireAuth>} />
              <Route path="/app/settings" element={<RequireAuth><SchoolSettingsPage /></RequireAuth>} />
              <Route path="/app/absences" element={<RequireAuth><AbsencesPage /></RequireAuth>} />
              <Route path="/app/discipline" element={<RequireAuth><DisciplinePage /></RequireAuth>} />
              <Route path="/app/revenue" element={<RequireAuth><SponsorRevenuePage /></RequireAuth>} />

              {/* Parent Portal */}
              <Route path="/app/parent/fees" element={<RequireAuth><ParentPortalPage /></RequireAuth>} />
              <Route path="/app/parent/children" element={<RequireAuth><ParentPortalPage /></RequireAuth>} />
              <Route path="/app/parent/history" element={<RequireAuth><ParentPortalPage /></RequireAuth>} />

              {/* Shared Announcements Broadcasts */}
              <Route path="/app/announcements" element={<RequireAuth><AnnouncementsPage /></RequireAuth>} />

              {/* Platform Owner */}
              <Route path="/platform" element={<RequireAuth><PlatformSchoolsPage /></RequireAuth>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
