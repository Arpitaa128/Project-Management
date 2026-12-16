import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppNotification, User } from './types';
import { Timer, Clock, LogOut } from 'lucide-react';
import { LoginPage } from './components/LoginPage';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { MyProjectsView } from './components/MyProjectsView';
import { ProjectDetailView } from './components/ProjectDetailView';
import { TaskBoardView } from './components/TaskBoardView';
import { ReportsView } from './components/ReportsView';
import { DashboardView } from './components/DashboardView';
import { HRMSExtrasView } from './components/HRMSExtrasView';
import { NotificationsView } from './components/NotificationsView';
import { BacklogWorkItemsView } from './components/BacklogWorkItemsView';

import { TeamManagementView } from './components/TeamManagementView';

type ViewType =
  | 'dashboard'
  | 'notifications'
  | 'my_projects'
  | 'project_detail'
  | 'task_board'
  | 'product_backlog'
  | 'work_item_details'
  | 'create_story'
  | 'create_task'
  | 'create_bug'
  | 'sprint_list'
  | 'sprint_planning'
  | 'boards'
  | 'team_management'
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
    case 'notifications':
      return '/notifications';
    case 'my_projects':
      return '/projects';
    case 'project_detail':
      return '/projects/detail';
    case 'task_board':
      return '/tasks';
    case 'product_backlog':
      return '/backlog';
    case 'work_item_details':
      return '/work-items/details';
    case 'create_story':
      return '/work-items/create-story';
    case 'create_task':
      return '/work-items/create-task';
    case 'create_bug':
      return '/work-items/create-bug';
    case 'sprint_list':
      return '/sprints';
    case 'sprint_planning':
      return '/sprints/planning';
    case 'boards':
      return '/boards';
    case 'team_management':
      return '/team-management';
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

  if (clean === '/notifications') return { view: 'notifications' };
  if (clean === '/projects' || clean === '/my-projects') return { view: 'my_projects' };
  if (clean === '/projects/detail') return { view: 'project_detail' };
  if (clean === '/tasks' || clean === '/task-board') return { view: 'task_board' };
  if (clean === '/backlog' || clean === '/product-backlog') return { view: 'product_backlog' };
  if (clean === '/work-items/details') return { view: 'work_item_details' };
  if (clean === '/work-items/create-story') return { view: 'create_story' };
  if (clean === '/work-items/create-task') return { view: 'create_task' };
  if (clean === '/work-items/create-bug') return { view: 'create_bug' };
  if (clean === '/sprints' || clean === '/sprint-list') return { view: 'sprint_list' };
  if (clean === '/sprints/planning' || clean === '/sprint-planning') return { view: 'sprint_planning' };
  if (clean === '/boards') return { view: 'boards' };
  if (clean === '/team-management' || clean === '/team') return { view: 'team_management' };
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
    const targetView = view as ViewType;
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

          {currentView === 'notifications' && (
            <NotificationsView  />
          )}

          {currentView === 'my_projects' && (
            <MyProjectsView onSelectProject={handleSelectProject} />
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

          {(currentView === 'product_backlog' ||
            currentView === 'work_item_details' ||
            currentView === 'create_story' ||
            currentView === 'create_task' ||
            currentView === 'create_bug') && (
            <BacklogWorkItemsView
              mode={currentView}
              onNavigate={handleNavigate}
              onSelectProject={handleSelectProject}
            />
          )}

          {(currentView === 'sprint_list' || currentView === 'sprint_planning') && (
            <div className="px-6 py-8 max-w-4xl mx-auto">
              <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-3 shadow-2xs">
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                  <Timer className="w-6 h-6" />
                </div>
                <h1 className="text-lg font-bold text-slate-900">
                  {currentView === 'sprint_list' ? 'Sprint List' : 'Sprint Planning'}
                </h1>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Sprint Management features are currently turned off. Use Product Backlog or Boards to manage your work items.
                </p>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleNavigate('product_backlog')}
                    className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
                  >
                    Go to Product Backlog
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('boards')}
                    className="px-4 py-2 bg-[#1665ff] hover:bg-[#0f54db] text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                  >
                    Open Boards
                  </button>
                </div>
              </div>
            </div>
          )}

        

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
          className="fixed inset-0 z-100 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-timeout-title"
          aria-describedby="session-timeout-desc"
        >
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="h-1.5 w-full bg-linear-to-r from-[#002266] via-[#0b5ed7] to-[#d90429]" />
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

  return (
    <MainLayout
      key={`${currentUser.id}:${currentUser.email}:${currentUser.role}`}
      currentUser={currentUser}
    />
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
