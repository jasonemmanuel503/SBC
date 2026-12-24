import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/app/ThemeProvider';
import { useAppStore } from '@/store/useAppStore';
import { LandingPage } from '@/features/auth/LandingPage';
import { SectionPickerPage } from '@/features/auth/SectionPickerPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { ActivationPage } from '@/features/auth/ActivationPage';
import { TeacherHomePage } from '@/features/teacher/TeacherHomePage';
import { TeacherMarksPage } from '@/features/teacher/TeacherMarksPage';
import { TeacherAttendancePage } from '@/features/teacher/TeacherAttendancePage';
import { TeacherLessonsPage } from '@/features/teacher/TeacherLessonsPage';
import { TeacherStatsPage } from '@/features/teacher/TeacherStatsPage';
import { TeacherPayPage } from '@/features/teacher/TeacherPayPage';
import { AdminOverviewPage } from '@/features/admin/AdminOverviewPage';
import { StaffPage } from '@/features/admin/StaffPage';
import { StudentsPage } from '@/features/admin/StudentsPage';
import { PayRatesPage } from '@/features/admin/PayRatesPage';
import { TeacherPeriodsPage } from '@/features/admin/TeacherPeriodsPage';
import { MarkSheetsPage } from '@/features/admin/MarkSheetsPage';
import { RolesAccessPage } from '@/features/admin/RolesAccessPage';
import { SchoolSettingsPage } from '@/features/admin/SchoolSettingsPage';
import { AbsencesPage } from '@/features/discipline/AbsencesPage';
import { DisciplinePage } from '@/features/discipline/DisciplinePage';
import { ReportCardsPage } from '@/features/reports/ReportCardsPage';
import { ReportCardDesignPage } from '@/features/reports/ReportCardDesignPage';
import { ReportsHubPage } from '@/features/reports/ReportsHubPage';
import { VerifyReportPage } from '@/features/reports/VerifyReportPage';
import { FeesLedgerPage } from '@/features/finance/FeesLedgerPage';
import { PayrollPage } from '@/features/finance/PayrollPage';
import { SponsorRevenuePage } from '@/features/finance/SponsorRevenuePage';
import { ParentPortalPage } from '@/features/parent/ParentPortalPage';
import { PlatformSchoolsPage } from '@/features/platform/PlatformSchoolsPage';
import { PrimaryNurseryPage } from '@/features/sections/PrimaryNurseryPage';

const queryClient = new QueryClient();

function RequireAuth({ children }: { children: ReactNode }) {
  const session = useAppStore((s) => s.session);
  if (!session) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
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

            {/* Platform Owner */}
            <Route path="/platform" element={<RequireAuth><PlatformSchoolsPage /></RequireAuth>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
