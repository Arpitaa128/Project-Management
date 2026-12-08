import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppNotification, User } from './types';
import { Clock, LogOut, Shield } from 'lucide-react';
import { LoginPage } from './components/LoginPage';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { MyProjectsView } from './components/MyProjectsView';
import { CreateProjectView } from './components/CreateProjectView';
import { ProjectDetailView } from './components/ProjectDetailView';
import { TaskBoardView } from './components/TaskBoardView';
import { TimesheetView } from './components/TimesheetView';
import { ReportsView } from './components/ReportsView';
import { DashboardView } from './components/DashboardView';
import { ProfileView } from './components/ProfileView';
import { AttendanceView } from './components/AttendanceView';
import { LeaveView } from './components/LeaveView';
import { HRMSExtrasView } from './components/HRMSExtrasView';
import { NotificationsView } from './components/NotificationsView';

type ViewType =
  | 'dashboard'
  | 'profile'
  | 'notifications'
  | 'attendance'
  | 'leave'
  | 'my_projects'
  | 'create_project'
  | 'project_detail'
  | 'task_board'
  | 'timesheet'
  | 'reports'
  | 'settings';

function getDashboardPathForRole(role: User['role']): string {
  if (role === 'ADMIN') return '/admin/dashboard';
  if (role === 'PROJECT_MANAGER') return '/pm/dashboard';
  return '/employee/dashboard';
}

function getPathForView(view: ViewType, role: User['role']): string {
  switch (view) {
    case 'dashboard':
      return getDashboardPathForRole(role);
    case 'profile':
      return '/profile';
    case 'notifications':
      return '/notifications';
    case 'attendance':
      return '/attendance';
    case 'leave':
      return '/leave';
    case 'my_projects':
      return '/projects';
    case 'create_project':
      return '/projects/create';
    case 'project_detail':
      return '/projects/detail';
    case 'task_board':
      return '/tasks';
    case 'timesheet':
      return '/timesheets';
    case 'reports':
      return '/reports';
    case 'settings':
      return '/settings';
    default:
      return getDashboardPathForRole(role);
  }
}

function resolveViewFromPath(pathname: string, role: User['role']): { view: ViewType; redirectPath?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const roleDashboardPath = getDashboardPathForRole(role);

  if (clean === '/' || clean === '/login' || clean === '/dashboard') {
    return { view: 'dashboard', redirectPath: roleDashboardPath };
  }

  if (clean === '/admin/dashboard') {
    return role === 'ADMIN'
      ? { view: 'dashboard' }
      : { view: 'dashboard', redirectPath: roleDashboardPath };
  }
  if (clean === '/pm/dashboard') {
    return role === 'PROJECT_MANAGER'
      ? { view: 'dashboard' }
      : { view: 'dashboard', redirectPath: roleDashboardPath };
  }
  if (clean === '/employee/dashboard') {
    return role === 'EMPLOYEE'
      ? { view: 'dashboard' }
      : { view: 'dashboard', redirectPath: roleDashboardPath };
  }

  if (clean === '/profile') return { view: 'profile' };
  if (clean === '/notifications') return { view: 'notifications' };
  if (clean === '/attendance') return { view: 'attendance' };
  if (clean === '/leave') return { view: 'leave' };
  if (clean === '/projects' || clean === '/my-projects') return { view: 'my_projects' };
  if (clean === '/projects/create' || clean === '/create-project') {
    return role === 'ADMIN'
      ? { view: 'create_project' }
      : { view: 'my_projects', redirectPath: '/projects' };
  }
  if (clean === '/projects/detail') return { view: 'project_detail' };
  if (clean === '/tasks' || clean === '/task-board') return { view: 'task_board' };
  if (clean === '/timesheets' || clean === '/timesheet') return { view: 'timesheet' };
  if (clean === '/reports') return { view: 'reports' };
  if (clean === '/settings') return { view: 'settings' };

  return { view: 'dashboard', redirectPath: roleDashboardPath };
}

interface MainLayoutProps {
  currentUser: User;
}

const MainLayout: React.FC<MainLayoutProps> = ({ currentUser }) => {
  const {
    projects,
    selectedProjectId,
    setSelectedProjectId,
    markNotificationAsRead,
    showSessionWarning,
    sessionCountdownSeconds,
    isRenewingSession,
    continueSession,
    logout
  } = useApp();
  const [currentView, setCurrentView] = useState<ViewType>(() => {
    const resolved = resolveViewFromPath(window.location.pathname, currentUser.role);
    return resolved.view;
  });
  const [detailSubTab, setDetailSubTab] = useState<string>('Overview');
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Sync URL on mount / role validation and listen to browser back/forward
  React.useEffect(() => {
    const syncFromLocation = () => {
      const resolved = resolveViewFromPath(window.location.pathname, currentUser.role);
      setCurrentView(resolved.view);
      if (resolved.redirectPath && window.location.pathname !== resolved.redirectPath) {
        window.history.replaceState(null, '', resolved.redirectPath);
      }
    };

    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, [currentUser.id, currentUser.role]);

  const handleSelectProject = (
    projectId: string,
    initialTab: string = 'Overview',
    initialTaskId: string | null = null
  ) => {
    if (currentUser.role === 'EMPLOYEE') {
      const targetProj = projects.find(p => p.id === projectId);
      if (targetProj && !targetProj.teamMembers.some(m => m.employeeId === currentUser.id)) {
        return;
      }
    }
    setSelectedProjectId(projectId);
    setDetailSubTab(initialTab);
    setDetailTaskId(initialTaskId);
    setCurrentView('project_detail');
    window.history.pushState(null, '', '/projects/detail');
  };

  const handleNavigate = (view: string) => {
    if (
      view === 'admin_users' ||
      view === 'admin_clients' ||
      view === 'performance' ||
      view === 'learning' ||
      view === 'expenses' ||
      view === 'support'
    ) {
      return;
    }
    let targetView = view as ViewType;
    if (view === 'create_project' && currentUser.role !== 'ADMIN') {
      targetView = 'my_projects';
    }
    setDetailTaskId(null);
    setCurrentView(targetView);
    const nextPath = getPathForView(targetView, currentUser.role);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
  };

  const handleOpenNotification = (notification: AppNotification) => {
    if (!notification.isRead) {
      markNotificationAsRead(notification.id);
    }
    if (
      notification.targetView === 'timesheet' ||
      notification.eventType === 'TIMESHEET_APPROVAL_REQUIRED' ||
      notification.actionUrl?.startsWith('/timesheets')
    ) {
      handleNavigate('timesheet');
      return;
    }
    if (
      notification.targetView === 'leave' ||
      notification.eventType === 'LEAVE_REQUEST_SUBMITTED' ||
      notification.actionUrl?.startsWith('/leave')
    ) {
      handleNavigate('leave');
      return;
    }
    if (notification.projectId) {
      if (notification.taskId) {
        handleSelectProject(notification.projectId, 'Tasks', notification.taskId);
        return;
      }
      if (notification.milestoneId || notification.targetTab === 'Milestones') {
        handleSelectProject(notification.projectId, 'Milestones');
        return;
      }
      handleSelectProject(notification.projectId, notification.targetTab || 'Overview');
      return;
    }
    handleNavigate('notifications');
  };

  return (
    <div className="flex h-screen bg-[#f8fafc] text-slate-900 overflow-hidden font-sans">
      {/* Sidebar Navigation */}
      {sidebarOpen && (
        <Sidebar currentView={currentView} onNavigate={handleNavigate} />
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <Topbar
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          onNavigate={handleNavigate}
          onSelectProject={handleSelectProject}
          onOpenNotification={handleOpenNotification}
        />

        <main className="flex-1 overflow-y-auto">
          {currentView === 'dashboard' && (
            <DashboardView
              onNavigate={handleNavigate}
              onSelectProject={handleSelectProject}
            />
          )}

          {currentView === 'profile' && <ProfileView />}

          {currentView === 'notifications' && (
            <NotificationsView onOpenNotification={handleOpenNotification} />
          )}

          {currentView === 'attendance' && <AttendanceView />}

          {currentView === 'leave' && <LeaveView />}

          {currentView === 'my_projects' && (
            <MyProjectsView
              onSelectProject={handleSelectProject}
              onOpenCreateModal={() => handleNavigate('create_project')}
            />
          )}

          {currentView === 'create_project' && (
            currentUser.role === 'ADMIN' ? (
              <CreateProjectView
                onSuccess={() => {
                  handleNavigate('my_projects');
                }}
              />
            ) : (
              <div className="p-8 max-w-2xl mx-auto mt-12 bg-white rounded-2xl border border-slate-200 shadow-sm text-center p-10">
                <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
                  <Shield className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 mb-2">Access Restricted</h2>
                <p className="text-xs text-slate-500 mb-6 max-w-md mx-auto">
                  Only System Administrators can create new projects and assign team members. You are currently logged in as <span className="font-semibold text-slate-800">{currentUser.name}</span> ({currentUser.role}).
                </p>
                <button
                  onClick={() => handleNavigate('dashboard')}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs"
                >
                  Return to Dashboard
                </button>
              </div>
            )
          )}

          {currentView === 'project_detail' && (
            <ProjectDetailView
              projectId={selectedProjectId || ''}
              activeSubTab={detailSubTab}
              initialTaskId={detailTaskId}
              onNavigateSubTab={tab => {
                setDetailTaskId(null);
                setDetailSubTab(tab);
              }}
              onBack={() => handleNavigate('my_projects')}
            />
          )}

          {currentView === 'task_board' && (
            <TaskBoardView
              onSelectProject={(projectId) => handleSelectProject(projectId, 'Overview')}
              onOpenJira={(projectId) => handleSelectProject(projectId, 'Jira Issues')}
              onBackToProjects={() => handleNavigate('my_projects')}
            />
          )}

          {currentView === 'timesheet' && <TimesheetView />}

          {currentView === 'reports' && (
            <ReportsView
              onNavigate={handleNavigate}
              onSelectProject={handleSelectProject}
            />
          )}

          {currentView === 'settings' && <HRMSExtrasView section="settings" />}
        </main>
      </div>

      {/* Session Expiry Warning Popup */}
      {showSessionWarning && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-timeout-title"
          aria-describedby="session-timeout-desc"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#002266] via-[#0b5ed7] to-[#d90429]" />
            <div className="p-6 space-y-5">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h2
                    id="session-timeout-title"
                    className="text-base font-bold text-slate-900 leading-snug"
                  >
                    Your session is about to expire!
                  </h2>
                  <p
                    id="session-timeout-desc"
                    className="text-xs text-slate-600 leading-relaxed"
                  >
                    You have been inactive for some time. For security reasons, you will be automatically logged out.
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3.5 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Automatic logout in
                </span>
                <span className="text-lg font-bold text-[#d90429] tabular-nums">
                  {sessionCountdownSeconds}s
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => logout('manual')}
                  disabled={isRenewingSession}
                  className="h-10 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Logout</span>
                </button>
                <button
                  type="button"
                  onClick={continueSession}
                  disabled={isRenewingSession}
                  autoFocus
                  className="h-10 px-4 rounded-lg bg-[#0b5ed7] hover:bg-[#094db3] text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <span>{isRenewingSession ? 'Validating...' : 'Continue Session'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const AppContent: React.FC = () => {
  const { currentUser, isAuthLoading } = useApp();

  React.useEffect(() => {
    if (isAuthLoading || currentUser) return;

    const enforceLoginUrl = () => {
      const path = window.location.pathname.replace(/\/+$/, '') || '/';
      if (path !== '/' && path !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
    };

    enforceLoginUrl();
    window.addEventListener('popstate', enforceLoginUrl);
    return () => window.removeEventListener('popstate', enforceLoginUrl);
  }, [currentUser, isAuthLoading]);

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#08152b] flex items-center justify-center text-white text-sm font-medium">
        Verifying session...
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage />;
  }

  return <MainLayout key={currentUser.id} currentUser={currentUser} />;
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
