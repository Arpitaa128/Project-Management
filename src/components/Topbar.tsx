import React, { useState, useRef, useEffect } from 'react';
import { useApp, GlobalSearchResults } from '../context/AppContext';
import { AppNotification, NotificationPriority } from '../types';
import { canUserAccessProject } from '../utils/projectAccess';
import {
  Search,
  Bell,
  Settings,
  Menu,
  ChevronDown,
  LogOut,
  User,
  Check,
  CheckCheck,
  Trash2,
  FolderGit2,
  CheckSquare,
  Flag,
  Building2,
  Users,
  X,
  HelpCircle
} from 'lucide-react';

interface TopbarProps {
  onToggleSidebar?: () => void;
  searchPlaceholder?: string;
  onSearch?: (term: string) => void;
  onNavigate?: (view: string) => void;
  onSelectProject?: (projectId: string) => void;
  onOpenNotification?: (notification: AppNotification) => void;
}

function formatNotificationTimestamp(raw: string): string {
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  return new Date(parsed).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getPriorityBadgeClass(priority?: NotificationPriority): string {
  if (priority === 'Urgent') {
    return 'bg-rose-100 text-rose-700 border border-rose-200';
  }
  if (priority === 'Important') {
    return 'bg-amber-100 text-amber-800 border border-amber-200';
  }
  return 'bg-blue-50 text-blue-700 border border-blue-200';
}

export const Topbar: React.FC<TopbarProps> = ({
  onToggleSidebar,
  searchPlaceholder = 'Search projects, clients, employees, tasks, milestones...',
  onSearch,
  onNavigate,
  onSelectProject,
  onOpenNotification
}) => {
  const {
    currentUser,
    projects,
    selectedProjectId,
    setSelectedProjectId,
    logout,
    searchGlobal,
    notifications,
    unreadNotificationCount,
    isNotificationsLoading,
    notificationError,
    refreshNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    deleteNotification
  } = useApp();
  const isManager = currentUser?.role === 'PROJECT_MANAGER';
  const accessibleProjects = React.useMemo(
    () => projects.filter(p => canUserAccessProject(p, currentUser)),
    [projects, currentUser]
  );
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [managerNotifTab, setManagerNotifTab] = useState<'all' | 'unread' | 'read'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<GlobalSearchResults>({
    projects: [],
    clients: [],
    employees: [],
    milestones: [],
    tasks: []
  });
  const notificationRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notificationRef.current && !notificationRef.current.contains(target)) {
        setNotificationOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileDropdownOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (helpRef.current && !helpRef.current.contains(target)) {
        setHelpOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = searchTerm.trim();
    if (trimmed.length < 2) {
      setSearchResults({ projects: [], clients: [], employees: [], milestones: [], tasks: [] });
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchGlobal(trimmed);
        if (!cancelled) {
          setSearchResults(res);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchTerm, searchGlobal]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setSearchTerm(next);
    setSearchOpen(next.trim().length >= 2);
    if (onSearch) onSearch(next);
  };

  const totalSearchMatches =
    searchResults.projects.length +
    searchResults.clients.length +
    searchResults.employees.length +
    searchResults.milestones.length +
    searchResults.tasks.length;

  const closeSearch = () => {
    setSearchOpen(false);
  };

  return (
    <header className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-3 sticky top-0 z-30 shrink-0">
      {/* Left zone: Mobile toggle, Project selector & Search bar */}
      <div className="flex items-center gap-3 flex-1 max-w-3xl min-w-0">
        <button
          onClick={onToggleSidebar}
          className="text-slate-600 hover:text-slate-900 p-1.5 rounded-lg hover:bg-slate-100 transition shrink-0"
          aria-label="Toggle navigation"
        >
          <Menu className="w-4 h-4" />
        </button>

        {accessibleProjects.length > 0 && (
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-medium text-slate-500">Project:</span>
            <select
              aria-label="Active project selector"
              value={
                selectedProjectId && accessibleProjects.some(p => p.id === selectedProjectId)
                  ? selectedProjectId
                  : accessibleProjects[0]?.id || ''
              }
              onChange={e => setSelectedProjectId(e.target.value || null)}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 max-w-[200px] focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              {accessibleProjects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="relative w-full max-w-md min-w-0" ref={searchRef}>
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onFocus={() => {
              if (searchTerm.trim().length >= 2) setSearchOpen(true);
            }}
            onChange={handleSearchChange}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSearchOpen(false);
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {searchOpen && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-200 z-50 max-h-[26rem] overflow-y-auto divide-y divide-slate-100">
              {isSearching ? (
                <div className="p-4 text-xs text-slate-500 text-center">Searching database...</div>
              ) : totalSearchMatches === 0 ? (
                <div className="p-4 text-xs text-slate-400 text-center">
                  No matching projects, clients, employees, tasks, or milestones found.
                </div>
              ) : (
                <>
                  {searchResults.projects.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Projects
                      </div>
                      {searchResults.projects.map(p => (
                        <button
                          key={`sp-${p.id}`}
                          type="button"
                          onClick={() => {
                            closeSearch();
                            if (onSelectProject) onSelectProject(p.id);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 flex items-center justify-between gap-2 text-xs transition"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FolderGit2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{p.name}</div>
                              <div className="text-[11px] text-slate-400 truncate">{p.client}</div>
                            </div>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                            {p.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.tasks.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Tasks
                      </div>
                      {searchResults.tasks.map(t => (
                        <button
                          key={`st-${t.id}`}
                          type="button"
                          onClick={() => {
                            closeSearch();
                            if (onSelectProject) onSelectProject(t.projectId);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 flex items-center justify-between gap-2 text-xs transition"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{t.name}</div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {t.projectName} • {t.assignee || 'Unassigned'}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                            {t.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.milestones.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Milestones
                      </div>
                      {searchResults.milestones.map(m => (
                        <button
                          key={`sm-${m.id}`}
                          type="button"
                          onClick={() => {
                            closeSearch();
                            if (onSelectProject) onSelectProject(m.projectId);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 flex items-center justify-between gap-2 text-xs transition"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Flag className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{m.name}</div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {m.projectName} • Due {m.dueDate || 'TBD'}
                              </div>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.clients.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Clients
                      </div>
                      {searchResults.clients.map(c => (
                        <button
                          key={`sc-${c.id}`}
                          type="button"
                          onClick={() => {
                            closeSearch();
                            if (onNavigate && currentUser?.role !== 'ADMIN') {
                              onNavigate('my_projects');
                            }
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 flex items-center justify-between gap-2 text-xs transition"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Building2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span className="font-semibold text-slate-900 truncate">{c.name}</span>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                            {c.status}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.employees.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Employees
                      </div>
                      {searchResults.employees.map(emp => (
                        <button
                          key={`se-${emp.id}`}
                          type="button"
                          onClick={() => {
                            closeSearch();
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-blue-50 flex items-center gap-2 text-xs transition"
                        >
                          <Users className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{emp.name}</div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {emp.title || 'Employee'} • {emp.department || emp.email}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right zone: Action icons & User profile */}
      <div className="flex items-center gap-2">
        {/* Quick Portal Switch Badge */}
        <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-0.5 bg-slate-100 border border-slate-200 rounded-full text-[11px]">
          <span className="text-slate-500 font-medium">Portal:</span>
          <span className={`font-semibold ${
            currentUser?.role === 'ADMIN' ? 'text-purple-700' :
            currentUser?.role === 'PROJECT_MANAGER' ? 'text-blue-700' : 'text-emerald-700'
          }`}>
            {currentUser?.role === 'ADMIN' ? 'Admin Portal' :
             currentUser?.role === 'PROJECT_MANAGER' ? 'Project Manager' : 'Employee Portal'}
          </span>
        </div>

        {/* Notification Bell & Dropdown */}
        <div className="relative" ref={notificationRef}>
          <button
            type="button"
            onClick={() => {
              const next = !notificationOpen;
              setNotificationOpen(next);
              setProfileDropdownOpen(false);
              if (next) {
                refreshNotifications();
              }
            }}
            className="relative p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 bg-rose-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center border-2 border-white tabular-nums">
                {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
              </span>
            )}
          </button>

          {notificationOpen && isManager && (() => {
            const readCount = notifications.filter(n => n.isRead).length;
            const visibleManagerNotifications =
              managerNotifTab === 'unread'
                ? notifications.filter(n => !n.isRead)
                : managerNotifTab === 'read'
                ? notifications.filter(n => n.isRead)
                : notifications;

            const handleCardClick = (n: AppNotification) => {
              setNotificationOpen(false);
              if (onOpenNotification) {
                onOpenNotification(n);
              } else {
                if (!n.isRead) markNotificationAsRead(n.id);
                if (n.projectId && onSelectProject) onSelectProject(n.projectId);
              }
            };

            return (
              <div className="absolute right-0 mt-2 w-[420px] max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-900">Notifications</span>
                    {unreadNotificationCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold tabular-nums">
                        {unreadNotificationCount} unread
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => markAllNotificationsAsRead()}
                    disabled={unreadNotificationCount === 0}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 disabled:text-slate-300 disabled:cursor-not-allowed transition"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark All Read</span>
                  </button>
                </div>

                {/* All / Unread / Read tabs for Manager */}
                <div className="px-4 pt-2 border-b border-slate-200 flex items-center gap-4 bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => setManagerNotifTab('all')}
                    className={`pb-2 text-[11px] font-semibold border-b-2 transition ${
                      managerNotifTab === 'all'
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    All ({notifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManagerNotifTab('unread')}
                    className={`pb-2 text-[11px] font-semibold border-b-2 transition ${
                      managerNotifTab === 'unread'
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Unread ({unreadNotificationCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManagerNotifTab('read')}
                    className={`pb-2 text-[11px] font-semibold border-b-2 transition ${
                      managerNotifTab === 'read'
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Read ({readCount})
                  </button>
                </div>

                {notificationError && (
                  <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-100 text-[11px] text-rose-700 font-medium">
                    {notificationError}
                  </div>
                )}

                <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                  {isNotificationsLoading && notifications.length === 0 ? (
                    <div className="py-10 px-4 text-center text-xs text-slate-400">
                      Loading notifications...
                    </div>
                  ) : visibleManagerNotifications.length === 0 ? (
                    <div className="py-10 px-4 text-center">
                      <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
                        <Bell className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-semibold text-slate-700">
                        {managerNotifTab === 'unread'
                          ? 'No unread notifications'
                          : managerNotifTab === 'read'
                          ? 'No read notifications yet'
                          : 'No manager notifications yet'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {managerNotifTab === 'unread'
                          ? 'You are caught up on all project alerts.'
                          : 'Task, project, team, and approval alerts will appear here.'}
                      </p>
                    </div>
                  ) : (
                    visibleManagerNotifications.slice(0, 12).map(n => (
                      <div
                        key={n.id}
                        onClick={() => handleCardClick(n)}
                        className={`px-4 py-3 cursor-pointer transition border-l-2 ${
                          !n.isRead
                            ? 'border-l-blue-600 bg-blue-50/45 hover:bg-blue-50/80'
                            : 'border-l-transparent bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {!n.isRead && (
                                <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                              )}
                              <span
                                className={`text-xs ${
                                  !n.isRead
                                    ? 'font-bold text-slate-900'
                                    : 'font-medium text-slate-700'
                                }`}
                              >
                                {n.title}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getPriorityBadgeClass(
                                  n.priority
                                )}`}
                              >
                                {n.priority || 'Normal'}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-600 leading-relaxed">{n.message}</p>

                            {(n.employeeName || n.projectName || n.taskName || n.milestoneName) && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] text-slate-600">
                                {n.employeeName && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded font-medium">
                                    <User className="w-2.5 h-2.5 text-slate-500" />
                                    {n.employeeName}
                                  </span>
                                )}
                                {n.projectName && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded font-medium">
                                    <FolderGit2 className="w-2.5 h-2.5 text-slate-500" />
                                    {n.projectName}
                                  </span>
                                )}
                                {n.milestoneName && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded font-medium">
                                    <Flag className="w-2.5 h-2.5 text-slate-500" />
                                    {n.milestoneName}
                                  </span>
                                )}
                                {n.taskName && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded font-medium">
                                    <CheckSquare className="w-2.5 h-2.5 text-slate-500" />
                                    {n.taskName}
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="text-[10px] text-slate-400">
                              {formatNotificationTimestamp(n.createdAt)}
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={e => e.stopPropagation()}
                          >
                            {!n.isRead && (
                              <button
                                type="button"
                                onClick={() => markNotificationAsRead(n.id)}
                                className="p-1 text-blue-600 hover:bg-blue-100 rounded transition"
                                title="Mark as Read"
                                aria-label="Mark as Read"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteNotification(n.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                              title="Delete notification"
                              aria-label="Delete notification"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationOpen(false);
                      if (onNavigate) onNavigate('notifications');
                    }}
                    className="w-full text-center text-xs font-semibold text-blue-600 hover:text-blue-700 py-1 transition"
                  >
                    View All Notifications
                  </button>
                </div>
              </div>
            );
          })()}

          {notificationOpen && !isManager && (
            <div className="absolute right-0 mt-2 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-slate-900">Notifications</span>
                  {unreadNotificationCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold tabular-nums">
                      {unreadNotificationCount} unread
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => markAllNotificationsAsRead()}
                  disabled={unreadNotificationCount === 0}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 disabled:text-slate-300 disabled:cursor-not-allowed transition"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark All as Read</span>
                </button>
              </div>

              {notificationError && (
                <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-100 text-[11px] text-rose-700 font-medium">
                  {notificationError}
                </div>
              )}

              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                {isNotificationsLoading && notifications.length === 0 ? (
                  <div className="py-10 px-4 text-center text-xs text-slate-400">
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="py-10 px-4 text-center">
                    <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
                      <Bell className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-semibold text-slate-700">You&apos;re all caught up!</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      No new notifications right now.
                    </p>
                  </div>
                ) : (
                  notifications.slice(0, 10).map(n => (
                    <div
                      key={n.id}
                      className={`px-4 py-3 transition ${
                        !n.isRead ? 'bg-blue-50/40 hover:bg-blue-50/70' : 'bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                              !n.isRead ? 'bg-blue-600' : 'bg-slate-300'
                            }`}
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-semibold text-slate-900">{n.title}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  !n.isRead
                                    ? 'bg-blue-100 text-blue-700'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {!n.isRead ? 'Unread' : 'Read'}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-600 leading-relaxed">{n.message}</p>

                            {(n.projectName || n.taskName || n.milestoneName) && (
                              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px] text-slate-500">
                                {n.projectName && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded font-medium text-slate-700">
                                    <FolderGit2 className="w-2.5 h-2.5 text-slate-500" />
                                    {n.projectName}
                                  </span>
                                )}
                                {n.milestoneName && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded font-medium text-slate-700">
                                    <Flag className="w-2.5 h-2.5 text-slate-500" />
                                    {n.milestoneName}
                                  </span>
                                )}
                                {n.taskName && (
                                  <span className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded font-medium text-slate-700">
                                    <CheckSquare className="w-2.5 h-2.5 text-slate-500" />
                                    {n.taskName}
                                  </span>
                                )}
                              </div>
                            )}

                            <div className="text-[10px] text-slate-400">
                              {formatNotificationTimestamp(n.createdAt)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => markNotificationAsRead(n.id)}
                              className="p-1 text-blue-600 hover:bg-blue-100 rounded transition"
                              title="Mark as Read"
                              aria-label="Mark as Read"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteNotification(n.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                            title="Delete notification"
                            aria-label="Delete notification"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationOpen(false);
                    if (onNavigate) onNavigate('notifications');
                  }}
                  className="w-full text-center text-xs font-semibold text-blue-600 hover:text-blue-700 py-1 transition"
                >
                  View All Notifications
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Help button */}
        <div className="relative" ref={helpRef}>
          <button
            type="button"
            onClick={() => {
              setHelpOpen(!helpOpen);
              setNotificationOpen(false);
              setProfileDropdownOpen(false);
            }}
            title="Help & Portal Guide"
            aria-label="Help"
            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {helpOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-slate-200 p-3.5 z-50 space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-bold text-slate-900">KAN DevOps Help</span>
                <button
                  type="button"
                  onClick={() => setHelpOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Switch projects from the top Project selector, inspect stories/tasks/bugs in Work Item Details, or track workflow status across New, Active, Resolved, and Closed.
              </p>
              <div className="pt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Signed in as {currentUser?.role}</span>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => {
                      setHelpOpen(false);
                      onNavigate('product_backlog');
                    }}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    Open Backlog
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Settings button */}
        <button
          type="button"
          onClick={() => {
            setNotificationOpen(false);
            setProfileDropdownOpen(false);
            setHelpOpen(false);
            if (onNavigate) onNavigate('settings');
          }}
          title="Settings"
          aria-label="Settings"
          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition"
        >
          <Settings className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-slate-200 mx-0.5" />

        {/* Profile info & Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => {
              setProfileDropdownOpen(!profileDropdownOpen);
              setNotificationOpen(false);
            }}
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-100 transition"
          >
            {/* Letter Initials Avatar */}
            <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-[11px] text-white shadow-xs shrink-0 select-none ${
              currentUser?.role === 'ADMIN'
                ? 'bg-purple-600'
                : currentUser?.role === 'PROJECT_MANAGER'
                ? 'bg-blue-600'
                : 'bg-emerald-600'
            }`}>
              {currentUser?.name
                ? currentUser.name
                    .split(' ')
                    .map(n => n[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2)
                : 'AP'}
            </div>
            <div className="text-left hidden md:block">
              <span className="text-xs font-semibold text-slate-900">
                {currentUser?.name || 'Guest User'}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {profileDropdownOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50">
              <div className="px-4 py-3 border-b border-slate-100">
                <div className="font-semibold text-xs text-slate-900">{currentUser?.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{currentUser?.email}</div>
                <div className="mt-1.5 inline-block text-[10px] px-2 py-0.5 rounded font-medium bg-blue-50 text-blue-700">
                  {currentUser?.role}
                </div>
              </div>

              <div className="py-1 border-b border-slate-100">
                <button
                  onClick={() => {
                    if (onNavigate) onNavigate('settings');
                    setProfileDropdownOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-400" />
                  <span>Account & Privacy</span>
                </button>
              </div>

              <div className="py-1">
                <button
                  onClick={() => {
                    logout();
                    setProfileDropdownOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition font-medium"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-500" />
                  <span>Sign Out / Switch Account</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
