import React from 'react';
import { useApp } from '../context/AppContext';
import {
  LayoutDashboard,
  User,
  Calendar,
  CalendarDays,
  Clock,
  FolderGit2,
  TrendingUp,
  GraduationCap,
  Receipt,
  HelpCircle,
  Settings,
  Headphones,
  Users,
  Shield,
  Layers,
  ChevronDown,
  LogOut
} from 'lucide-react';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  isProjectsOpen?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentView, onNavigate }) => {
  const { currentUser, logout } = useApp();
  const [projectsExpanded, setProjectsExpanded] = React.useState(true);

  const role = currentUser?.role || 'EMPLOYEE';

  return (
    <aside className="w-56 bg-[#08152b] text-slate-300 flex flex-col shrink-0 min-h-screen select-none border-r border-slate-800/80">
      {/* Top Logo branding */}
      <div className="h-12 flex items-center px-3.5 border-b border-slate-800/60 shrink-0">
        <div className="flex flex-col items-center justify-center">
          <div className="relative inline-flex items-center justify-center py-0.5 px-1">
            <svg
              viewBox="0 0 110 110"
              className="shrink-0 w-[38px] h-[38px] -mr-4"
              aria-hidden="true"
            >
              {[
                { deg: 61, r: 1.7 },
                { deg: 78, r: 2.2 },
                { deg: 95, r: 2.7 },
                { deg: 112, r: 3.1 },
                { deg: 129, r: 3.4 },
                { deg: 146, r: 3.6 },
                { deg: 163, r: 3.7 },
                { deg: 180, r: 3.8 },
                { deg: 197, r: 3.7 },
                { deg: 214, r: 3.6 },
                { deg: 231, r: 3.4 },
                { deg: 248, r: 3.1 },
                { deg: 265, r: 2.7 },
                { deg: 282, r: 2.2 },
                { deg: 299, r: 1.7 }
              ].map(({ deg, r }) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <circle
                    key={`outer-${deg}`}
                    cx={55 + Math.cos(rad) * 47}
                    cy={55 + Math.sin(rad) * 47}
                    r={r}
                    fill="#ff334b"
                  />
                );
              })}
              {[
                { deg: 80, r: 1.6 },
                { deg: 100, r: 2.1 },
                { deg: 120, r: 2.6 },
                { deg: 140, r: 2.9 },
                { deg: 160, r: 3.1 },
                { deg: 180, r: 3.2 },
                { deg: 200, r: 3.1 },
                { deg: 220, r: 2.9 },
                { deg: 240, r: 2.6 },
                { deg: 260, r: 2.1 },
                { deg: 280, r: 1.6 }
              ].map(({ deg, r }) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <circle
                    key={`mid-${deg}`}
                    cx={55 + Math.cos(rad) * 37}
                    cy={55 + Math.sin(rad) * 37}
                    r={r}
                    fill="#ffffff"
                  />
                );
              })}
              {[
                { deg: 105, r: 1.5 },
                { deg: 126, r: 1.9 },
                { deg: 148, r: 2.2 },
                { deg: 169, r: 2.4 },
                { deg: 191, r: 2.4 },
                { deg: 212, r: 2.2 },
                { deg: 234, r: 1.9 },
                { deg: 255, r: 1.5 }
              ].map(({ deg, r }, idx) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <circle
                    key={`inner-${deg}`}
                    cx={55 + Math.cos(rad) * 28}
                    cy={55 + Math.sin(rad) * 28}
                    r={r}
                    fill={idx >= 2 && idx <= 5 ? '#ff334b' : '#ffffff'}
                  />
                );
              })}
            </svg>

            <div className="flex flex-col items-center relative z-10">
              <div className="flex items-baseline leading-none select-none gap-1">
                <span className="font-extrabold tracking-tight text-[17px] text-white">
                  KAN
                </span>
                <span className="font-extrabold tracking-tight text-[17px] text-[#ff334b]">
                  DevOps
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation links */}
      <div className="flex-1 py-2 px-2.5 space-y-0.5 overflow-y-auto">
        {/* Core HRMS menu */}
        <button
          onClick={() => onNavigate('dashboard')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition ${
            currentView === 'dashboard' ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-slate-800/70 text-slate-300'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span>Dashboard</span>
        </button>

        <button
          onClick={() => onNavigate('profile')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition ${
            currentView === 'profile' ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-slate-800/70 text-slate-300'
          }`}
        >
          <User className="w-4 h-4 shrink-0" />
          <span>My Profile</span>
        </button>

        <button
          onClick={() => onNavigate('attendance')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition ${
            currentView === 'attendance' ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-slate-800/70 text-slate-300'
          }`}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>Attendance</span>
        </button>

        <button
          onClick={() => onNavigate('leave')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition ${
            currentView === 'leave' ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-slate-800/70 text-slate-300'
          }`}
        >
          <CalendarDays className="w-4 h-4 shrink-0" />
          <span>Leave</span>
        </button>

        <button
          onClick={() => onNavigate('timesheet')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition ${
            currentView === 'timesheet' || currentView === 'timesheet_calendar'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'hover:bg-slate-800/70 text-slate-300'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" />
          <span>Timesheet</span>
        </button>

        {/* Projects dropdown group */}
        <div className="pt-1">
          <button
            onClick={() => setProjectsExpanded(!projectsExpanded)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[13px] font-medium bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 transition"
          >
            <div className="flex items-center gap-2.5">
              <FolderGit2 className="w-4 h-4 shrink-0 text-blue-400" />
              <span>Projects</span>
            </div>
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${projectsExpanded ? 'rotate-180' : ''}`} />
          </button>

          {projectsExpanded && (
            <div className="mt-0.5 pl-5 pr-1 space-y-0.5">
              {/* Admin ONLY specific sub-menu */}
              {role === 'ADMIN' && (
                <button
                  onClick={() => onNavigate('create_project')}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                    currentView === 'create_project'
                      ? 'bg-blue-600 text-white font-semibold'
                      : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  <span>Create Project</span>
                </button>
              )}

              <button
                onClick={() => onNavigate('my_projects')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                  currentView === 'my_projects'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span>My Projects</span>
              </button>

              <button
                onClick={() => onNavigate('timesheet')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                  currentView === 'timesheet'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span>My Timesheet</span>
              </button>

              <button
                onClick={() => onNavigate('task_board')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                  currentView === 'task_board'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span>Task Board</span>
              </button>

              <button
                onClick={() => onNavigate('reports')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                  currentView === 'reports'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                <span>Reports</span>
              </button>
            </div>
          )}
        </div>

        {/* Admin Management Section */}
        {role === 'ADMIN' && (
          <div className="pt-2 border-t border-slate-800/60 mt-2 space-y-0.5">
            <div className="px-2.5 pb-0.5 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
              Administration
            </div>
            <button
              type="button"
              aria-disabled="true"
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-slate-300 cursor-default"
            >
              <Users className="w-4 h-4 shrink-0 text-amber-400" />
              <span className="truncate">User & Role Management</span>
            </button>
            <button
              type="button"
              aria-disabled="true"
              className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-slate-300 cursor-default"
            >
              <Shield className="w-4 h-4 shrink-0 text-emerald-400" />
              <span className="truncate">Client Management</span>
            </button>
          </div>
        )}

        {/* Secondary HRMS links */}
        <div className="pt-2 border-t border-slate-800/60 mt-2 space-y-0.5">
          <button
            type="button"
            aria-disabled="true"
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-slate-400 cursor-default"
          >
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>Performance</span>
          </button>
          <button
            type="button"
            aria-disabled="true"
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-slate-400 cursor-default"
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span>Learning</span>
          </button>
          <button
            type="button"
            aria-disabled="true"
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-slate-400 cursor-default"
          >
            <Receipt className="w-4 h-4 shrink-0" />
            <span>Expenses</span>
          </button>
          <button
            type="button"
            aria-disabled="true"
            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-slate-400 cursor-default"
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            <span>Help & Support</span>
          </button>
          <button
            onClick={() => onNavigate('settings')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition ${
              currentView === 'settings'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'hover:bg-slate-800/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Need Help & Sign Out footer card matching mockup */}
      <div className="p-2.5 border-t border-slate-800/60 space-y-1.5 shrink-0">
        <div className="px-2.5 py-2 bg-slate-900/80 rounded-lg border border-slate-800 flex items-center gap-2.5 cursor-default">
          <div className="w-7 h-7 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
            <Headphones className="w-3.5 h-3.5" />
          </div>
          <div className="leading-tight">
            <div className="text-[11px] font-semibold text-white">Need Help?</div>
            <div className="text-[10px] text-slate-400">Contact Support</div>
          </div>
        </div>

        <button
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 py-1.5 px-2.5 rounded-lg text-xs font-medium text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-slate-800 hover:border-rose-500/20 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};
