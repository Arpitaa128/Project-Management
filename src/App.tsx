import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { User } from './types';
import { Shield } from 'lucide-react';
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
  if (clean === '/projects/create' || clean === '/create-project') return { view: 'create_project' };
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
  const { selectedProjectId, setSelectedProjectId } = useApp();
  const [currentView, setCurrentView] = useState<ViewType>(() => {
    const resolved = resolveViewFromPath(window.location.pathname, currentUser.role);
    return resolved.view;
  });
  const [detailSubTab, setDetailSubTab] = useState<string>('Overview');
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

  const handleSelectProject = (projectId: string, initialTab: string = 'Overview') => {
    setSelectedProjectId(projectId);
    setDetailSubTab(initialTab);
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
    setCurrentView(targetView);
    const nextPath = getPathForView(targetView, currentUser.role);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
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
        />

        <main className="flex-1 overflow-y-auto">
          {currentView === 'dashboard' && (
            <DashboardView
              onNavigate={handleNavigate}
              onSelectProject={handleSelectProject}
            />
          )}

          {currentView === 'profile' && <ProfileView />}

          {currentView === 'notifications' && <NotificationsView />}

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
              projectId={selectedProjectId || 'proj_qlik'}
              activeSubTab={detailSubTab}
              onNavigateSubTab={tab => setDetailSubTab(tab)}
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
