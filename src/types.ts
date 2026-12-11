export type UserRole = 'ADMIN' | 'PROJECT_MANAGER' | 'EMPLOYEE';

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  title: string;
  department: string;
  avatar: string;
  status: 'Active' | 'Inactive';
  phone?: string;
  joinDate?: string;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  date: string;
  day: string;
  punchIn: string;
  punchOut: string;
  breakDuration: string;
  workingHours: string;
  status: 'Present' | 'Late' | 'Half Day' | 'On Leave' | 'Holiday';
}

export interface LeaveApplication {
  id: string;
  userId: string;
  type: string;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  appliedOn: string;
  status: 'Approved' | 'Pending' | 'Rejected';
}

export interface Client {
  id: string;
  name: string;
  industry?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  status: 'Active' | 'Inactive';
}

export type ProjectStatus = 'Active' | 'On Hold' | 'Completed' | 'Draft';
export type PriorityLevel = 'High' | 'Medium' | 'Low';

export interface TeamMemberAssignment {
  employeeId: string;
  name: string;
  email: string;
  role: string; // e.g. "Data Engineer", "BI Developer", "QA Engineer", "Project Manager"
  allocationPercentage: number;
  avatar: string;
}

export type TaskStatus = 'Planned' | 'In Progress' | 'In Review' | 'Completed' | 'Overdue';
export type TaskType = 'Development' | 'Testing' | 'Optimization' | 'Documentation' | 'Support' | 'Training' | 'Deployment' | 'Infrastructure' | 'Design' | 'Analytics' | 'Security' | (string & {});

export interface TaskComment {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  userAvatar: string;
  text: string;
  timestamp: string;
  likes?: number;
}

export interface Subtask {
  id: string;
  name: string;
  assigneeName: string;
  assigneeAvatar: string;
  dueDate: string;
  status: 'Completed' | 'In Progress' | 'Not Started';
}

export interface Task {
  id: string; // e.g. "QLK-1234"
  projectId: string;
  milestoneId?: string;
  name: string;
  description: string;
  type: TaskType;
  priority: PriorityLevel;
  assignedToId: string;
  assignedToName: string;
  assignedToAvatar: string;
  startDate: string;
  dueDate: string;
  status: TaskStatus;
  progress: number; // 0-100
  estimatedHours: number;
  loggedHours: number;
  labels: string[];
  acceptanceCriteria?: string[];
  subtasks?: Subtask[];
  comments?: TaskComment[];
  isJiraIssue?: boolean;
  issueType?: 'Task' | 'Bug' | 'Story';
  sprint?: string;
  reporterName?: string;
  updatedAt?: string;
  sourceTaskId?: string;
}

export interface Milestone {
  id: string;
  projectId: string;
  milestoneNumber?: string; // "M1", "M2", etc.
  name: string;
  description?: string;
  startDate?: string;
  dueDate: string;
  status: 'Completed' | 'In Progress' | 'Not Started' | 'At Risk' | 'Overdue' | 'Planned' | 'On Track';
  progress: number; // 0-100
  ownerId?: string;
  ownerName?: string;
  ownerAvatar?: string;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  name: string;
  type: 'PDF' | 'XLSX' | 'DOCX' | 'PPTX' | 'ZIP' | 'PNG';
  size: string;
  uploadedById: string;
  uploadedByName: string;
  uploadedByAvatar?: string;
  uploadedDate: string;
  folder?: string;
  access?: 'Project Team' | 'Restricted' | 'Shared';
  sharedWithMe?: boolean;
  sharedByMe?: boolean;
  inTrash?: boolean;
  description?: string;
  tags?: string[];
}

export interface TimesheetEntry {
  id: string;
  userId: string;
  projectId: string;
  projectName: string;
  clientName: string;
  taskId?: string;
  taskName: string;
  workDescription: string;
  date: string;
  hours: number;
  status: 'Saved' | 'Submitted' | 'Approved' | 'Rejected';
}

export interface ProjectActivity {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userRole: string;
  actionType: 'Task Update' | 'Comment' | 'Document' | 'Status Change' | 'Milestone' | 'Time Log' | 'Task Created' | 'Progress Update';
  description: string;
  targetRef?: string;
  timestamp: string;
  createdAt?: string;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  clientId?: string;
  projectManagerId: string;
  projectManagerName: string;
  projectManagerAvatar: string;
  description: string;
  startDate: string;
  endDate: string;
  priority: PriorityLevel | '';
  status: ProjectStatus;
  allocationPercentage: number; // For currently viewed employee or general
  progress: number; // 0-100
  teamMembers: TeamMemberAssignment[];
  milestones: Milestone[];
  tasks: Task[];
  technologies?: string[];
  clientContact?: string;
  documents?: ProjectDocument[];
}

export type NotificationPriority = 'Normal' | 'Important' | 'Urgent';

export type NotificationEventType =
  | 'PROJECT_CREATED'
  | 'PROJECT_ASSIGNED'
  | 'PROJECT_UPDATED'
  | 'PROJECT_DEADLINE_APPROACHING'
  | 'PROJECT_DEADLINE_MISSED'
  | 'PROJECT_STATUS_CHANGED'
  | 'PROJECT_PROGRESS_CHANGED'
  | 'TASK_ASSIGNED'
  | 'TASK_ASSIGNED_TEAM'
  | 'TASK_UPDATED'
  | 'TASK_STATUS_CHANGED'
  | 'TASK_REVIEW_SUBMITTED'
  | 'TASK_COMMENT_ADDED'
  | 'TASK_ISSUE_REPORTED'
  | 'TASK_OVERDUE'
  | 'TASK_DUE_SOON'
  | 'TASK_COMPLETED'
  | 'MILESTONE_CREATED'
  | 'MILESTONE_DUE_SOON'
  | 'MILESTONE_COMPLETED'
  | 'MILESTONE_SUBMITTED'
  | 'TEAM_MEMBER_ASSIGNED'
  | 'TEAM_MEMBER_REMOVED'
  | 'TIMESHEET_APPROVAL_REQUIRED'
  | 'LEAVE_REQUEST_SUBMITTED'
  | 'APPROVAL_REQUIRED'
  | string;

export interface AppNotification {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  eventType: NotificationEventType;
  priority?: NotificationPriority;
  employeeId?: string;
  employeeName?: string;
  projectId?: string;
  projectName?: string;
  taskId?: string;
  taskName?: string;
  milestoneId?: string;
  milestoneName?: string;
  actionUrl?: string;
  targetView?: string;
  targetTab?: string;
  isRead: boolean;
  createdAt: string;
}


