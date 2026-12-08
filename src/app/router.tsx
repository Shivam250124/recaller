import * as React from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundPage } from '@/components/data-display/NotFoundPage';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { LandingPage } from '@/features/auth/LandingPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { SignupPage } from '@/features/auth/SignupPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { AuthCallbackPage } from '@/features/auth/AuthCallbackPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { TodayPage } from '@/features/daily/TodayPage';
import { RoadmapListPage } from '@/features/roadmaps/RoadmapListPage';
import { RoadmapDetailPage } from '@/features/roadmaps/RoadmapDetailPage';
import { RoadmapEditPage } from '@/features/roadmaps/RoadmapEditPage';
import { QuestionDetailPage } from '@/features/questions/QuestionDetailPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

const LazyNewRoadmapPage = React.lazy(() =>
  import('@/features/roadmaps/NewRoadmapPage').then((m) => ({ default: m.NewRoadmapPage })),
);

const LazyAnalyticsPage = React.lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);

function withSuspense(node: React.ReactNode) {
  return <React.Suspense fallback={<PageSkeleton />}>{node}</React.Suspense>;
}

export const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/signup', element: <SignupPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/auth/callback', element: <AuthCallbackPage /> },
  {
    path: '/app',
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'today', element: <TodayPage /> },
          { path: 'roadmaps', element: <RoadmapListPage /> },
          { path: 'roadmaps/new', element: withSuspense(<LazyNewRoadmapPage />) },
          { path: 'roadmaps/:id', element: <RoadmapDetailPage /> },
          { path: 'roadmaps/:id/edit', element: <RoadmapEditPage /> },
          { path: 'questions/:id', element: <QuestionDetailPage /> },
          { path: 'analytics', element: withSuspense(<LazyAnalyticsPage />) },
          { path: 'settings', element: <SettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
