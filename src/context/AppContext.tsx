import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  UserRole,
  Project,
  Client,
  TimesheetEntry,
  ProjectActivity,
  Task,
  Milestone,
  TeamMemberAssignment,
  AttendanceRecord,
  LeaveApplication,
  AppNotification
} from '../types';
import {
  initialUsers,
  initialProjects,
  initialClients,
  initialTimesheets,
  initialActivities,
  initialAttendance,
  initialLeaves
} from '../mockData';

interface LoginResult {
  success: boolean;
  error?: string;
  user?: User;
}

interface RegisterData {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  title: string;
  department: string;
  phone?: string;
}

export interface DashboardSummary {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  pendingProjects: number;
  totalEmployees: number;
  teamMembersAssigned: number;
  tasksCompleted: number;
  tasksPending: number;
  overdueTasks: number;
  projectProgressPercentage: number;
  upcomingDeadlines: Array<{
    type: string;
    id: string;
    name: string;
    dueDate: string;
    projectId: string;
    projectName: string;
    status: string;
  }>;
}

export interface GlobalSearchResults {
  projects: Array<{ id: string; name: string; client: string; status: string }>;
  clients: Array<{ id: string; name: string; status: string }>;
  employees: Array<{ id: string; name: string; email: string; title: string; department: string }>;
  milestones: Array<{ id: string; name: string; projectId: string; projectName: string; dueDate: string }>;
  tasks: Array<{ id: string; name: string; projectId: string; projectName: string; status: string; assignee: string }>;
}

interface AppContextType {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  isAuthLoading: boolean;
  isBackendMode: boolean;
  isDataLoading: boolean;
  dataError: string | null;
  dashboardMetrics: DashboardSummary | null;
  users: User[];
  projects: Project[];
  clients: Client[];
  timesheets: TimesheetEntry[];
  activities: ProjectActivity[];
  attendance: AttendanceRecord[];
  leaves: LeaveApplication[];

  // Auth & RBAC
  login: (identifier: string, password: string, rememberSession?: boolean) => Promise<LoginResult>;
  register: (data: RegisterData) => Promise<LoginResult>;
  changePassword: (userId: string, currentPass: string, newPass: string) => Promise<LoginResult>;
  logout: () => void;

  // RBAC Permission flags
  canCreateProject: boolean;
  canDeleteProject: boolean;
  canManageUsers: boolean;
  canApproveTimesheets: boolean;

  // Workspace sync & global search
  refreshWorkspaceData: () => Promise<void>;
  searchGlobal: (query: string) => Promise<GlobalSearchResults>;

  // Project actions
  createProject: (project: Omit<Project, 'id'> & { id?: string }) => Promise<Project>;
  updateProject: (id: string, updates: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;

  // Team Management actions
  addProjectMember: (projectId: string, member: TeamMemberAssignment) => Promise<void>;
  updateProjectMember: (
    projectId: string,
    employeeId: string,
    updates: { role?: string; allocationPercentage?: number }
  ) => Promise<void>;
  removeProjectMember: (projectId: string, employeeId: string) => Promise<void>;

  // Milestone actions
  addMilestone: (
    projectId: string,
    milestone: {
      name: string;
      dueDate: string;
      description?: string;
      startDate?: string;
      ownerId?: string;
      ownerName?: string;
    }
  ) => Promise<void>;
  updateMilestone: (projectId: string, milestoneId: string, updates: Partial<Milestone>) => Promise<void>;
  deleteMilestone: (projectId: string, milestoneId: string) => Promise<void>;

  // Task actions
  updateTaskStatus: (projectId: string, taskId: string, newStatus: Task['status'], progress?: number) => Promise<void>;
  updateTask: (projectId: string, taskId: string, updates: Partial<Task>) => Promise<void>;
  addTask: (projectId: string, task: Omit<Task, 'id'>) => Promise<Task | void>;
  deleteTask: (projectId: string, taskId: string) => Promise<void>;
  addTaskComment: (projectId: string, taskId: string, text: string) => void;

  // User & Client management (Admin)
  createUser: (user: Omit<User, 'id'>) => Promise<LoginResult>;
  updateUser: (id: string, updates: Partial<User>) => void;
  deleteUser: (id: string) => void;
  createClient: (client: Omit<Client, 'id'>) => Promise<void>;

  // Timesheet actions
  addTimesheetEntry: (entry: Omit<TimesheetEntry, 'id'>) => void;
  updateTimesheetEntry: (id: string, updates: Partial<Omit<TimesheetEntry, 'id'>>) => void;
  deleteTimesheetEntry: (id: string) => void;
  updateTimesheetStatus: (id: string, status: TimesheetEntry['status']) => void;

  // Attendance actions
  clockIn: () => void;
  clockOut: () => void;
  isClockedIn: boolean;

  // Leave actions
  applyLeave: (leave: { type: string; startDate: string; endDate: string; days: number; reason: string }) => void;
  cancelLeave: (id: string) => void;

  // Navigation / Filter helpers
  selectedProjectId: string | null;
  setSelectedProjectId: (id: string | null) => void;
  currentTab: string;
  setCurrentTab: (tab: string) => void;

  // Notifications (backend-backed, user-scoped)
  notifications: AppNotification[];
  unreadNotificationCount: number;
  isNotificationsLoading: boolean;
  notificationError: string | null;
  refreshNotifications: () => Promise<void>;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
}

const STORAGE_KEYS = {
  USERS: 'quikchex_users_v2',
  PROJECTS: 'quikchex_projects_v2',
  CLIENTS: 'quikchex_clients_v2',
  TIMESHEETS: 'quikchex_timesheets_v2',
  ACTIVITIES: 'quikchex_activities_v2',
  ATTENDANCE: 'quikchex_attendance_v2',
  LEAVES: 'quikchex_leaves_v2',
  LEGACY_AUTH: 'quikchex_auth_user_v2',
  SESSION: 'quikchex_auth_session_v3',
  JIRA_META: 'quikchex_jira_issue_meta_v1'
};

interface StoredJiraIssueMeta {
  isJiraIssue: true;
  issueType: 'Task' | 'Bug' | 'Story';
  priority?: Task['priority'];
  sprint?: string;
  description?: string;
  reporterName?: string;
  labels?: string[];
  updatedAt?: string;
  sourceTaskId?: string;
  subtasks?: Task['subtasks'];
  comments?: Task['comments'];
}

function readJiraMetaMap(): Record<string, StoredJiraIssueMeta> {
  const saved = localStorage.getItem(STORAGE_KEYS.JIRA_META);
  if (!saved) return {};
  try {
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StoredJiraIssueMeta>) : {};
  } catch {
    return {};
  }
}

function writeJiraMetaMap(map: Record<string, StoredJiraIssueMeta>) {
  try {
    localStorage.setItem(STORAGE_KEYS.JIRA_META, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function hydrateProjectJiraMeta(project: Project): Project {
  const metaMap = readJiraMetaMap();
  if (!project.tasks || project.tasks.length === 0) return project;
  let changed = false;
  const tasks = project.tasks.map(t => {
    const key = `${project.id}:${t.id}`;
    const meta = metaMap[key];
    if (!meta) return t;
    changed = true;
    return {
      ...t,
      isJiraIssue: true,
      issueType: meta.issueType || t.issueType || 'Task',
      priority: meta.priority || t.priority,
      sprint: meta.sprint !== undefined ? meta.sprint : t.sprint,
      description: meta.description !== undefined ? meta.description : t.description,
      reporterName: meta.reporterName || t.reporterName,
      labels: meta.labels && meta.labels.length > 0 ? meta.labels : t.labels,
      updatedAt: meta.updatedAt || t.updatedAt,
      sourceTaskId: meta.sourceTaskId || t.sourceTaskId,
      subtasks: meta.subtasks || t.subtasks,
      comments: meta.comments || t.comments
    };
  });
  return changed ? { ...project, tasks } : project;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

function sanitizeUser(user: User): User {
  const { password: _removed, ...safeUser } = user;
  return safeUser;
}

function normalizeRole(rawRole: unknown): UserRole {
  const value = String(rawRole || '').trim().toUpperCase().replace(/\s+/g, '_');
  if (value === 'ADMIN' || value === 'ADMINISTRATOR') return 'ADMIN';
  if (value === 'PROJECT_MANAGER' || value === 'MANAGER' || value === 'PM') return 'PROJECT_MANAGER';
  return 'EMPLOYEE';
}

function normalizeBackendUser(raw: Record<string, unknown>): User {
  return {
    id: String(raw.id ?? raw.user_id ?? ''),
    name: String(raw.name ?? raw.full_name ?? raw.username ?? raw.email ?? ''),
    email: String(raw.email ?? raw.username ?? ''),
    role: normalizeRole(raw.role),
    title: String(raw.title ?? raw.designation ?? 'Team Member'),
    department: String(raw.department ?? 'Engineering'),
    avatar: String(raw.avatar ?? ''),
    status: String(raw.status ?? 'Active').toLowerCase() === 'inactive' ? 'Inactive' : 'Active',
    phone: raw.phone ? String(raw.phone) : undefined,
    joinDate: raw.joinDate ? String(raw.joinDate) : undefined
  };
}

function normalizeBackendNotification(raw: Record<string, unknown>): AppNotification {
  const rawIsRead = raw.isRead ?? raw.is_read ?? raw.read ?? false;
  return {
    id: String(raw.id ?? raw.notification_id ?? ''),
    recipientId: String(raw.recipientId ?? raw.recipient_id ?? raw.user_id ?? raw.userId ?? ''),
    title: String(raw.title ?? 'Notification'),
    message: String(raw.message ?? raw.body ?? ''),
    eventType: String(raw.eventType ?? raw.event_type ?? raw.type ?? 'INFO'),
    projectId: raw.projectId || raw.project_id ? String(raw.projectId ?? raw.project_id) : undefined,
    projectName: raw.projectName || raw.project_name ? String(raw.projectName ?? raw.project_name) : undefined,
    taskId: raw.taskId || raw.task_id ? String(raw.taskId ?? raw.task_id) : undefined,
    taskName: raw.taskName || raw.task_name ? String(raw.taskName ?? raw.task_name) : undefined,
    milestoneId: raw.milestoneId || raw.milestone_id ? String(raw.milestoneId ?? raw.milestone_id) : undefined,
    milestoneName: raw.milestoneName || raw.milestone_name ? String(raw.milestoneName ?? raw.milestone_name) : undefined,
    isRead: Boolean(rawIsRead === true || rawIsRead === 1 || String(rawIsRead).toLowerCase() === 'true'),
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString())
  };
}

function clearStoredSession() {
  localStorage.removeItem(STORAGE_KEYS.LEGACY_AUTH);
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  sessionStorage.removeItem(STORAGE_KEYS.SESSION);
}

function saveSessionRef(userId: string, rememberSession: boolean) {
  clearStoredSession();
  const payload = JSON.stringify({ userId, issuedAt: Date.now() });
  if (rememberSession) {
    localStorage.setItem(STORAGE_KEYS.SESSION, payload);
  } else {
    sessionStorage.setItem(STORAGE_KEYS.SESSION, payload);
  }
}

function readSessionUserId(): string | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION) || localStorage.getItem(STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return typeof parsed?.userId === 'string' ? parsed.userId : null;
  } catch {
    return null;
  }
}

function safeReadStorage<T>(key: string, fallback: T): T {
  const saved = localStorage.getItem(key);
  if (!saved) return fallback;
  try {
    return JSON.parse(saved) as T;
  } catch {
    return fallback;
  }
}

function parseLegacyTimestampToIso(rawTs: string, indexOffset = 0): string {
  const trimmed = (rawTs || '').trim();
  const now = new Date();
  if (!trimmed || trimmed.toLowerCase() === 'just now') {
    return new Date(now.getTime() - indexOffset * 60_000).toISOString();
  }
  const timeMatch = trimmed.match(/^(today|yesterday)\s*,\s*(\d{1,2}):(\d{2})(?:\s*(am|pm))?/i);
  if (timeMatch) {
    const dayOffset = timeMatch[1].toLowerCase() === 'yesterday' ? -1 : 0;
    let hours = Number(timeMatch[2]);
    const minutes = Number(timeMatch[3]);
    const meridiem = (timeMatch[4] || '').toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + dayOffset,
      hours,
      minutes,
      0
    );
    return candidate.toISOString();
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString();
  }
  return new Date(now.getTime() - indexOffset * 60_000).toISOString();
}

function normalizeActivities(items: ProjectActivity[]): ProjectActivity[] {
  return items.map((act, idx) => {
    if (act.createdAt && !Number.isNaN(Date.parse(act.createdAt))) {
      return act;
    }
    const createdAt = parseLegacyTimestampToIso(act.timestamp, idx + 1);
    const parsed = new Date(createdAt);
    const formattedTime = parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return {
      ...act,
      createdAt,
      timestamp: formattedTime
    };
  });
}

function createActivityStamp() {
  const now = new Date();
  return {
    id: `act_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now.toISOString(),
    timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const accessTokenRef = React.useRef<string | null>(null);

  const isBackendMode = Boolean(API_BASE_URL);
  const [isDataLoading, setIsDataLoading] = useState<boolean>(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dashboardMetrics, setDashboardMetrics] = useState<DashboardSummary | null>(null);

  const [users, setUsers] = useState<User[]>(() => {
    if (API_BASE_URL) return [];
    const saved = localStorage.getItem(STORAGE_KEYS.USERS);
    if (saved) {
      try {
        const parsed: User[] = JSON.parse(saved);
        const hydrated = parsed.map(u => {
          const init = initialUsers.find(iu => iu.id === u.id);
          const resolvedPassword =
            u.id === 'user_raju' && u.password === 'Raju@Quik2026!'
              ? init?.password
              : u.password || init?.password;
          const resolvedEmail =
            (u.id === 'user_raju' && u.email?.toLowerCase() === 'rajumore@gmail.com') ||
            (u.id === 'user_imran' && u.email?.toLowerCase() === 'imrankhan@gmail.com')
              ? init?.email || u.email
              : u.email;
          return {
            ...u,
            email: resolvedEmail,
            password: resolvedPassword
          };
        });
        const missingInitial = initialUsers.filter(
          iu => !hydrated.some(u => u.id === iu.id || u.email.toLowerCase() === iu.email.toLowerCase())
        );
        return [...hydrated, ...missingInitial];
      } catch {
        return initialUsers;
      }
    }
    return initialUsers;
  });

  const [projects, setProjects] = useState<Project[]>(() =>
    API_BASE_URL ? [] : safeReadStorage<Project[]>(STORAGE_KEYS.PROJECTS, initialProjects)
  );

  const [clients, setClients] = useState<Client[]>(() =>
    API_BASE_URL ? [] : safeReadStorage<Client[]>(STORAGE_KEYS.CLIENTS, initialClients)
  );

  const [timesheets, setTimesheets] = useState<TimesheetEntry[]>(() =>
    API_BASE_URL ? [] : safeReadStorage<TimesheetEntry[]>(STORAGE_KEYS.TIMESHEETS, initialTimesheets)
  );

  const [activities, setActivities] = useState<ProjectActivity[]>(() => {
    if (API_BASE_URL) return [];
    const stored = safeReadStorage<ProjectActivity[]>(STORAGE_KEYS.ACTIVITIES, initialActivities);
    const hydrated = normalizeActivities(stored);
    const missingProjectSeeds = initialActivities.filter(
      seed => !hydrated.some(existing => existing.projectId === seed.projectId)
    );
    return missingProjectSeeds.length > 0 ? [...hydrated, ...missingProjectSeeds] : hydrated;
  });

  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() =>
    API_BASE_URL ? [] : safeReadStorage<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, initialAttendance)
  );

  const [leaves, setLeaves] = useState<LeaveApplication[]>(() =>
    API_BASE_URL ? [] : safeReadStorage<LeaveApplication[]>(STORAGE_KEYS.LEAVES, initialLeaves)
  );

  // Always start unauthenticated unless a valid active session is verified
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(() => Boolean(API_BASE_URL));
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    // Clean up any legacy raw user storage containing sensitive fields
    localStorage.removeItem(STORAGE_KEYS.LEGACY_AUTH);
    if (API_BASE_URL) {
      return null;
    }
    const sessionUserId = readSessionUserId();
    if (!sessionUserId) return null;
    const matched = users.find(u => u.id === sessionUserId && u.status === 'Active');
    if (!matched) {
      clearStoredSession();
      return null;
    }
    return sanitizeUser(matched);
  });

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(() =>
    API_BASE_URL ? null : 'proj_qlik'
  );
  const [currentTab, setCurrentTab] = useState<string>('Overview');

  // Notifications state (sourced exclusively from FastAPI / SQL Server when configured)
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isNotificationsLoading, setIsNotificationsLoading] = useState<boolean>(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);

  // Verify backend session on mount / refresh when FastAPI API base URL is configured
  useEffect(() => {
    if (!API_BASE_URL) return;
    let active = true;

    const restoreBackendSession = async () => {
      try {
        const headers: Record<string, string> = {};
        if (accessTokenRef.current) {
          headers.Authorization = `Bearer ${accessTokenRef.current}`;
        }
        const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
          method: 'GET',
          headers,
          credentials: 'include'
        });
        if (!response.ok) {
          if (active) {
            clearStoredSession();
            setCurrentUser(null);
          }
          return;
        }
        const data = await response.json();
        const rawUser = (data?.user ?? data) as Record<string, unknown>;
        if (active && rawUser && (rawUser.id || rawUser.email)) {
          setCurrentUser(sanitizeUser(normalizeBackendUser(rawUser)));
        }
      } catch {
        if (active) {
          setCurrentUser(null);
        }
      } finally {
        if (active) {
          setIsAuthLoading(false);
        }
      }
    };

    restoreBackendSession();
    return () => {
      active = false;
    };
  }, []);

  const buildAuthHeaders = useCallback((withJson = false): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (withJson) {
      headers['Content-Type'] = 'application/json';
    }
    if (accessTokenRef.current) {
      headers.Authorization = `Bearer ${accessTokenRef.current}`;
    }
    return headers;
  }, []);

  // Load employees, clients, projects, and dashboard summary from FastAPI / SQL Server
  const refreshWorkspaceData = useCallback(async () => {
    if (!API_BASE_URL || !currentUser) return;
    setIsDataLoading(true);
    setDataError(null);

    const headers = buildAuthHeaders();
    try {
      for (const endpoint of ['/api/employees', '/api/users']) {
        try {
          const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: 'GET',
            headers,
            credentials: 'include'
          });
          if (!response.ok) continue;
          const payload = await response.json();
          const list = Array.isArray(payload) ? payload : payload?.users ?? payload?.employees ?? payload?.items;
          if (Array.isArray(list)) {
            setUsers(list.map((item: Record<string, unknown>) => normalizeBackendUser(item)));
          }
          break;
        } catch {
          // Try next endpoint
        }
      }

      const [clientRes, projRes, dashRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/clients`, { method: 'GET', headers, credentials: 'include' }),
        fetch(`${API_BASE_URL}/api/projects`, { method: 'GET', headers, credentials: 'include' }),
        fetch(`${API_BASE_URL}/api/dashboard`, { method: 'GET', headers, credentials: 'include' })
      ]);

      if (clientRes.ok) {
        const payload = await clientRes.json();
        const list = Array.isArray(payload) ? payload : payload?.clients ?? payload?.items;
        if (Array.isArray(list)) {
          setClients(
            list.map((c: Record<string, unknown>) => ({
              id: String(c.id ?? c.client_id ?? c.CompanyCode ?? ''),
              name: String(c.name ?? c.client_name ?? c.CompanyText ?? ''),
              industry: c.industry ? String(c.industry) : undefined,
              contactPerson: c.contactPerson ? String(c.contactPerson) : undefined,
              email: c.email ? String(c.email) : undefined,
              phone: c.phone ? String(c.phone) : undefined,
              status: String(c.status ?? 'Active').toLowerCase() === 'inactive' ? 'Inactive' : 'Active'
            }))
          );
        }
      }

      if (projRes.ok) {
        const payload = await projRes.json();
        const list = Array.isArray(payload) ? payload : payload?.projects ?? payload?.items;
        if (Array.isArray(list)) {
          const loadedProjects = (list as Project[]).map(hydrateProjectJiraMeta);
          setProjects(loadedProjects);
          setSelectedProjectId(prev =>
            prev && loadedProjects.some(p => p.id === prev)
              ? prev
              : loadedProjects[0]?.id || null
          );
        }
      } else {
        const errPayload = await projRes.json().catch(() => ({}));
        setDataError(errPayload?.detail || errPayload?.message || 'Unable to load projects from server.');
      }

      if (dashRes.ok) {
        const dashPayload = (await dashRes.json()) as DashboardSummary;
        setDashboardMetrics(dashPayload);
      }
    } catch {
      setDataError('Unable to reach FastAPI backend server. Verify the backend is running.');
    } finally {
      setIsDataLoading(false);
    }
  }, [currentUser?.id, buildAuthHeaders]);

  useEffect(() => {
    if (!API_BASE_URL || !currentUser) return;
    refreshWorkspaceData();
  }, [currentUser?.id, refreshWorkspaceData]);

  // Fetch notifications exclusively from backend for the logged-in user
  const refreshNotifications = useCallback(async () => {
    if (!API_BASE_URL || !currentUser) {
      setNotifications([]);
      return;
    }

    setIsNotificationsLoading(true);
    setNotificationError(null);
    try {
      const headers: Record<string, string> = {};
      if (accessTokenRef.current) {
        headers.Authorization = `Bearer ${accessTokenRef.current}`;
      }
      const response = await fetch(`${API_BASE_URL}/api/notifications`, {
        method: 'GET',
        headers,
        credentials: 'include'
      });
      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        setNotificationError(
          errPayload?.detail || errPayload?.message || 'Unable to load notifications from server.'
        );
        return;
      }
      const payload = await response.json();
      const rawList = Array.isArray(payload) ? payload : payload?.notifications ?? payload?.items ?? [];
      if (Array.isArray(rawList)) {
        const normalized = rawList
          .map((item: Record<string, unknown>) => normalizeBackendNotification(item))
          .filter(n => n.id && (!n.recipientId || n.recipientId === currentUser.id));
        setNotifications(normalized);
      }
    } catch {
      setNotificationError('Unable to reach notification service.');
    } finally {
      setIsNotificationsLoading(false);
    }
  }, [currentUser?.id]);

  // Real-time notifications via WebSocket (when supported) with automatic polling fallback
  useEffect(() => {
    if (!API_BASE_URL || !currentUser) {
      setNotifications([]);
      setNotificationError(null);
      return;
    }

    refreshNotifications();

    let ws: WebSocket | null = null;
    try {
      const wsBase = API_BASE_URL.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
      ws = new WebSocket(`${wsBase}/ws/notifications`);
      ws.onopen = () => {
        if (accessTokenRef.current && ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'auth', token: accessTokenRef.current }));
        }
      };
      ws.onmessage = event => {
        try {
          const parsed = JSON.parse(event.data) as Record<string, unknown>;
          const rawItem = (parsed?.notification ?? parsed?.data ?? parsed) as Record<string, unknown>;
          if (!rawItem || (!rawItem.id && !rawItem.notification_id)) return;
          const incoming = normalizeBackendNotification(rawItem);
          if (incoming.recipientId && incoming.recipientId !== currentUser.id) return;
          setNotifications(prev => {
            if (prev.some(existing => existing.id === incoming.id)) {
              return prev.map(existing => (existing.id === incoming.id ? incoming : existing));
            }
            return [incoming, ...prev];
          });
        } catch {
          // Ignore malformed keepalive frames
        }
      };
    } catch {
      // Fallback to polling when WebSocket is unavailable
    }

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshNotifications();
      }
    }, 30000);

    return () => {
      window.clearInterval(pollInterval);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [currentUser?.id, refreshNotifications]);

  // Persistence effects (standalone browser mode only — never write backend records to localStorage)
  useEffect(() => {
    if (API_BASE_URL) return;
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    if (API_BASE_URL) return;
    localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    if (API_BASE_URL) return;
    localStorage.setItem(STORAGE_KEYS.CLIENTS, JSON.stringify(clients));
  }, [clients]);

  useEffect(() => {
    if (API_BASE_URL) return;
    localStorage.setItem(STORAGE_KEYS.TIMESHEETS, JSON.stringify(timesheets));
  }, [timesheets]);

  useEffect(() => {
    if (API_BASE_URL) return;
    localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(activities));
  }, [activities]);

  useEffect(() => {
    if (API_BASE_URL) return;
    localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(attendance));
  }, [attendance]);

  useEffect(() => {
    if (API_BASE_URL) return;
    localStorage.setItem(STORAGE_KEYS.LEAVES, JSON.stringify(leaves));
  }, [leaves]);

  // Cross-tab real-time state synchronization for dashboard metrics
  useEffect(() => {
    const handleStorageSync = (e: StorageEvent) => {
      if (!e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (!Array.isArray(parsed)) return;
        switch (e.key) {
          case STORAGE_KEYS.PROJECTS:
            setProjects(parsed as Project[]);
            break;
          case STORAGE_KEYS.CLIENTS:
            setClients(parsed as Client[]);
            break;
          case STORAGE_KEYS.TIMESHEETS:
            setTimesheets(parsed as TimesheetEntry[]);
            break;
          case STORAGE_KEYS.ACTIVITIES:
            setActivities(normalizeActivities(parsed as ProjectActivity[]));
            break;
          case STORAGE_KEYS.ATTENDANCE:
            setAttendance(parsed as AttendanceRecord[]);
            break;
          case STORAGE_KEYS.LEAVES:
            setLeaves(parsed as LeaveApplication[]);
            break;
          default:
            break;
        }
      } catch {
        // Ignore malformed storage payloads
      }
    };

    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  // Auth functions
  const login = async (
    identifier: string,
    password: string,
    rememberSession = true
  ): Promise<LoginResult> => {
    const cleanIdentifier = identifier.trim();
    const cleanLower = cleanIdentifier.toLowerCase();

    if (!cleanIdentifier || !password) {
      return {
        success: false,
        error: 'Please enter both your registered email/username and password.'
      };
    }

    if (API_BASE_URL) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            email: cleanIdentifier,
            username: cleanIdentifier,
            password,
            remember_me: rememberSession
          })
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          return {
            success: false,
            error: data?.detail || data?.message || 'Invalid username/email or password.'
          };
        }

        if (typeof data?.access_token === 'string' && data.access_token) {
          accessTokenRef.current = data.access_token;
        }

        const rawUser = (data?.user ?? data) as Record<string, unknown>;
        if (!rawUser || (!rawUser.id && !rawUser.email)) {
          return {
            success: false,
            error: 'Authentication succeeded but user profile could not be loaded.'
          };
        }

        const authenticatedUser = sanitizeUser(normalizeBackendUser(rawUser));
        setCurrentUser(authenticatedUser);
        return { success: true, user: authenticatedUser };
      } catch {
        return {
          success: false,
          error: 'Unable to reach authentication server. Please verify the backend service is running.'
        };
      }
    }

    const matchedUser = users.find(
      u => u.email.toLowerCase() === cleanLower || u.name.toLowerCase() === cleanLower
    );

    if (!matchedUser) {
      return {
        success: false,
        error: `No account registered with "${cleanIdentifier}". Please verify your credentials.`
      };
    }

    if (matchedUser.status === 'Inactive') {
      return {
        success: false,
        error: 'Your account is currently inactive. Please contact your System Administrator.'
      };
    }

    if (!matchedUser.password || password !== matchedUser.password) {
      return {
        success: false,
        error: 'Incorrect password. Please enter the correct password for your account.'
      };
    }

    const safeUser = sanitizeUser(matchedUser);
    saveSessionRef(safeUser.id, rememberSession);
    setCurrentUser(safeUser);
    return { success: true, user: safeUser };
  };

  const register = async (data: RegisterData): Promise<LoginResult> => {
    const cleanEmail = data.email.trim().toLowerCase();

    if (API_BASE_URL) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: data.name.trim(),
            email: data.email.trim(),
            password: data.password,
            title: data.title.trim(),
            department: data.department.trim()
          })
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          return {
            success: false,
            error: payload?.detail || payload?.message || 'Registration failed.'
          };
        }
        if (typeof payload?.access_token === 'string' && payload.access_token) {
          accessTokenRef.current = payload.access_token;
        }
        const rawUser = (payload?.user ?? payload) as Record<string, unknown>;
        const authenticatedUser = sanitizeUser(normalizeBackendUser(rawUser));
        setCurrentUser(authenticatedUser);
        return { success: true, user: authenticatedUser };
      } catch {
        return {
          success: false,
          error: 'Unable to reach authentication server for registration.'
        };
      }
    }

    if (users.some(u => u.email.toLowerCase() === cleanEmail)) {
      return {
        success: false,
        error: 'An account with this email address already exists. Please sign in instead.'
      };
    }

    if (!data.password || data.password.length < 6) {
      return {
        success: false,
        error: 'Password must be at least 6 characters in length.'
      };
    }

    const newUser: User = {
      id: `user_${Date.now()}`,
      name: data.name.trim(),
      email: data.email.trim(),
      password: data.password,
      role: 'EMPLOYEE',
      title: data.title.trim() || 'Team Member',
      department: data.department.trim() || 'Engineering',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      status: 'Active',
      phone: data.phone || '+1 (555) 000-0000',
      joinDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    };

    const safeUser = sanitizeUser(newUser);
    setUsers(prev => [newUser, ...prev]);
    saveSessionRef(safeUser.id, true);
    setCurrentUser(safeUser);

    const newAttRecord: AttendanceRecord = {
      id: `att_${Date.now()}`,
      userId: newUser.id,
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      day: new Date().toLocaleDateString('en-US', { weekday: 'long' }),
      punchIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      punchOut: '--:--',
      breakDuration: '0 mins',
      workingHours: 'Just started',
      status: 'Present'
    };
    setAttendance(prev => [newAttRecord, ...prev]);

    return { success: true, user: safeUser };
  };

  const changePassword = async (
    userId: string,
    currentPass: string,
    newPass: string
  ): Promise<LoginResult> => {
    if (API_BASE_URL) {
      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/change-password`, {
          method: 'POST',
          headers: buildAuthHeaders(true),
          credentials: 'include',
          body: JSON.stringify({ current_password: currentPass, new_password: newPass })
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          return {
            success: false,
            error: payload?.detail || payload?.message || 'Unable to change password.'
          };
        }
        return { success: true };
      } catch {
        return { success: false, error: 'Unable to reach authentication server.' };
      }
    }

    const targetUser = users.find(u => u.id === userId);
    if (!targetUser) return { success: false, error: 'User not found' };

    if (targetUser.password && targetUser.password !== currentPass) {
      return { success: false, error: 'Current password does not match.' };
    }

    if (!newPass || newPass.length < 6) {
      return { success: false, error: 'New password must be at least 6 characters long.' };
    }

    const updated = { ...targetUser, password: newPass };
    setUsers(prev => prev.map(u => (u.id === userId ? updated : u)));
    if (currentUser?.id === userId) {
      setCurrentUser(sanitizeUser(updated));
    }
    return { success: true };
  };

  const logout = () => {
    if (API_BASE_URL) {
      const headers: Record<string, string> = {};
      if (accessTokenRef.current) {
        headers.Authorization = `Bearer ${accessTokenRef.current}`;
      }
      fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        headers,
        credentials: 'include'
      }).catch(() => {});
    }
    accessTokenRef.current = null;
    clearStoredSession();
    setSelectedProjectId(null);
    setCurrentTab('Overview');
    setNotifications([]);
    setNotificationError(null);
    setCurrentUser(null);
  };

  const unreadNotificationCount = notifications.filter(n => !n.isRead).length;

  const markNotificationAsRead = async (id: string) => {
    if (!API_BASE_URL || !currentUser || !id) return;
    const headers: Record<string, string> = {};
    if (accessTokenRef.current) {
      headers.Authorization = `Bearer ${accessTokenRef.current}`;
    }
    const response = await fetch(`${API_BASE_URL}/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
      headers,
      credentials: 'include'
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setNotificationError(payload?.detail || payload?.message || 'Failed to mark notification as read.');
      return;
    }
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllNotificationsAsRead = async () => {
    if (!API_BASE_URL || !currentUser) return;
    const headers: Record<string, string> = {};
    if (accessTokenRef.current) {
      headers.Authorization = `Bearer ${accessTokenRef.current}`;
    }
    const response = await fetch(`${API_BASE_URL}/api/notifications/read-all`, {
      method: 'PATCH',
      headers,
      credentials: 'include'
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setNotificationError(payload?.detail || payload?.message || 'Failed to mark all notifications as read.');
      return;
    }
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const deleteNotification = async (id: string) => {
    if (!API_BASE_URL || !currentUser || !id) return;
    const headers: Record<string, string> = {};
    if (accessTokenRef.current) {
      headers.Authorization = `Bearer ${accessTokenRef.current}`;
    }
    const response = await fetch(`${API_BASE_URL}/api/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
      credentials: 'include'
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setNotificationError(payload?.detail || payload?.message || 'Failed to delete notification.');
      return;
    }
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  // RBAC Permission checks
  const canCreateProject = currentUser?.role === 'ADMIN';
  const canDeleteProject = currentUser?.role === 'ADMIN';
  const canManageUsers = currentUser?.role === 'ADMIN';
  const canApproveTimesheets = currentUser?.role === 'ADMIN' || currentUser?.role === 'PROJECT_MANAGER';

  const searchGlobal = useCallback(
    async (query: string): Promise<GlobalSearchResults> => {
      const q = query.trim();
      if (!q) {
        return { projects: [], clients: [], employees: [], milestones: [], tasks: [] };
      }
      if (API_BASE_URL) {
        try {
          const res = await fetch(
            `${API_BASE_URL}/api/search?q=${encodeURIComponent(q)}`,
            { method: 'GET', headers: buildAuthHeaders(), credentials: 'include' }
          );
          if (res.ok) {
            return (await res.json()) as GlobalSearchResults;
          }
        } catch {
          // Fallback to filtering loaded state if search call temporarily fails
        }
      }

      const lower = q.toLowerCase();
      const role = currentUser?.role || 'EMPLOYEE';
      const accessible = projects.filter(p => {
        if (role === 'ADMIN') return true;
        if (role === 'PROJECT_MANAGER') {
          return (
            p.projectManagerId === currentUser?.id ||
            p.teamMembers.some(m => m.employeeId === currentUser?.id)
          );
        }
        return p.teamMembers.some(m => m.employeeId === currentUser?.id);
      });

      return {
        projects: accessible
          .filter(
            p =>
              p.name.toLowerCase().includes(lower) ||
              p.client.toLowerCase().includes(lower) ||
              p.description.toLowerCase().includes(lower)
          )
          .slice(0, 6)
          .map(p => ({ id: p.id, name: p.name, client: p.client, status: p.status })),
        clients: clients
          .filter(c => c.name.toLowerCase().includes(lower))
          .slice(0, 6)
          .map(c => ({ id: c.id, name: c.name, status: c.status })),
        employees: users
          .filter(
            u =>
              u.name.toLowerCase().includes(lower) ||
              u.email.toLowerCase().includes(lower) ||
              u.department.toLowerCase().includes(lower) ||
              u.title.toLowerCase().includes(lower)
          )
          .slice(0, 6)
          .map(u => ({
            id: u.id,
            name: u.name,
            email: u.email,
            title: u.title,
            department: u.department
          })),
        milestones: accessible
          .flatMap(p =>
            p.milestones
              .filter(m => m.name.toLowerCase().includes(lower))
              .map(m => ({
                id: m.id,
                name: m.name,
                projectId: p.id,
                projectName: p.name,
                dueDate: m.dueDate
              }))
          )
          .slice(0, 6),
        tasks: accessible
          .flatMap(p =>
            p.tasks
              .filter(
                t =>
                  t.name.toLowerCase().includes(lower) ||
                  t.assignedToName.toLowerCase().includes(lower)
              )
              .map(t => ({
                id: t.id,
                name: t.name,
                projectId: p.id,
                projectName: p.name,
                status: t.status,
                assignee: t.assignedToName
              }))
          )
          .slice(0, 6)
      };
    },
    [projects, clients, users, currentUser?.id, currentUser?.role, buildAuthHeaders]
  );

  const appendActivity = useCallback(
    (
      projectId: string,
      actionType: ProjectActivity['actionType'],
      description: string,
      targetRef?: string
    ) => {
      if (!currentUser) return;
      const stamp = createActivityStamp();
      const newAct: ProjectActivity = {
        id: stamp.id,
        projectId,
        userId: currentUser.id,
        userName: currentUser.name,
        userAvatar: currentUser.avatar,
        userRole: currentUser.title,
        actionType,
        description,
        targetRef,
        timestamp: stamp.timestamp,
        createdAt: stamp.createdAt
      };
      setActivities(prev => [newAct, ...prev]);
    },
    [currentUser]
  );

  // Project operations
  const createProject = async (projectData: Omit<Project, 'id'> & { id?: string }): Promise<Project> => {
    let resolvedProjectId = projectData.id || `proj_${Date.now()}`;
    let resolvedTeamMembers = projectData.teamMembers || [];
    let resolvedMilestones = projectData.milestones || [];
    let resolvedTasks = projectData.tasks || [];

    if (API_BASE_URL) {
      const response = await fetch(`${API_BASE_URL}/api/projects`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify(projectData)
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          payload?.detail || payload?.message || 'Failed to save project to the server.'
        );
      }

      const serverProject = (payload?.project ?? payload) as Record<string, unknown>;
      const dbProjectId = String(serverProject?.id ?? serverProject?.project_id ?? '');
      if (!dbProjectId) {
        throw new Error('Server did not return a valid database Project ID.');
      }

      await refreshWorkspaceData();
      refreshNotifications();
      return serverProject as unknown as Project;
    }

    const newProject: Project = {
      ...projectData,
      id: resolvedProjectId,
      teamMembers: resolvedTeamMembers,
      milestones: resolvedMilestones.map(m => ({
        ...m,
        projectId: resolvedProjectId
      })),
      tasks: resolvedTasks.map(t => ({
        ...t,
        projectId: resolvedProjectId
      }))
    };

    if (projectData.client && !clients.some(c => c.name.toLowerCase() === projectData.client.toLowerCase())) {
      const newClient: Client = {
        id: `client_${Date.now()}`,
        name: projectData.client,
        status: 'Active'
      };
      setClients(prev => [...prev, newClient]);
    }

    setProjects(prev => [newProject, ...prev]);

    appendActivity(
      newProject.id,
      'Status Change',
      `created project "${newProject.name}"${newProject.client ? ` for ${newProject.client}` : ''}`,
      newProject.name
    );

    return newProject;
  };

  const applyServerProjectUpdate = (updatedProject: Project) => {
    const hydrated = hydrateProjectJiraMeta(updatedProject);
    setProjects(prev => prev.map(p => (p.id === hydrated.id ? hydrated : p)));
  };

  const updateProject = async (id: string, updates: Partial<Project>) => {
    if (API_BASE_URL) {
      const response = await fetch(`${API_BASE_URL}/api/projects/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify(updates)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to update project.');
      }
      if (payload?.project) {
        applyServerProjectUpdate(payload.project as Project);
      }
      await refreshWorkspaceData();
      return;
    }
    const existingProj = projects.find(p => p.id === id);
    setProjects(prev => prev.map(p => (p.id === id ? { ...p, ...updates } : p)));
    if (existingProj) {
      if (updates.documents) {
        const prevIds = new Set((existingProj.documents || []).map(d => d.id));
        const addedDoc = updates.documents.find(d => !prevIds.has(d.id));
        if (addedDoc) {
          appendActivity(id, 'Document', `uploaded document ${addedDoc.name}`, addedDoc.name);
        } else {
          appendActivity(id, 'Document', 'updated project documents');
        }
      } else if (updates.status && updates.status !== existingProj.status) {
        appendActivity(
          id,
          'Status Change',
          `changed project status from ${existingProj.status} to ${updates.status}`,
          existingProj.name
        );
      } else {
        appendActivity(id, 'Status Change', `updated project details for ${updates.name || existingProj.name}`, existingProj.name);
      }
    }
  };

  const deleteProject = async (id: string) => {
    if (API_BASE_URL) {
      const response = await fetch(`${API_BASE_URL}/api/projects/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
        credentials: 'include'
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to delete project.');
      }
      setProjects(prev => prev.filter(p => p.id !== id));
      if (selectedProjectId === id) {
        setSelectedProjectId(null);
      }
      await refreshWorkspaceData();
      return;
    }
    setProjects(prev => prev.filter(p => p.id !== id));
    if (selectedProjectId === id) {
      setSelectedProjectId(null);
    }
  };

  // Team Management operations
  const addProjectMember = async (projectId: string, member: TeamMemberAssignment) => {
    if (API_BASE_URL) {
      const response = await fetch(`${API_BASE_URL}/api/projects/${encodeURIComponent(projectId)}/team`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify(member)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to add team member.');
      }
      if (payload?.project) applyServerProjectUpdate(payload.project as Project);
      refreshNotifications();
      return;
    }

    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;
        const dup = p.teamMembers.some(
          m =>
            (member.employeeId && m.employeeId === member.employeeId) ||
            m.name.trim().toLowerCase() === member.name.trim().toLowerCase()
        );
        if (dup) return p;
        return { ...p, teamMembers: [...p.teamMembers, member] };
      })
    );
    appendActivity(
      projectId,
      'Status Change',
      `assigned ${member.name} as ${member.role} (${member.allocationPercentage}%)`,
      member.name
    );
  };

  const updateProjectMember = async (
    projectId: string,
    employeeId: string,
    updates: { role?: string; allocationPercentage?: number }
  ) => {
    if (API_BASE_URL) {
      const response = await fetch(
        `${API_BASE_URL}/api/projects/${encodeURIComponent(projectId)}/team/${encodeURIComponent(employeeId)}`,
        {
          method: 'PATCH',
          headers: buildAuthHeaders(true),
          credentials: 'include',
          body: JSON.stringify(updates)
        }
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to update team member.');
      }
      if (payload?.project) applyServerProjectUpdate(payload.project as Project);
      return;
    }

    const existingMember = projects
      .find(p => p.id === projectId)
      ?.teamMembers.find(m => m.employeeId === employeeId);
    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          teamMembers: p.teamMembers.map(m =>
            m.employeeId === employeeId ? { ...m, ...updates } : m
          )
        };
      })
    );
    if (existingMember) {
      appendActivity(
        projectId,
        'Status Change',
        `updated ${existingMember.name}'s team assignment (${updates.role || existingMember.role}, ${updates.allocationPercentage ?? existingMember.allocationPercentage}%)`,
        existingMember.name
      );
    }
  };

  const removeProjectMember = async (projectId: string, employeeId: string) => {
    if (API_BASE_URL) {
      const response = await fetch(
        `${API_BASE_URL}/api/projects/${encodeURIComponent(projectId)}/team/${encodeURIComponent(employeeId)}`,
        {
          method: 'DELETE',
          headers: buildAuthHeaders(),
          credentials: 'include'
        }
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to remove team member.');
      }
      if (payload?.project) applyServerProjectUpdate(payload.project as Project);
      refreshNotifications();
      return;
    }

    const removedMember = projects
      .find(p => p.id === projectId)
      ?.teamMembers.find(m => m.employeeId === employeeId);
    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          teamMembers: p.teamMembers.filter(m => m.employeeId !== employeeId)
        };
      })
    );
    if (removedMember) {
      appendActivity(
        projectId,
        'Status Change',
        `removed ${removedMember.name} from the project team`,
        removedMember.name
      );
    }
  };

  // Milestone operations
  const addMilestone = async (
    projectId: string,
    milestone: {
      name: string;
      dueDate: string;
      description?: string;
      startDate?: string;
      ownerId?: string;
      ownerName?: string;
    }
  ) => {
    if (API_BASE_URL) {
      const response = await fetch(
        `${API_BASE_URL}/api/projects/${encodeURIComponent(projectId)}/milestones`,
        {
          method: 'POST',
          headers: buildAuthHeaders(true),
          credentials: 'include',
          body: JSON.stringify(milestone)
        }
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to add milestone.');
      }
      if (payload?.project) applyServerProjectUpdate(payload.project as Project);
      return;
    }

    const targetProjMs = projects.find(p => p.id === projectId);
    const nextMsNumber = `M${(targetProjMs?.milestones.length ?? 0) + 1}`;
    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;
        const nextMs: Milestone = {
          id: `ms_${Date.now()}`,
          projectId,
          milestoneNumber: `M${p.milestones.length + 1}`,
          name: milestone.name,
          description: milestone.description || 'Milestone delivery checkpoint',
          startDate: milestone.startDate || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
          dueDate: milestone.dueDate,
          status: 'Not Started',
          progress: 0,
          ownerId: milestone.ownerId || currentUser?.id,
          ownerName: milestone.ownerName || currentUser?.name
        };
        return { ...p, milestones: [...p.milestones, nextMs] };
      })
    );
    appendActivity(
      projectId,
      'Milestone',
      `created milestone ${nextMsNumber} "${milestone.name}" (due ${milestone.dueDate})`,
      nextMsNumber
    );
  };

  const updateMilestone = async (
    projectId: string,
    milestoneId: string,
    updates: Partial<Milestone>
  ) => {
    if (API_BASE_URL) {
      const response = await fetch(
        `${API_BASE_URL}/api/milestones/${encodeURIComponent(milestoneId)}`,
        {
          method: 'PATCH',
          headers: buildAuthHeaders(true),
          credentials: 'include',
          body: JSON.stringify(updates)
        }
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to update milestone.');
      }
      if (payload?.project) applyServerProjectUpdate(payload.project as Project);
      return;
    }

    const existingMs = projects
      .find(p => p.id === projectId)
      ?.milestones.find(m => m.id === milestoneId);
    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          milestones: p.milestones.map(m => (m.id === milestoneId ? { ...m, ...updates } : m))
        };
      })
    );
    if (existingMs) {
      const ref = existingMs.milestoneNumber || existingMs.name;
      const desc = updates.status
        ? `updated milestone ${ref} ${existingMs.name} status to ${updates.status}`
        : `updated milestone ${ref} ${existingMs.name}`;
      appendActivity(projectId, 'Milestone', desc, ref);
    }
  };

  const deleteMilestone = async (projectId: string, milestoneId: string) => {
    if (API_BASE_URL) {
      const response = await fetch(
        `${API_BASE_URL}/api/milestones/${encodeURIComponent(milestoneId)}`,
        {
          method: 'DELETE',
          headers: buildAuthHeaders(),
          credentials: 'include'
        }
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to delete milestone.');
      }
      if (payload?.project) applyServerProjectUpdate(payload.project as Project);
      return;
    }

    const deletedMs = projects
      .find(p => p.id === projectId)
      ?.milestones.find(m => m.id === milestoneId);
    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          milestones: p.milestones.filter(m => m.id !== milestoneId),
          tasks: p.tasks.filter(t => t.milestoneId !== milestoneId)
        };
      })
    );
    if (deletedMs) {
      appendActivity(
        projectId,
        'Milestone',
        `removed milestone ${deletedMs.milestoneNumber || ''} ${deletedMs.name}`.trim(),
        deletedMs.milestoneNumber || deletedMs.name
      );
    }
  };

  // Task operations
  const updateTask = async (projectId: string, taskId: string, updates: Partial<Task>) => {
    if (API_BASE_URL) {
      const response = await fetch(`${API_BASE_URL}/api/tasks/${encodeURIComponent(taskId)}`, {
        method: 'PATCH',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify(updates)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to update task.');
      }
      const metaMap = readJiraMetaMap();
      const metaKey = `${projectId}:${taskId}`;
      if (metaMap[metaKey]) {
        metaMap[metaKey] = {
          ...metaMap[metaKey],
          ...(updates.issueType ? { issueType: updates.issueType } : {}),
          ...(updates.priority ? { priority: updates.priority } : {}),
          ...(updates.sprint !== undefined ? { sprint: updates.sprint } : {}),
          ...(updates.description !== undefined ? { description: updates.description } : {}),
          ...(updates.labels ? { labels: updates.labels } : {}),
          ...(updates.subtasks ? { subtasks: updates.subtasks } : {}),
          ...(updates.comments ? { comments: updates.comments } : {}),
          updatedAt: new Date().toISOString()
        };
        writeJiraMetaMap(metaMap);
      }
      if (payload?.project) applyServerProjectUpdate(payload.project as Project);
      refreshNotifications();
      return;
    }

    const existingTask = projects
      .find(proj => proj.id === projectId)
      ?.tasks.find(t => t.id === taskId);
    setProjects(prev =>
      prev.map(proj => {
        if (proj.id !== projectId) return proj;
        const updatedTasks = proj.tasks.map(t => (t.id === taskId ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t));
        const totalProgress =
          updatedTasks.length > 0
            ? Math.round(updatedTasks.reduce((acc, curr) => acc + curr.progress, 0) / updatedTasks.length)
            : proj.progress;
        return { ...proj, tasks: updatedTasks, progress: totalProgress };
      })
    );
    if (existingTask) {
      if (updates.status && updates.status !== existingTask.status) {
        appendActivity(
          projectId,
          'Status Change',
          `updated the status of ${taskId} ${existingTask.name} to ${updates.status}`,
          taskId
        );
      } else if (typeof updates.progress === 'number' && updates.progress !== existingTask.progress) {
        appendActivity(
          projectId,
          'Progress Update',
          `updated progress of ${taskId} ${existingTask.name} to ${updates.progress}%`,
          taskId
        );
      } else {
        appendActivity(
          projectId,
          'Task Update',
          `updated task ${taskId} ${updates.name || existingTask.name}`,
          taskId
        );
      }
    }
  };

  const updateTaskStatus = async (
    projectId: string,
    taskId: string,
    newStatus: Task['status'],
    progress?: number
  ) => {
    if (API_BASE_URL) {
      await updateTask(projectId, taskId, { status: newStatus });
      return;
    }

    setProjects(prev =>
      prev.map(proj => {
        if (proj.id !== projectId) return proj;
        const updatedTasks = proj.tasks.map(t => {
          if (t.id !== taskId) return t;
          const newProgress =
            progress !== undefined
              ? progress
              : newStatus === 'Completed'
              ? 100
              : newStatus === 'In Progress'
              ? 50
              : newStatus === 'In Review'
              ? 80
              : newStatus === 'Planned'
              ? 0
              : t.progress;
          return { ...t, status: newStatus, progress: newProgress, updatedAt: new Date().toISOString() };
        });

        const totalProgress =
          updatedTasks.length > 0
            ? Math.round(updatedTasks.reduce((acc, curr) => acc + curr.progress, 0) / updatedTasks.length)
            : proj.progress;

        return { ...proj, tasks: updatedTasks, progress: totalProgress };
      })
    );

    if (currentUser) {
      const targetProj = projects.find(p => p.id === projectId);
      const targetTask = targetProj?.tasks.find(t => t.id === taskId);
      appendActivity(
        projectId,
        'Task Update',
        `updated status of ${taskId} ${targetTask ? targetTask.name : ''} to ${newStatus}`,
        taskId
      );
    }
  };

  const addTask = async (projectId: string, taskData: Omit<Task, 'id'>): Promise<Task | void> => {
    if (API_BASE_URL) {
      const existingTaskIds = new Set(
        (projects.find(p => p.id === projectId)?.tasks || []).map(t => t.id)
      );
      const response = await fetch(
        `${API_BASE_URL}/api/projects/${encodeURIComponent(projectId)}/tasks`,
        {
          method: 'POST',
          headers: buildAuthHeaders(true),
          credentials: 'include',
          body: JSON.stringify({
            name: taskData.name,
            milestoneId: taskData.milestoneId,
            assignedToId: taskData.assignedToId,
            dueDate: taskData.dueDate,
            status: taskData.status
          })
        }
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to create task.');
      }
      let createdTask: Task | undefined;
      if (payload?.project) {
        const serverProject = payload.project as Project;
        const addedCandidates = (serverProject.tasks || []).filter(t => !existingTaskIds.has(t.id));
        createdTask =
          addedCandidates.find(t => t.name.trim() === taskData.name.trim()) ||
          addedCandidates[addedCandidates.length - 1];

        if (createdTask && (taskData.isJiraIssue || taskData.issueType)) {
          const metaMap = readJiraMetaMap();
          metaMap[`${projectId}:${createdTask.id}`] = {
            isJiraIssue: true,
            issueType: taskData.issueType || 'Task',
            priority: taskData.priority,
            sprint: taskData.sprint,
            description: taskData.description,
            reporterName: taskData.reporterName,
            labels: taskData.labels,
            updatedAt: new Date().toISOString(),
            sourceTaskId: taskData.sourceTaskId
          };
          writeJiraMetaMap(metaMap);
        }
        applyServerProjectUpdate(serverProject);
        if (createdTask) {
          const hydratedProj = hydrateProjectJiraMeta(serverProject);
          createdTask = hydratedProj.tasks.find(t => t.id === createdTask!.id) || createdTask;
        }
      }
      refreshNotifications();
      return createdTask;
    }

    const targetProj = projects.find(p => p.id === projectId);
    let generatedId = `TSK-${Math.floor(1000 + Math.random() * 9000)}`;
    if (taskData.isJiraIssue || taskData.issueType) {
      const letters = (targetProj?.name || 'JRA')
        .replace(/[^A-Za-z]/g, '')
        .toUpperCase()
        .slice(0, 3) || 'JRA';
      const existingIds = new Set((targetProj?.tasks || []).map(t => t.id));
      let counter = (targetProj?.tasks || []).filter(t => Boolean(t.isJiraIssue || t.issueType)).length + 101;
      while (existingIds.has(`${letters}-${counter}`)) {
        counter += 1;
      }
      generatedId = `${letters}-${counter}`;
    }

    const newTask: Task = {
      ...taskData,
      id: generatedId,
      updatedAt: new Date().toISOString()
    };

    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;
        return {
          ...p,
          tasks: [newTask, ...p.tasks]
        };
      })
    );

    appendActivity(
      projectId,
      'Task Created',
      taskData.isJiraIssue || taskData.issueType
        ? `created Jira issue ${newTask.id} "${newTask.name}"`
        : `created new task ${newTask.id} "${newTask.name}"`,
      newTask.id
    );
    return newTask;
  };

  const deleteTask = async (projectId: string, taskId: string) => {
    if (API_BASE_URL) {
      const response = await fetch(`${API_BASE_URL}/api/tasks/${encodeURIComponent(taskId)}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
        credentials: 'include'
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to delete task.');
      }
      const metaMap = readJiraMetaMap();
      if (metaMap[`${projectId}:${taskId}`]) {
        delete metaMap[`${projectId}:${taskId}`];
        writeJiraMetaMap(metaMap);
      }
      if (payload?.project) applyServerProjectUpdate(payload.project as Project);
      return;
    }

    const deletedTask = projects.find(p => p.id === projectId)?.tasks.find(t => t.id === taskId);
    setProjects(prev =>
      prev.map(p => {
        if (p.id !== projectId) return p;
        return { ...p, tasks: p.tasks.filter(t => t.id !== taskId) };
      })
    );
    if (deletedTask) {
      appendActivity(projectId, 'Task Update', `deleted task ${taskId} "${deletedTask.name}"`, taskId);
    }
  };

  const addTaskComment = (projectId: string, taskId: string, text: string) => {
    if (!currentUser || !text.trim()) return;

    const stamp = createActivityStamp();
    const newComment = {
      id: `c_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.title,
      userAvatar: currentUser.avatar,
      text: text.trim(),
      timestamp: stamp.timestamp,
      likes: 0
    };

    setProjects(prev => prev.map(p => {
      if (p.id !== projectId) return p;
      return {
        ...p,
        tasks: p.tasks.map(t => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            comments: [...(t.comments || []), newComment]
          };
        })
      };
    }));

    appendActivity(
      projectId,
      'Comment',
      `commented on ${taskId}: "${text.slice(0, 40)}${text.length > 40 ? '...' : ''}"`,
      taskId
    );
  };

  // User management (Admin only)
  const createUser = async (userData: Omit<User, 'id'>): Promise<LoginResult> => {
    if (!currentUser || currentUser.role !== 'ADMIN') {
      return {
        success: false,
        error: 'Only an authorized Administrator can create new accounts.'
      };
    }

    const cleanName = userData.name.trim();
    const cleanEmail = userData.email.trim();
    const cleanEmailLower = cleanEmail.toLowerCase();
    const emailPattern = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

    if (!cleanName) {
      return { success: false, error: 'Full Name is required.' };
    }
    if (!emailPattern.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid official email address.' };
    }
    if (users.some(u => u.email.trim().toLowerCase() === cleanEmailLower)) {
      return {
        success: false,
        error: `An account with email "${cleanEmail}" already exists.`
      };
    }
    if (!userData.password || userData.password.length < 6) {
      return {
        success: false,
        error: 'Password must be at least 6 characters long.'
      };
    }

    if (API_BASE_URL) {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json'
        };
        if (accessTokenRef.current) {
          headers.Authorization = `Bearer ${accessTokenRef.current}`;
        }

        const response = await fetch(`${API_BASE_URL}/api/users`, {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify({
            name: cleanName,
            email: cleanEmail,
            password: userData.password,
            role: userData.role,
            title: userData.title.trim(),
            department: userData.department.trim(),
            status: userData.status || 'Active'
          })
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          return {
            success: false,
            error:
              payload?.detail ||
              payload?.message ||
              'Failed to create account in the database.'
          };
        }

        const rawUser = (payload?.user ?? payload) as Record<string, unknown>;
        const createdUser = sanitizeUser(
          normalizeBackendUser({
            ...rawUser,
            name: rawUser?.name ?? cleanName,
            email: rawUser?.email ?? cleanEmail,
            role: rawUser?.role ?? userData.role,
            title: rawUser?.title ?? userData.title,
            department: rawUser?.department ?? userData.department,
            status: rawUser?.status ?? userData.status
          })
        );

        setUsers(prev => [...prev, createdUser]);
        return { success: true, user: createdUser };
      } catch {
        return {
          success: false,
          error: 'Unable to reach FastAPI backend to store the new account.'
        };
      }
    }

    const newUser: User = {
      ...userData,
      id: `user_${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      password: userData.password,
      status: userData.status || 'Active',
      joinDate:
        userData.joinDate ||
        new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        })
    };
    setUsers(prev => [...prev, newUser]);
    return { success: true, user: sanitizeUser(newUser) };
  };

  const updateUser = (id: string, updates: Partial<User>) => {
    setUsers(prev => prev.map(u => (u.id === id ? { ...u, ...updates } : u)));
    if (currentUser?.id === id) {
      setCurrentUser(prev => (prev ? sanitizeUser({ ...prev, ...updates }) : null));
    }

    if (API_BASE_URL) {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (accessTokenRef.current) {
        headers.Authorization = `Bearer ${accessTokenRef.current}`;
      }
      fetch(`${API_BASE_URL}/api/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        credentials: 'include',
        body: JSON.stringify(updates)
      }).catch(() => {});
    }
  };

  const deleteUser = (id: string) => {
    if (id === currentUser?.id) return;
    setUsers(prev => prev.filter(u => u.id !== id));

    if (API_BASE_URL) {
      const headers: Record<string, string> = {};
      if (accessTokenRef.current) {
        headers.Authorization = `Bearer ${accessTokenRef.current}`;
      }
      fetch(`${API_BASE_URL}/api/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
        credentials: 'include'
      }).catch(() => {});
    }
  };

  const createClient = async (clientData: Omit<Client, 'id'>) => {
    if (API_BASE_URL) {
      const response = await fetch(`${API_BASE_URL}/api/clients`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify(clientData)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to create client.');
      }
      if (payload?.client) {
        setClients(prev => [...prev, payload.client as Client]);
      }
      return;
    }

    const newClient: Client = {
      ...clientData,
      id: `client_${Date.now()}`
    };
    setClients(prev => [...prev, newClient]);
  };

  // Timesheets
  const addTimesheetEntry = (entryData: Omit<TimesheetEntry, 'id'>) => {
    const newEntry: TimesheetEntry = {
      ...entryData,
      id: `ts_${Date.now()}`
    };
    setTimesheets(prev => [newEntry, ...prev]);

    appendActivity(
      newEntry.projectId,
      'Time Log',
      `logged ${newEntry.hours} hrs on ${newEntry.taskName}`,
      newEntry.taskId || newEntry.taskName
    );
  };

  const updateTimesheetEntry = (id: string, updates: Partial<Omit<TimesheetEntry, 'id'>>) => {
    setTimesheets(prev => prev.map(ts => ts.id === id ? { ...ts, ...updates } : ts));
  };

  const deleteTimesheetEntry = (id: string) => {
    setTimesheets(prev => prev.filter(ts => ts.id !== id));
  };

  const updateTimesheetStatus = (id: string, status: TimesheetEntry['status']) => {
    const targetEntry = timesheets.find(ts => ts.id === id);
    setTimesheets(prev => prev.map(ts => ts.id === id ? { ...ts, status } : ts));
    if (targetEntry) {
      appendActivity(
        targetEntry.projectId,
        'Time Log',
        `marked ${targetEntry.hours} hrs timesheet for ${targetEntry.taskName} as ${status}`,
        targetEntry.taskId || targetEntry.taskName
      );
    }
  };

  // Attendance management
  const userAttendanceRecords = attendance.filter(a => a.userId === currentUser?.id);
  const isClockedIn = userAttendanceRecords.length > 0 && userAttendanceRecords[0].punchOut === '--:--';

  const clockIn = () => {
    if (!currentUser) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const dayStr = now.toLocaleDateString('en-US', { weekday: 'long' });

    const newRecord: AttendanceRecord = {
      id: `att_${Date.now()}`,
      userId: currentUser.id,
      date: dateStr,
      day: dayStr,
      punchIn: timeStr,
      punchOut: '--:--',
      breakDuration: '0m',
      workingHours: 'Just started',
      status: 'Present'
    };
    setAttendance(prev => [newRecord, ...prev]);
  };

  const clockOut = () => {
    if (!currentUser) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setAttendance(prev => {
      const userIndex = prev.findIndex(a => a.userId === currentUser.id && a.punchOut === '--:--');
      if (userIndex === -1) return prev;
      const updated = [...prev];
      updated[userIndex] = {
        ...updated[userIndex],
        punchOut: timeStr,
        workingHours: '8h 15m'
      };
      return updated;
    });
  };

  // Leave management
  const applyLeave = (leaveData: { type: string; startDate: string; endDate: string; days: number; reason: string }) => {
    if (!currentUser) return;
    const newLeave: LeaveApplication = {
      id: `leave_${Date.now()}`,
      userId: currentUser.id,
      type: leaveData.type,
      startDate: leaveData.startDate,
      endDate: leaveData.endDate,
      days: leaveData.days,
      reason: leaveData.reason,
      appliedOn: 'Today',
      status: 'Pending'
    };
    setLeaves(prev => [newLeave, ...prev]);
  };

  const cancelLeave = (id: string) => {
    setLeaves(prev => prev.filter(l => l.id !== id));
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        isAuthLoading,
        isBackendMode,
        isDataLoading,
        dataError,
        dashboardMetrics,
        users,
        projects,
        clients,
        timesheets,
        activities,
        attendance,
        leaves,
        login,
        register,
        changePassword,
        logout,
        canCreateProject,
        canDeleteProject,
        canManageUsers,
        canApproveTimesheets,
        refreshWorkspaceData,
        searchGlobal,
        createProject,
        updateProject,
        deleteProject,
        addProjectMember,
        updateProjectMember,
        removeProjectMember,
        addMilestone,
        updateMilestone,
        deleteMilestone,
        updateTaskStatus,
        updateTask,
        addTask,
        deleteTask,
        addTaskComment,
        createUser,
        updateUser,
        deleteUser,
        createClient,
        addTimesheetEntry,
        updateTimesheetEntry,
        deleteTimesheetEntry,
        updateTimesheetStatus,
        clockIn,
        clockOut,
        isClockedIn,
        applyLeave,
        cancelLeave,
        selectedProjectId,
        setSelectedProjectId,
        currentTab,
        setCurrentTab,
        notifications,
        unreadNotificationCount,
        isNotificationsLoading,
        notificationError,
        refreshNotifications,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        deleteNotification
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
