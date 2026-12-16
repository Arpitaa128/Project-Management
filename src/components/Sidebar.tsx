import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  LayoutDashboard,
  FolderGit2,
  Kanban,
  Layers,
  ListTodo,
  FileSearch,
  BookOpen,
  CheckSquare,
  Bug,
  Timer,
  ListChecks,
  CalendarRange,
  Columns3,
  Users,
  BarChart3,
  Settings,
  ChevronDown,
  LogOut
} from 'lucide-react';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  isProjectsOpen?: boolean;
}

const PROJECT_VIEWS = new Set(['my_projects', 'project_detail', 'task_board']);
const BACKLOG_VIEWS = new Set([
  'product_backlog',
  'work_item_details',
  'create_story',
  'create_task',
  'create_bug'
]);
const SPRINT_VIEWS = new Set(['sprint_list', 'sprint_planning']);

export const Sidebar: React.FC<SidebarProps> = ({ currentView, onNavigate }) => {
  const { logout } = useApp();
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [backlogExpanded, setBacklogExpanded] = useState(true);
  const [sprintExpanded, setSprintExpanded] = useState(true);

  useEffect(() => {
    if (PROJECT_VIEWS.has(currentView)) setProjectsExpanded(true);
    if (BACKLOG_VIEWS.has(currentView)) setBacklogExpanded(true);
    if (SPRINT_VIEWS.has(currentView)) setSprintExpanded(true);
  }, [currentView]);

  const isProjectsGroupActive = PROJECT_VIEWS.has(currentView);
  const isBacklogGroupActive = BACKLOG_VIEWS.has(currentView);
  const isSprintGroupActive = SPRINT_VIEWS.has(currentView);

  return (
    <aside className="w-60 bg-[#08152b] text-slate-300 flex flex-col shrink-0 min-h-screen select-none border-r border-slate-800/80">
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
      <nav className="flex-1 py-2.5 px-2.5 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {/* 1. Dashboard */}
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition whitespace-nowrap ${
            currentView === 'dashboard'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'hover:bg-slate-800/70 text-slate-300 hover:text-white'
          }`}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          <span className="truncate">Dashboard</span>
        </button>

        {/* 2. Projects (Preserving Projects + Create Project + Task Board) */}
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => setProjectsExpanded(!projectsExpanded)}
            aria-expanded={projectsExpanded}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium transition whitespace-nowrap ${
              isProjectsGroupActive
                ? 'bg-blue-600/20 text-blue-300 hover:bg-blue-600/30'
                : 'hover:bg-slate-800/70 text-slate-300 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FolderGit2 className={`w-4 h-4 shrink-0 ${isProjectsGroupActive ? 'text-blue-400' : 'text-slate-400'}`} />
              <span className="truncate">Projects</span>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                projectsExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>

          {projectsExpanded && (
            <div className="mt-0.5 pl-4 pr-1 space-y-0.5 border-l border-slate-800/80 ml-4">
              <button
                type="button"
                onClick={() => onNavigate('my_projects')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'my_projects' || currentView === 'project_detail'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <FolderGit2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Projects</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('task_board')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'task_board'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <Kanban className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Task Board</span>
              </button>
            </div>
          )}
        </div>

        {/* 3. Backlog & Work Items */}
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => setBacklogExpanded(!backlogExpanded)}
            aria-expanded={backlogExpanded}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium transition whitespace-nowrap ${
              isBacklogGroupActive
                ? 'bg-blue-600/20 text-blue-300 hover:bg-blue-600/30'
                : 'hover:bg-slate-800/70 text-slate-300 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Layers className={`w-4 h-4 shrink-0 ${isBacklogGroupActive ? 'text-blue-400' : 'text-slate-400'}`} />
              <span className="truncate">Backlog & Work Items</span>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                backlogExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>

          {backlogExpanded && (
            <div className="mt-0.5 pl-4 pr-1 space-y-0.5 border-l border-slate-800/80 ml-4">
              <button
                type="button"
                onClick={() => onNavigate('create_story')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'create_story'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Create User Story</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('create_task')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'create_task'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Create Task</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('create_bug')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'create_bug'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <Bug className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Create Bug</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('product_backlog')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'product_backlog'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <ListTodo className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Product Backlog</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('work_item_details')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'work_item_details'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <FileSearch className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Work Item Details</span>
              </button>
            </div>
          )}
        </div>

        {/* 4. Sprint Management */}
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => setSprintExpanded(!sprintExpanded)}
            aria-expanded={sprintExpanded}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium transition whitespace-nowrap ${
              isSprintGroupActive
                ? 'bg-blue-600/20 text-blue-300 hover:bg-blue-600/30'
                : 'hover:bg-slate-800/70 text-slate-300 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Timer className={`w-4 h-4 shrink-0 ${isSprintGroupActive ? 'text-blue-400' : 'text-slate-400'}`} />
              <span className="truncate">Sprint Management</span>
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                sprintExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>

          {sprintExpanded && (
            <div className="mt-0.5 pl-4 pr-1 space-y-0.5 border-l border-slate-800/80 ml-4">
              <button
                type="button"
                onClick={() => onNavigate('sprint_list')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'sprint_list'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Sprint List</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('sprint_planning')}
                className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  currentView === 'sprint_planning'
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'hover:bg-slate-800/60 text-slate-300 hover:text-white'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Sprint Planning</span>
              </button>
            </div>
          )}
        </div>

        {/* 5. Boards */}
        <button
          type="button"
          onClick={() => onNavigate('boards')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition whitespace-nowrap ${
            currentView === 'boards'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'hover:bg-slate-800/70 text-slate-300 hover:text-white'
          }`}
        >
          <Columns3 className="w-4 h-4 shrink-0" />
          <span className="truncate">Boards</span>
        </button>

        {/* 6. Team Management */}
        <button
          type="button"
          onClick={() => onNavigate('team_management')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition whitespace-nowrap ${
            currentView === 'team_management'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'hover:bg-slate-800/70 text-slate-300 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span className="truncate">Team Management</span>
        </button>

        {/* 7. Reports (Preserved) */}
        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition whitespace-nowrap ${
            currentView === 'reports'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'hover:bg-slate-800/70 text-slate-300 hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span className="truncate">Reports</span>
        </button>

        {/* 8. Settings */}
        <div className="pt-2 border-t border-slate-800/60 mt-2 space-y-0.5">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition whitespace-nowrap ${
              currentView === 'settings'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'hover:bg-slate-800/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="truncate">Settings</span>
          </button>
        </div>
      </nav>

      {/* Sign Out footer */}
      <div className="p-2.5 border-t border-slate-800/60 space-y-1.5 shrink-0">
        <button
          type="button"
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
