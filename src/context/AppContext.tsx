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
  AppNotification,
  NotificationPriority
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
  logout: (reason?: unknown) => void;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  showSessionWarning: boolean;
  sessionCountdownSeconds: number;
  isRenewingSession: boolean;
  continueSession: () => Promise<void>;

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
  reportTaskIssue: (projectId: string, taskId: string, summary: string, severity?: string) => Promise<void>;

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
  submitTimesheetsForApproval: (entries: TimesheetEntry[], weekLabel?: string) => Promise<void>;
  requestManagerApproval: (data: {
    title: string;
    description: string;
    projectId?: string;
    priority?: NotificationPriority;
  }) => Promise<void>;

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
  SESSION_ACTIVITY: 'quikchex_session_activity_v1',
  JIRA_META: 'quikchex_jira_issue_meta_v1'
};

const AUTH_SYNC_CHANNEL = 'quikchex_auth_sync_v1';
const SESSION_EXPIRED_MESSAGE = 'Your session has expired due to inactivity. Please log in again.';
const _parsedTimeoutMins = Number(import.meta.env.VITE_SESSION_TIMEOUT_MINUTES);
const _parsedWarningSecs = Number(import.meta.env.VITE_SESSION_WARNING_SECONDS);
const INACTIVITY_TIMEOUT_MS =
  Number.isFinite(_parsedTimeoutMins) && _parsedTimeoutMins > 0
    ? Math.max(60_000, _parsedTimeoutMins * 60_000)
    : 15 * 60_000;
const WARNING_DURATION_MS =
  Number.isFinite(_parsedWarningSecs) && _parsedWarningSecs >= 10
    ? Math.min(INACTIVITY_TIMEOUT_MS - 10_000, _parsedWarningSecs * 1_000)
    : 60_000;
const DEFAULT_WARNING_COUNTDOWN_SECONDS = Math.round(WARNING_DURATION_MS / 1000);

interface StoredSessionActivity {
  userId: string;
  lastActivityAt: number;
  expiresAt: number;
  rememberSession?: boolean;
}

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
  const rawPriority = String(raw.priority ?? '').trim();
  const normalizedPriority: NotificationPriority | undefined =
    rawPriority === 'Urgent' || rawPriority === 'Important' || rawPriority === 'Normal'
      ? rawPriority
      : undefined;

  return {
    id: String(raw.id ?? raw.notification_id ?? ''),
    recipientId: String(raw.recipientId ?? raw.recipient_id ?? raw.user_id ?? raw.userId ?? ''),
    title: String(raw.title ?? 'Notification'),
    message: String(raw.message ?? raw.body ?? ''),
    eventType: String(raw.eventType ?? raw.event_type ?? raw.type ?? 'INFO'),
    priority: normalizedPriority,
    employeeId: raw.employeeId || raw.employee_id ? String(raw.employeeId ?? raw.employee_id) : undefined,
    employeeName: raw.employeeName || raw.employee_name ? String(raw.employeeName ?? raw.employee_name) : undefined,
    projectId: raw.projectId || raw.project_id ? String(raw.projectId ?? raw.project_id) : undefined,
    projectName: raw.projectName || raw.project_name ? String(raw.projectName ?? raw.project_name) : undefined,
    taskId: raw.taskId || raw.task_id ? String(raw.taskId ?? raw.task_id) : undefined,
    taskName: raw.taskName || raw.task_name ? String(raw.taskName ?? raw.task_name) : undefined,
    milestoneId: raw.milestoneId || raw.milestone_id ? String(raw.milestoneId ?? raw.milestone_id) : undefined,
    milestoneName: raw.milestoneName || raw.milestone_name ? String(raw.milestoneName ?? raw.milestone_name) : undefined,
    actionUrl: raw.actionUrl || raw.action_url ? String(raw.actionUrl ?? raw.action_url) : undefined,
    targetView: raw.targetView || raw.target_view ? String(raw.targetView ?? raw.target_view) : undefined,
    targetTab: raw.targetTab || raw.target_tab ? String(raw.targetTab ?? raw.target_tab) : undefined,
    isRead: Boolean(rawIsRead === true || rawIsRead === 1 || String(rawIsRead).toLowerCase() === 'true'),
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString())
  };
}

function clearSessionActivity() {
  localStorage.removeItem(STORAGE_KEYS.SESSION_ACTIVITY);
}

function readSessionActivity(): StoredSessionActivity | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION_ACTIVITY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSessionActivity>;
    if (
      typeof parsed?.userId === 'string' &&
      typeof parsed?.lastActivityAt === 'number' &&
      typeof parsed?.expiresAt === 'number'
    ) {
      return {
        userId: parsed.userId,
        lastActivityAt: parsed.lastActivityAt,
        expiresAt: parsed.expiresAt,
        rememberSession: parsed.rememberSession
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeSessionActivity(
  userId: string,
  lastActivityAt: number,
  expiresAt: number,
  rememberSession = true
) {
  try {
    localStorage.setItem(
      STORAGE_KEYS.SESSION_ACTIVITY,
      JSON.stringify({ userId, lastActivityAt, expiresAt, rememberSession })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredSession() {
  localStorage.removeItem(STORAGE_KEYS.LEGACY_AUTH);
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  sessionStorage.removeItem(STORAGE_KEYS.SESSION);
  clearSessionActivity();
}

function saveSessionRef(userId: string, rememberSession: boolean) {
  clearStoredSession();
  const now = Date.now();
  const payload = JSON.stringify({ userId, issuedAt: now });
  if (rememberSession) {
    localStorage.setItem(STORAGE_KEYS.SESSION, payload);
  } else {
    sessionStorage.setItem(STORAGE_KEYS.SESSION, payload);
  }
  writeSessionActivity(userId, now, now + INACTIVITY_TIMEOUT_MS, rememberSession);
}

function readSessionRef(): { userId: string; issuedAt: number } | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION) || localStorage.getItem(STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.userId === 'string') {
      return {
        userId: parsed.userId,
        issuedAt: typeof parsed?.issuedAt === 'number' ? parsed.issuedAt : Date.now()
      };
    }
    return null;
  } catch {
    return null;
  }
}

function readSessionUserId(): string | null {
  return readSessionRef()?.userId ?? null;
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

  // Session timeout & cross-tab synchronization state
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(() => {
    if (API_BASE_URL) return null;
    const ref = readSessionRef();
    if (!ref) return null;
    const activity = readSessionActivity();
    const expiresAt =
      activity && activity.userId === ref.userId
        ? activity.expiresAt
        : ref.issuedAt + INACTIVITY_TIMEOUT_MS;
    return Date.now() >= expiresAt ? SESSION_EXPIRED_MESSAGE : null;
  });
  const [showSessionWarning, setShowSessionWarning] = useState<boolean>(false);
  const [sessionCountdownSeconds, setSessionCountdownSeconds] = useState<number>(
    DEFAULT_WARNING_COUNTDOWN_SECONDS
  );
  const [isRenewingSession, setIsRenewingSession] = useState<boolean>(false);

  const expiresAtRef = React.useRef<number>(0);
  const lastActivityWriteRef = React.useRef<number>(0);
  const lastBackendRenewRef = React.useRef<number>(Date.now());
  const isBackgroundRenewingRef = React.useRef<boolean>(false);
  const showWarningRef = React.useRef<boolean>(false);
  const rememberSessionRef = React.useRef<boolean>(true);
  const broadcastChannelRef = React.useRef<BroadcastChannel | null>(null);

  // Always start unauthenticated unless a valid non-expired active session is verified
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(() => Boolean(API_BASE_URL));
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    // Clean up any legacy raw user storage containing sensitive fields
    localStorage.removeItem(STORAGE_KEYS.LEGACY_AUTH);
    if (API_BASE_URL) {
      return null;
    }
    const ref = readSessionRef();
    if (!ref) return null;
    const activity = readSessionActivity();
    const expiresAt =
      activity && activity.userId === ref.userId
        ? activity.expiresAt
        : ref.issuedAt + INACTIVITY_TIMEOUT_MS;
    if (Date.now() >= expiresAt) {
      clearStoredSession();
      return null;
    }
    const matched = users.find(u => u.id === ref.userId && u.status === 'Active');
    if (!matched) {
      clearStoredSession();
      return null;
    }
    expiresAtRef.current = expiresAt;
    rememberSessionRef.current = activity?.rememberSession ?? true;
    if (!activity) {
      writeSessionActivity(matched.id, ref.issuedAt, expiresAt, true);
    }
    return sanitizeUser(matched);
  });

  const currentUserRef = React.useRef<User | null>(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(() =>
    API_BASE_URL ? null : 'proj_qlik'
  );
  const [currentTab, setCurrentTab] = useState<string>('Overview');

  // Notifications state (sourced exclusively from FastAPI / SQL Server when configured)
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isNotificationsLoading, setIsNotificationsLoading] = useState<boolean>(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);

  const postAuthSync = useCallback((message: Record<string, unknown>) => {
    try {
      broadcastChannelRef.current?.postMessage(message);
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  const performLogout = useCallback(
    (reason: 'manual' | 'inactivity' = 'manual', shouldBroadcast = true) => {
      if (API_BASE_URL && currentUserRef.current) {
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
      expiresAtRef.current = 0;
      showWarningRef.current = false;
      currentUserRef.current = null;
      clearStoredSession();
      setShowSessionWarning(false);
      setSessionCountdownSeconds(DEFAULT_WARNING_COUNTDOWN_SECONDS);
      setIsRenewingSession(false);
      setSelectedProjectId(null);
      setCurrentTab('Overview');
      setNotifications([]);
      setNotificationError(null);
      setDashboardMetrics(null);
      setSessionExpiredMessage(reason === 'inactivity' ? SESSION_EXPIRED_MESSAGE : null);
      setCurrentUser(null);
      if (shouldBroadcast) {
        postAuthSync({ type: 'LOGOUT', reason });
      }
    },
    [postAuthSync]
  );

  // Verify backend session on mount / refresh when FastAPI API base URL is configured
  useEffect(() => {
    if (!API_BASE_URL) return;
    let active = true;

    const restoreBackendSession = async () => {
      const savedActivity = readSessionActivity();
      if (savedActivity && Date.now() >= savedActivity.expiresAt) {
        fetch(`${API_BASE_URL}/api/auth/logout`, {
          method: 'POST',
          credentials: 'include'
        }).catch(() => {});
        clearStoredSession();
        if (active) {
          setSessionExpiredMessage(SESSION_EXPIRED_MESSAGE);
          setCurrentUser(null);
          setIsAuthLoading(false);
        }
        return;
      }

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
          clearStoredSession();
          if (active) {
            if (savedActivity && response.status === 401) {
              setSessionExpiredMessage(SESSION_EXPIRED_MESSAGE);
            }
            setCurrentUser(null);
          }
          return;
        }
        const data = await response.json();
        const rawUser = (data?.user ?? data) as Record<string, unknown>;
        if (active && rawUser && (rawUser.id || rawUser.email)) {
          const restoredUser = sanitizeUser(normalizeBackendUser(rawUser));
          const now = Date.now();
          const serverExpiresAt =
            typeof data?.session?.expiresAt === 'number'
              ? data.session.expiresAt
              : now + INACTIVITY_TIMEOUT_MS;
          const canonicalExpiresAt =
            savedActivity && savedActivity.userId === restoredUser.id
              ? Math.min(serverExpiresAt, savedActivity.expiresAt)
              : serverExpiresAt;
          if (now >= canonicalExpiresAt) {
            clearStoredSession();
            setSessionExpiredMessage(SESSION_EXPIRED_MESSAGE);
            setCurrentUser(null);
            return;
          }
          const lastActivityAt =
            savedActivity && savedActivity.userId === restoredUser.id
              ? savedActivity.lastActivityAt
              : canonicalExpiresAt - INACTIVITY_TIMEOUT_MS;
          expiresAtRef.current = canonicalExpiresAt;
          rememberSessionRef.current = savedActivity?.rememberSession ?? true;
          writeSessionActivity(
            restoredUser.id,
            lastActivityAt,
            canonicalExpiresAt,
            rememberSessionRef.current
          );
          setCurrentUser(restoredUser);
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

  const apiFetch = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const response = await fetch(input, init);
      if (response.status === 401 && currentUserRef.current) {
        performLogout('inactivity');
      }
      return response;
    },
    [performLogout]
  );

  // Load employees, clients, projects, and dashboard summary from FastAPI / SQL Server
  const refreshWorkspaceData = useCallback(async () => {
    if (!API_BASE_URL || !currentUser) return;
    setIsDataLoading(true);
    setDataError(null);

    const headers = buildAuthHeaders();
    try {
      for (const endpoint of ['/api/employees', '/api/users']) {
        try {
          const response = await apiFetch(`${API_BASE_URL}${endpoint}`, {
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
        apiFetch(`${API_BASE_URL}/api/clients`, { method: 'GET', headers, credentials: 'include' }),
        apiFetch(`${API_BASE_URL}/api/projects`, { method: 'GET', headers, credentials: 'include' }),
        apiFetch(`${API_BASE_URL}/api/dashboard`, { method: 'GET', headers, credentials: 'include' })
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
  // Manager role uses dedicated /api/manager/notifications; Admin/Employee endpoints remain untouched
  const notificationEndpointBase =
    currentUser?.role === 'PROJECT_MANAGER' ? '/api/manager/notifications' : '/api/notifications';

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
      const response = await apiFetch(`${API_BASE_URL}${notificationEndpointBase}`, {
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
  }, [currentUser?.id, notificationEndpointBase]);

  // Real-time notifications via WebSocket (with reconnect + keepalive) and polling fallback
  useEffect(() => {
    if (!API_BASE_URL || !currentUser) {
      setNotifications([]);
      setNotificationError(null);
      return;
    }

    refreshNotifications();

    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let reconnectAttempt = 0;

    const connectWebSocket = () => {
      if (disposed) return;
      try {
        const wsBase = API_BASE_URL.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
        ws = new WebSocket(`${wsBase}/ws/notifications`);
        ws.onopen = () => {
          reconnectAttempt = 0;
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'auth', token: accessTokenRef.current || '' }));
          }
          if (pingTimer) window.clearInterval(pingTimer);
          pingTimer = window.setInterval(() => {
            if (ws?.readyState === WebSocket.OPEN) {
              ws.send('ping');
            }
          }, 25000);
        };
        ws.onmessage = event => {
          try {
            const parsed = JSON.parse(event.data) as Record<string, unknown>;
            if (parsed?.type === 'pong') return;
            const rawItem = (parsed?.notification ?? parsed?.data ?? parsed) as Record<string, unknown>;
            if (!rawItem || (!rawItem.id && !rawItem.notification_id)) return;
            const incoming = normalizeBackendNotification(rawItem);
            if (incoming.recipientId && incoming.recipientId !== currentUser.id) return;
            if (currentUser.role === 'PROJECT_MANAGER' && !incoming.priority && !incoming.targetView) {
              return;
            }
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
        ws.onclose = () => {
          if (pingTimer) {
            window.clearInterval(pingTimer);
            pingTimer = null;
          }
          if (!disposed) {
            const delay = Math.min(10000, 1500 * Math.pow(1.5, reconnectAttempt));
            reconnectAttempt += 1;
            reconnectTimer = window.setTimeout(connectWebSocket, delay);
          }
        };
      } catch {
        // Fallback to polling when WebSocket is unavailable
      }
    };

    connectWebSocket();

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshNotifications();
      }
    }, 30000);

    return () => {
      disposed = true;
      window.clearInterval(pollInterval);
      if (pingTimer) window.clearInterval(pingTimer);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close();
      }
    };
  }, [currentUser?.id, currentUser?.role, refreshNotifications]);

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
        const now = Date.now();
        const expiresAt =
          typeof data?.session?.expiresAt === 'number'
            ? data.session.expiresAt
            : now + INACTIVITY_TIMEOUT_MS;
        rememberSessionRef.current = rememberSession;
        expiresAtRef.current = expiresAt;
        lastBackendRenewRef.current = now;
        showWarningRef.current = false;
        setShowSessionWarning(false);
        setSessionExpiredMessage(null);
        writeSessionActivity(authenticatedUser.id, now, expiresAt, rememberSession);
        postAuthSync({
          type: 'LOGIN',
          userId: authenticatedUser.id,
          lastActivityAt: now,
          expiresAt
        });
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
    const now = Date.now();
    const expiresAt = now + INACTIVITY_TIMEOUT_MS;
    rememberSessionRef.current = rememberSession;
    expiresAtRef.current = expiresAt;
    showWarningRef.current = false;
    setShowSessionWarning(false);
    setSessionExpiredMessage(null);
    saveSessionRef(safeUser.id, rememberSession);
    postAuthSync({
      type: 'LOGIN',
      userId: safeUser.id,
      lastActivityAt: now,
      expiresAt
    });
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
        const now = Date.now();
        const expiresAt =
          typeof payload?.session?.expiresAt === 'number'
            ? payload.session.expiresAt
            : now + INACTIVITY_TIMEOUT_MS;
        rememberSessionRef.current = true;
        expiresAtRef.current = expiresAt;
        lastBackendRenewRef.current = now;
        showWarningRef.current = false;
        setShowSessionWarning(false);
        setSessionExpiredMessage(null);
        writeSessionActivity(authenticatedUser.id, now, expiresAt, true);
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
    const now = Date.now();
    rememberSessionRef.current = true;
    expiresAtRef.current = now + INACTIVITY_TIMEOUT_MS;
    showWarningRef.current = false;
    setShowSessionWarning(false);
    setSessionExpiredMessage(null);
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

  const renewBackendSessionSilently = useCallback(async () => {
    if (!API_BASE_URL || !currentUserRef.current || isBackgroundRenewingRef.current) return;
    isBackgroundRenewingRef.current = true;
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/session/renew`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ remember_me: rememberSessionRef.current })
      });
      if (!response.ok) {
        if (response.status === 401) {
          performLogout('inactivity');
        }
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (typeof data?.access_token === 'string' && data.access_token) {
        accessTokenRef.current = data.access_token;
      }
      const now = Date.now();
      lastBackendRenewRef.current = now;
      if (typeof data?.session?.expiresAt === 'number') {
        expiresAtRef.current = data.session.expiresAt;
        if (currentUserRef.current) {
          writeSessionActivity(
            currentUserRef.current.id,
            now,
            data.session.expiresAt,
            rememberSessionRef.current
          );
        }
      }
    } catch {
      // Transient network hiccup should not interrupt active typing
    } finally {
      isBackgroundRenewingRef.current = false;
    }
  }, [buildAuthHeaders, performLogout]);

  const continueSession = useCallback(async () => {
    const activeUser = currentUserRef.current;
    if (!activeUser) return;

    setIsRenewingSession(true);
    try {
      let nextExpiresAt = Date.now() + INACTIVITY_TIMEOUT_MS;

      if (API_BASE_URL) {
        const response = await fetch(`${API_BASE_URL}/api/auth/session/renew`, {
          method: 'POST',
          headers: buildAuthHeaders(true),
          credentials: 'include',
          body: JSON.stringify({ remember_me: rememberSessionRef.current })
        });
        if (!response.ok) {
          performLogout('inactivity');
          return;
        }
        const data = await response.json().catch(() => ({}));
        if (typeof data?.access_token === 'string' && data.access_token) {
          accessTokenRef.current = data.access_token;
        }
        if (data?.user && (data.user.id || data.user.email)) {
          setCurrentUser(sanitizeUser(normalizeBackendUser(data.user as Record<string, unknown>)));
        }
        if (typeof data?.session?.expiresAt === 'number') {
          nextExpiresAt = data.session.expiresAt;
        }
      } else {
        const ref = readSessionRef();
        const storedActivity = readSessionActivity();
        const canonicalExpiry = storedActivity?.expiresAt ?? expiresAtRef.current;
        if (!ref || ref.userId !== activeUser.id || (canonicalExpiry > 0 && Date.now() >= canonicalExpiry)) {
          performLogout('inactivity');
          return;
        }
      }

      const now = Date.now();
      expiresAtRef.current = nextExpiresAt;
      lastBackendRenewRef.current = now;
      lastActivityWriteRef.current = now;
      showWarningRef.current = false;
      setShowSessionWarning(false);
      setSessionCountdownSeconds(DEFAULT_WARNING_COUNTDOWN_SECONDS);
      writeSessionActivity(activeUser.id, now, nextExpiresAt, rememberSessionRef.current);
      postAuthSync({
        type: 'RENEW',
        userId: activeUser.id,
        lastActivityAt: now,
        expiresAt: nextExpiresAt
      });
    } catch {
      performLogout('inactivity');
    } finally {
      setIsRenewingSession(false);
    }
  }, [buildAuthHeaders, performLogout, postAuthSync]);

  // Automatic inactivity detection, 60-second warning countdown, and cross-tab session sync
  useEffect(() => {
    if (!currentUser) return;

    const uid = currentUser.id;
    const stored = readSessionActivity();
    if (stored && stored.userId === uid) {
      if (Date.now() >= stored.expiresAt) {
        performLogout('inactivity');
        return;
      }
      expiresAtRef.current = stored.expiresAt;
    } else if (!expiresAtRef.current || expiresAtRef.current <= Date.now()) {
      const now = Date.now();
      expiresAtRef.current = now + INACTIVITY_TIMEOUT_MS;
      writeSessionActivity(uid, now, expiresAtRef.current, rememberSessionRef.current);
    }

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
        broadcastChannelRef.current = channel;
        channel.onmessage = (event: MessageEvent) => {
          const msg = event.data as Record<string, unknown> | undefined;
          if (!msg || typeof msg.type !== 'string') return;
          if (msg.type === 'LOGOUT') {
            const reason = msg.reason === 'inactivity' ? 'inactivity' : 'manual';
            performLogout(reason, false);
          } else if (msg.type === 'RENEW' && msg.userId === uid && typeof msg.expiresAt === 'number') {
            expiresAtRef.current = msg.expiresAt;
            showWarningRef.current = false;
            setShowSessionWarning(false);
            setSessionCountdownSeconds(DEFAULT_WARNING_COUNTDOWN_SECONDS);
          } else if (msg.type === 'ACTIVITY' && msg.userId === uid && typeof msg.expiresAt === 'number') {
            if (!showWarningRef.current && msg.expiresAt > expiresAtRef.current) {
              expiresAtRef.current = msg.expiresAt;
            }
          }
        };
      } catch {
        channel = null;
      }
    }

    const handleCrossTabStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEYS.SESSION_ACTIVITY) {
        if (!event.newValue) {
          if (currentUserRef.current) {
            performLogout('manual', false);
          }
          return;
        }
        try {
          const parsed = JSON.parse(event.newValue) as Partial<StoredSessionActivity>;
          if (parsed?.userId === uid && typeof parsed.expiresAt === 'number') {
            if (Date.now() >= parsed.expiresAt) {
              performLogout('inactivity', false);
            } else if (parsed.expiresAt > expiresAtRef.current) {
              expiresAtRef.current = parsed.expiresAt;
              if (parsed.expiresAt - Date.now() > WARNING_DURATION_MS && showWarningRef.current) {
                showWarningRef.current = false;
                setShowSessionWarning(false);
                setSessionCountdownSeconds(DEFAULT_WARNING_COUNTDOWN_SECONDS);
              }
            }
          }
        } catch {
          // Ignore malformed activity updates
        }
      } else if (event.key === STORAGE_KEYS.SESSION && !event.newValue && currentUserRef.current && !API_BASE_URL) {
        performLogout('manual', false);
      }
    };

    const recordUserActivity = () => {
      // Do not dismiss the 60s expiry warning on passive mouse/keyboard events; user must click Continue Session
      if (showWarningRef.current || !currentUserRef.current) return;
      const now = Date.now();
      if (now - lastActivityWriteRef.current < 1000) return;

      lastActivityWriteRef.current = now;
      const nextExpiresAt = now + INACTIVITY_TIMEOUT_MS;
      expiresAtRef.current = nextExpiresAt;
      writeSessionActivity(uid, now, nextExpiresAt, rememberSessionRef.current);
      postAuthSync({
        type: 'ACTIVITY',
        userId: uid,
        lastActivityAt: now,
        expiresAt: nextExpiresAt
      });

      if (API_BASE_URL && now - lastBackendRenewRef.current >= 4 * 60_000) {
        renewBackendSessionSilently();
      }
    };

    const evaluateSessionTimeout = () => {
      if (!currentUserRef.current) return;
      const storedCanonical = readSessionActivity();
      if (
        storedCanonical &&
        storedCanonical.userId === uid &&
        storedCanonical.expiresAt > expiresAtRef.current
      ) {
        expiresAtRef.current = storedCanonical.expiresAt;
      }

      const remainingMs = expiresAtRef.current - Date.now();
      if (remainingMs <= 0) {
        performLogout('inactivity');
        return;
      }

      if (remainingMs <= WARNING_DURATION_MS) {
        if (!showWarningRef.current) {
          showWarningRef.current = true;
          setShowSessionWarning(true);
        }
        setSessionCountdownSeconds(Math.max(1, Math.ceil(remainingMs / 1000)));
      } else if (showWarningRef.current) {
        showWarningRef.current = false;
        setShowSessionWarning(false);
        setSessionCountdownSeconds(DEFAULT_WARNING_COUNTDOWN_SECONDS);
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'click',
      'touchstart',
      'scroll'
    ];

    activityEvents.forEach(evt => window.addEventListener(evt, recordUserActivity, { passive: true }));
    window.addEventListener('storage', handleCrossTabStorage);
    document.addEventListener('visibilitychange', evaluateSessionTimeout);

    evaluateSessionTimeout();
    const intervalId = window.setInterval(evaluateSessionTimeout, 1000);

    return () => {
      window.clearInterval(intervalId);
      activityEvents.forEach(evt => window.removeEventListener(evt, recordUserActivity));
      window.removeEventListener('storage', handleCrossTabStorage);
      document.removeEventListener('visibilitychange', evaluateSessionTimeout);
      if (channel) {
        channel.close();
        if (broadcastChannelRef.current === channel) {
          broadcastChannelRef.current = null;
        }
      }
    };
  }, [currentUser?.id, performLogout, postAuthSync, renewBackendSessionSilently]);

  const logout = useCallback(
    (reason?: unknown) => {
      performLogout(reason === 'inactivity' ? 'inactivity' : 'manual', true);
    },
    [performLogout]
  );

  const unreadNotificationCount = notifications.filter(n => !n.isRead).length;

  const markNotificationAsRead = async (id: string) => {
    if (!API_BASE_URL || !currentUser || !id) return;
    const headers: Record<string, string> = {};
    if (accessTokenRef.current) {
      headers.Authorization = `Bearer ${accessTokenRef.current}`;
    }
    const response = await apiFetch(
      `${API_BASE_URL}${notificationEndpointBase}/${encodeURIComponent(id)}/read`,
      {
        method: 'PATCH',
        headers,
        credentials: 'include'
      }
    );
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
    const response = await apiFetch(`${API_BASE_URL}${notificationEndpointBase}/read-all`, {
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
    const response = await apiFetch(
      `${API_BASE_URL}${notificationEndpointBase}/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers,
        credentials: 'include'
      }
    );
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
                  (role !== 'EMPLOYEE' || t.assignedToId === currentUser?.id) &&
                  (t.name.toLowerCase().includes(lower) ||
                    t.assignedToName.toLowerCase().includes(lower))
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
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Access denied: Only administrators can create projects.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to edit projects.');
    }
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
    if (!currentUser || currentUser.role !== 'ADMIN') {
      throw new Error('Access denied: Only administrators can delete projects.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to manage project team members.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to manage project team members.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to manage project team members.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to create milestones.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to edit milestones.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to delete milestones.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to edit tasks.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to edit task status.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to create tasks.');
    }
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
    if (!currentUser || currentUser.role === 'EMPLOYEE') {
      throw new Error('Access denied: Employees do not have permission to delete tasks.');
    }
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
    if (currentUser.role === 'EMPLOYEE') {
      const targetTask = projects.find(p => p.id === projectId)?.tasks.find(t => t.id === taskId);
      if (!targetTask || targetTask.assignedToId !== currentUser.id) return;
    }

    const cleanText = text.trim();
    const stamp = createActivityStamp();
    const newComment = {
      id: `c_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.title,
      userAvatar: currentUser.avatar,
      text: cleanText,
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
      `commented on ${taskId}: "${cleanText.slice(0, 40)}${cleanText.length > 40 ? '...' : ''}"`,
      taskId
    );

    if (API_BASE_URL) {
      fetch(`${API_BASE_URL}/api/tasks/${encodeURIComponent(taskId)}/comments`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ comment: cleanText })
      }).catch(() => {});
    }
  };

  const reportTaskIssue = async (
    projectId: string,
    taskId: string,
    summary: string,
    severity: string = 'High'
  ) => {
    if (!currentUser || !summary.trim()) return;
    const cleanSummary = summary.trim();
    if (currentUser.role === 'EMPLOYEE') {
      const targetTask = projects.find(p => p.id === projectId)?.tasks.find(t => t.id === taskId);
      if (!targetTask || targetTask.assignedToId !== currentUser.id) {
        throw new Error('Employees can only report issues on their assigned tasks.');
      }
    }

    if (API_BASE_URL) {
      const response = await fetch(`${API_BASE_URL}/api/tasks/${encodeURIComponent(taskId)}/report-issue`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({ summary: cleanSummary, severity })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.detail || payload?.message || 'Failed to report task issue.');
      }
    }

    appendActivity(
      projectId,
      'Comment',
      `reported a ${severity} issue on ${taskId}: "${cleanSummary}"`,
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

  const submitTimesheetsForApproval = async (entries: TimesheetEntry[], weekLabel?: string) => {
    if (!API_BASE_URL || !currentUser || entries.length === 0) return;
    const byProject = new Map<string, { hours: number; count: number }>();
    for (const entry of entries) {
      const curr = byProject.get(entry.projectId) || { hours: 0, count: 0 };
      curr.hours += Number(entry.hours || 0);
      curr.count += 1;
      byProject.set(entry.projectId, curr);
    }

    await Promise.all(
      Array.from(byProject.entries()).map(([projectId, info]) =>
        fetch(`${API_BASE_URL}/api/approvals/timesheets/submit`, {
          method: 'POST',
          headers: buildAuthHeaders(true),
          credentials: 'include',
          body: JSON.stringify({
            projectId,
            totalHours: info.hours,
            entriesCount: info.count,
            weekLabel
          })
        }).catch(() => {})
      )
    );
  };

  const requestManagerApproval = async (data: {
    title: string;
    description: string;
    projectId?: string;
    priority?: NotificationPriority;
  }) => {
    if (!API_BASE_URL || !currentUser) return;
    const response = await fetch(`${API_BASE_URL}/api/approvals/request`, {
      method: 'POST',
      headers: buildAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify(data)
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload?.detail || payload?.message || 'Failed to submit approval request.');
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

    if (API_BASE_URL) {
      fetch(`${API_BASE_URL}/api/approvals/leaves/submit`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          leaveType: leaveData.type,
          startDate: leaveData.startDate,
          endDate: leaveData.endDate,
          days: leaveData.days,
          reason: leaveData.reason
        })
      }).catch(() => {});
    }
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
        sessionExpiredMessage,
        clearSessionExpiredMessage,
        showSessionWarning,
        sessionCountdownSeconds,
        isRenewingSession,
        continueSession,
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
        reportTaskIssue,
        createUser,
        updateUser,
        deleteUser,
        createClient,
        addTimesheetEntry,
        updateTimesheetEntry,
        deleteTimesheetEntry,
        updateTimesheetStatus,
        submitTimesheetsForApproval,
        requestManagerApproval,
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
