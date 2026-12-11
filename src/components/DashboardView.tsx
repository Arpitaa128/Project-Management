import React, { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  FolderGit2,
  CheckCircle2,
  Clock,
  TrendingUp,
  Calendar,
  Users,
  ArrowRight,
  ChevronRight,
  Flag,
  Activity,
  Bell,
  Building2,
  UserCheck,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { UserAvatar } from './UserAvatar';

interface DashboardViewProps {
  onNavigate: (view: string) => void;
  onSelectProject: (projectId: string) => void;
}

const LEAVE_QUOTA = {
  PL: 18,
  CL: 6,
  SL: 7
};

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate, onSelectProject }) => {
  const {
    currentUser,
    users,
    projects,
    clients,
    timesheets,
    activities,
    attendance,
    leaves,
    isClockedIn,
    unreadNotificationCount,
    isDataLoading,
    dataError,
    dashboardMetrics,
    refreshWorkspaceData
  } = useApp();

  const role = currentUser?.role || 'EMPLOYEE';

  // Filter projects based on authenticated role and assignments
  const userAccessibleProjects = useMemo(
    () =>
      projects.filter(p => {
        if (role === 'ADMIN') return true;
        if (role === 'PROJECT_MANAGER') {
          return (
            p.projectManagerId === currentUser?.id ||
            p.teamMembers.some(m => m.employeeId === currentUser?.id)
          );
        }
        return p.teamMembers.some(m => m.employeeId === currentUser?.id);
      }),
    [projects, role, currentUser?.id]
  );

  // Project metrics (live database dashboardMetrics when available, computed fallback from projects)
  const totalProjects = dashboardMetrics?.totalProjects ?? userAccessibleProjects.length;
  const activeProjects = userAccessibleProjects.filter(p => p.status === 'Active');
  const activeProjectsCount = dashboardMetrics?.activeProjects ?? activeProjects.length;
  const onHoldProjects = userAccessibleProjects.filter(p => p.status === 'On Hold' || p.status === 'Draft');
  const pendingProjectsCount = dashboardMetrics?.pendingProjects ?? onHoldProjects.length;
  const completedProjects = userAccessibleProjects.filter(p => p.status === 'Completed');
  const completedProjectsCount = dashboardMetrics?.completedProjects ?? completedProjects.length;

  // Task metrics
  const allUserTasks = useMemo(
    () =>
      userAccessibleProjects.flatMap(p =>
        p.tasks
          .filter(
            t =>
              role === 'ADMIN' ||
              (role === 'PROJECT_MANAGER' && p.projectManagerId === currentUser?.id) ||
              t.assignedToId === currentUser?.id
          )
          .map(t => ({ ...t, projectName: p.name, projectId: p.id }))
      ),
    [userAccessibleProjects, role, currentUser?.id]
  );

  const pendingTasks = allUserTasks.filter(t => t.status !== 'Completed');
  const overdueTasks = pendingTasks.filter(t => t.status === 'Overdue');
  const completedTasks = allUserTasks.filter(t => t.status === 'Completed');
  const pendingTasksCount = dashboardMetrics?.tasksPending ?? pendingTasks.length;
  const overdueTasksCount = dashboardMetrics?.overdueTasks ?? overdueTasks.length;
  const completedTasksCount = dashboardMetrics?.tasksCompleted ?? completedTasks.length;
  const highPriorityTasks = pendingTasks.filter(t => t.priority === 'High');

  const prioritizedTasks = useMemo(() => {
    const rank = (status: string, priority: string) => {
      let score = 0;
      if (status === 'Overdue') score += 100;
      else if (status === 'In Progress' || status === 'In Review') score += 30;
      if (priority === 'High') score += 20;
      else if (priority === 'Medium') score += 10;
      return score;
    };
    return [...pendingTasks].sort((a, b) => rank(b.status, b.priority) - rank(a.status, a.priority));
  }, [pendingTasks]);

  // Milestone metrics across accessible projects
  const allMilestones = useMemo(
    () =>
      userAccessibleProjects.flatMap(p =>
        p.milestones.map(m => ({
          ...m,
          projectName: p.name,
          projectId: p.id
        }))
      ),
    [userAccessibleProjects]
  );
  const completedMilestones = allMilestones.filter(m => m.status === 'Completed').length;
  const atRiskMilestones = allMilestones.filter(
    m => m.status === 'At Risk' || m.status === 'Overdue'
  ).length;
  const upcomingMilestones = allMilestones.filter(m => m.status !== 'Completed');

  const upcomingDeadlines = useMemo(() => {
    if (dashboardMetrics?.upcomingDeadlines) {
      return dashboardMetrics.upcomingDeadlines;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    const soonIso = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const msItems = upcomingMilestones
      .filter(m => m.dueDate && m.dueDate >= todayIso && m.dueDate <= soonIso)
      .map(m => ({
        type: 'Milestone',
        id: m.id,
        name: m.name,
        dueDate: m.dueDate,
        projectId: m.projectId,
        projectName: m.projectName,
        status: m.status
      }));
    const taskItems = pendingTasks
      .filter(t => t.dueDate && t.dueDate >= todayIso && t.dueDate <= soonIso)
      .map(t => ({
        type: 'Task',
        id: t.id,
        name: t.name,
        dueDate: t.dueDate,
        projectId: t.projectId,
        projectName: t.projectName,
        status: t.status
      }));
    return [...msItems, ...taskItems].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 8);
  }, [dashboardMetrics?.upcomingDeadlines, upcomingMilestones, pendingTasks]);

  // Timesheet metrics
  const accessibleProjectIds = useMemo(
    () => new Set(userAccessibleProjects.map(p => p.id)),
    [userAccessibleProjects]
  );
  const userTimesheets = timesheets.filter(t => t.userId === currentUser?.id);
  const totalHoursLogged = userTimesheets.reduce((acc, curr) => acc + curr.hours, 0);
  const approvedHours = userTimesheets
    .filter(t => t.status === 'Approved')
    .reduce((acc, curr) => acc + curr.hours, 0);
  const pendingApprovalTimesheets = timesheets.filter(
    t =>
      (t.status === 'Submitted' || t.status === 'Saved') &&
      (role === 'ADMIN'
        ? true
        : role === 'PROJECT_MANAGER'
        ? accessibleProjectIds.has(t.projectId)
        : t.userId === currentUser?.id)
  );

  // Leave balance computed dynamically from approved leave applications
  const userLeaves = leaves.filter(l => l.userId === currentUser?.id);
  const usedLeaveByType = useMemo(() => {
    return userLeaves
      .filter(l => l.status === 'Approved')
      .reduce(
        (acc, l) => {
          const typeLower = l.type.toLowerCase();
          if (typeLower.includes('privilege') || typeLower.includes('(pl)')) acc.PL += l.days;
          else if (typeLower.includes('casual') || typeLower.includes('(cl)')) acc.CL += l.days;
          else if (typeLower.includes('sick') || typeLower.includes('(sl)')) acc.SL += l.days;
          return acc;
        },
        { PL: 0, CL: 0, SL: 0 }
      );
  }, [userLeaves]);

  const remainingPL = Math.max(0, LEAVE_QUOTA.PL - usedLeaveByType.PL);
  const remainingCL = Math.max(0, LEAVE_QUOTA.CL - usedLeaveByType.CL);
  const remainingSL = Math.max(0, LEAVE_QUOTA.SL - usedLeaveByType.SL);
  const totalRemainingLeave = remainingPL + remainingCL + remainingSL;
  const pendingLeavesCount =
    role === 'ADMIN' || role === 'PROJECT_MANAGER'
      ? leaves.filter(l => l.status === 'Pending').length
      : userLeaves.filter(l => l.status === 'Pending').length;

  // Attendance metrics
  const userAttendance = attendance.filter(a => a.userId === currentUser?.id);
  const activeAttendance = userAttendance.find(a => a.punchOut === '--:--');
  const latestAttendance = userAttendance[0];
  const clockedInUserIds = useMemo(
    () => new Set(attendance.filter(a => a.punchOut === '--:--').map(a => a.userId)),
    [attendance]
  );

  // Workforce & client metrics
  const activeUsersCount = dashboardMetrics?.totalEmployees ?? users.filter(u => u.status === 'Active').length;
  const assignedMembersSet = useMemo(() => {
    const ids = new Set<string>();
    userAccessibleProjects.forEach(p => p.teamMembers.forEach(m => ids.add(m.employeeId)));
    return ids;
  }, [userAccessibleProjects]);
  const teamMembersAssignedCount = dashboardMetrics?.teamMembersAssigned ?? assignedMembersSet.size;
  const activeClientsCount = clients.filter(c => c.status === 'Active').length;

  // Real-time activity feed
  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    projects.forEach(p => map.set(p.id, p.name));
    return map;
  }, [projects]);

  const visibleActivities = useMemo(
    () =>
      activities.filter(act =>
        role === 'ADMIN' ? true : accessibleProjectIds.has(act.projectId)
      ),
    [activities, role, accessibleProjectIds]
  );

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {/* Compact Welcome Banner */}
      <div className="bg-gradient-to-r from-[#0f2347] via-[#163366] to-[#1e4282] rounded-xl px-4 py-2.5 text-white shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="text-base sm:text-lg font-bold tracking-tight">
              Welcome back, {currentUser?.name || 'User'}!
            </h1>
          </div>
        </div>
      </div>

      {dataError && (
        <div className="px-3.5 py-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{dataError}</span>
          </div>
          <button
            type="button"
            onClick={() => refreshWorkspaceData()}
            className="px-3 py-1 bg-white border border-rose-200 rounded-md text-rose-700 font-semibold hover:bg-rose-100 transition"
          >
            Retry
          </button>
        </div>
      )}

      {isDataLoading && projects.length === 0 && (
        <div className="px-3.5 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-xl text-xs font-medium flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
          <span>Loading workspace projects, team assignments, and metrics from database...</span>
        </div>
      )}

      {/* Primary Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          onClick={() => onNavigate('my_projects')}
          className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-xs hover:border-blue-400 transition cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold text-slate-500">Active Projects</span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-105 transition">
              <FolderGit2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-bold text-slate-900 tabular-nums leading-tight">{activeProjectsCount}</div>
          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span className="text-emerald-600 font-semibold">{totalProjects} Total</span>
            <span>•</span>
            <span>{completedProjectsCount} done</span>
            <span>•</span>
            <span>{pendingProjectsCount} pending</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('task_board')}
          className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-xs hover:border-blue-400 transition cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold text-slate-500">Tasks Overview</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-bold text-slate-900 tabular-nums leading-tight">{pendingTasksCount} Pending</div>
          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span className="text-emerald-600 font-semibold">{completedTasksCount} done</span>
            <span>•</span>
            {overdueTasksCount > 0 ? (
              <span className="text-rose-600 font-semibold">{overdueTasksCount} overdue</span>
            ) : (
              <span className="text-slate-500">{highPriorityTasks.length} high priority</span>
            )}
          </div>
        </div>

        <div
          onClick={() => onNavigate('timesheet')}
          className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-xs hover:border-blue-400 transition cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold text-slate-500">Hours Logged</span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-bold text-slate-900 tabular-nums leading-tight">
            {totalHoursLogged.toFixed(1)} hrs
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span className="text-emerald-600 font-semibold flex items-center">
              <TrendingUp className="w-3 h-3 mr-0.5" />{' '}
              {totalHoursLogged > 0 ? Math.min(100, Math.round((totalHoursLogged / 40) * 100)) : 0}%
            </span>
            <span>of 40h</span>
            <span>•</span>
            <span>{approvedHours.toFixed(1)}h approved</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('leave')}
          className="bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-xs hover:border-blue-400 transition cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-semibold text-slate-500">Leave Balance</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-105 transition">
              <Calendar className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl font-bold text-slate-900 tabular-nums leading-tight">{totalRemainingLeave} Days</div>
          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span className="text-blue-600 font-semibold">{remainingPL} PL</span>
            <span>•</span>
            <span>{remainingCL} CL</span>
            <span>•</span>
            <span>{remainingSL} SL</span>
          </div>
        </div>
      </div>

      {/* Live Operations & Workforce Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          onClick={() => onNavigate('my_projects')}
          className="bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-2 hover:border-blue-300 transition cursor-pointer"
        >
          <div>
            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Milestones</div>
            <div className="text-xs font-bold text-slate-900 tabular-nums">
              {completedMilestones} / {allMilestones.length} Completed
            </div>
            <div className="text-[10px] text-slate-500">
              {atRiskMilestones > 0 ? (
                <span className="text-rose-600 font-semibold">{atRiskMilestones} at risk / overdue</span>
              ) : (
                <span>{upcomingMilestones.length} remaining</span>
              )}
            </div>
          </div>
          <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Flag className="w-3.5 h-3.5" />
          </div>
        </div>

        <div
          onClick={() => onNavigate('attendance')}
          className="bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-2 hover:border-blue-300 transition cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Attendance Today</div>
            <div className="text-xs font-bold text-slate-900 truncate">
              {isClockedIn
                ? `Clocked In (${activeAttendance?.punchIn || 'Active'})`
                : latestAttendance
                ? `Last Out: ${latestAttendance.punchOut !== '--:--' ? latestAttendance.punchOut : latestAttendance.punchIn}`
                : 'Not Clocked In'}
            </div>
            <div className="text-[10px] text-slate-500">
              {role === 'ADMIN'
                ? `${clockedInUserIds.size} of ${activeUsersCount} on duty`
                : `${userAttendance.length} logged days`}
            </div>
          </div>
          <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <UserCheck className="w-3.5 h-3.5" />
          </div>
        </div>

        <div
          onClick={() => onNavigate('my_projects')}
          className="bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-2 hover:border-blue-300 transition cursor-pointer"
        >
          <div>
            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
              {role === 'ADMIN' ? 'Employees & Clients' : 'Team & Collaborators'}
            </div>
            <div className="text-xs font-bold text-slate-900 tabular-nums">
              {activeUsersCount} Employees
            </div>
            <div className="text-[10px] text-slate-500">
              {teamMembersAssignedCount} assigned • {activeClientsCount} clients
            </div>
          </div>
          <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            {role === 'ADMIN' ? <Building2 className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
          </div>
        </div>

        <div
          onClick={() => onNavigate('notifications')}
          className="bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between gap-2 hover:border-blue-300 transition cursor-pointer"
        >
          <div>
            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Alerts & Approvals</div>
            <div className="text-xs font-bold text-slate-900 tabular-nums">
              {unreadNotificationCount} Unread Alerts
            </div>
            <div className="text-[10px] text-slate-500">
              {pendingLeavesCount} leaves • {pendingApprovalTimesheets.length} timesheets
            </div>
          </div>
          <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Bell className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>

      {/* Main Grid: Left (Projects + Milestones) & Right (Deadlines + Priority Tasks + Activity) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left 7 Columns: Projects & Milestones */}
        <div className="lg:col-span-7 space-y-3">
          {/* Active Projects List */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Active Projects</h2>
                <p className="text-[11px] text-slate-500">
                  Client deliverables, team assignments, and execution progress
                </p>
              </div>
              <button
                onClick={() => onNavigate('my_projects')}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 hover:underline"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              {userAccessibleProjects.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  No projects are currently assigned to your account.
                </div>
              ) : (
                userAccessibleProjects.slice(0, 4).map(project => {
                  const projectCompletedTasks = project.tasks.filter(
                    t => t.status === 'Completed'
                  ).length;
                  const computedProgress =
                    project.tasks.length > 0
                      ? Math.round(
                          project.tasks.reduce((sum, t) => sum + (t.progress || 0), 0) /
                            project.tasks.length
                        )
                      : project.progress;

                  return (
                    <div
                      key={project.id}
                      onClick={() => onSelectProject(project.id)}
                      className="px-3 py-2 rounded-lg border border-slate-200/80 hover:border-blue-300 hover:bg-slate-50/60 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                          {project.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5 flex-wrap">
                            <span className="truncate">{project.name}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                project.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : project.status === 'Completed'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {project.status}
                            </span>
                            {project.priority && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                  project.priority === 'High'
                                    ? 'bg-rose-50 text-rose-700'
                                    : project.priority === 'Medium'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {project.priority}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {project.client} • PM: {project.projectManagerName || 'Unassigned'} • Due {project.endDate || 'TBD'} • {projectCompletedTasks}/{project.tasks.length} tasks
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 sm:w-36 shrink-0">
                        <div className="flex-1 space-y-0.5">
                          <div className="flex justify-between text-[10px] font-semibold text-slate-700">
                            <span>Progress</span>
                            <span className="tabular-nums">{computedProgress}%</span>
                          </div>
                          <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                computedProgress >= 60
                                  ? 'bg-blue-600'
                                  : computedProgress >= 40
                                  ? 'bg-emerald-500'
                                  : computedProgress >= 20
                                  ? 'bg-amber-500'
                                  : 'bg-red-500'
                              }`}
                              style={{ width: `${computedProgress}%` }}
                            />
                          </div>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Upcoming & Active Milestones */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Active & Upcoming Milestones</h2>
                <p className="text-[11px] text-slate-500">
                  Milestone schedules, ownership, and completion status
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-500 tabular-nums">
                {upcomingMilestones.length} active
              </span>
            </div>

            {upcomingMilestones.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                No active milestones pending across your projects.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {upcomingMilestones.slice(0, 4).map(m => (
                  <div
                    key={`${m.projectId}-${m.id}`}
                    onClick={() => onSelectProject(m.projectId)}
                    className="p-2.5 rounded-lg border border-slate-200/80 hover:border-blue-300 hover:bg-slate-50/60 transition cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {m.milestoneNumber ? `${m.milestoneNumber} • ` : ''}
                          {m.name}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">{m.projectName}</div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                          m.status === 'At Risk' || m.status === 'Overdue'
                            ? 'bg-rose-50 text-rose-700'
                            : m.status === 'In Progress' || m.status === 'On Track'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>Due: {m.dueDate || 'TBD'}</span>
                      <span className="font-semibold text-slate-700 tabular-nums">{m.progress}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          m.status === 'At Risk' || m.status === 'Overdue'
                            ? 'bg-rose-500'
                            : 'bg-blue-600'
                        }`}
                        style={{ width: `${m.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Columns: Deadlines, Priority Tasks & Recent Activity */}
        <div className="lg:col-span-5 space-y-3">
          {/* Deadlines + Priority Tasks Side-by-Side on wide desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
            {/* Upcoming Deadlines Snippet */}
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-900">Upcoming Deadlines</h3>
                <span
                  onClick={() => onNavigate('task_board')}
                  className="text-[11px] text-blue-600 hover:underline cursor-pointer font-semibold"
                >
                  Board ({pendingTasksCount})
                </span>
              </div>

              {upcomingDeadlines.length === 0 ? (
                <div className="p-3 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  No deadlines in next 14 days.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {upcomingDeadlines.slice(0, 4).map(item => (
                    <div
                      key={`${item.type}-${item.id}`}
                      onClick={() => onSelectProject(item.projectId)}
                      className="p-2 rounded-lg border border-slate-100 hover:border-blue-200 hover:bg-slate-50 transition text-xs flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate text-[11px]">{item.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {item.type} • {item.dueDate}
                        </div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0 ${
                          item.status === 'Overdue' || item.status === 'At Risk'
                            ? 'bg-rose-50 text-rose-700'
                            : item.status === 'In Progress'
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Priority Tasks Snippet */}
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-900">Priority Tasks</h3>
                <span
                  onClick={() => onNavigate('task_board')}
                  className="text-[11px] text-blue-600 hover:underline cursor-pointer font-semibold"
                >
                  All ({pendingTasks.length})
                </span>
              </div>

              {prioritizedTasks.length === 0 ? (
                <div className="p-3 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  All tasks completed.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {prioritizedTasks.slice(0, 4).map(task => (
                    <div
                      key={task.id}
                      onClick={() => onSelectProject(task.projectId)}
                      className="p-2 rounded-lg border border-slate-100 hover:border-blue-200 hover:bg-slate-50 transition text-xs flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate text-[11px]">{task.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {task.projectName} • {task.dueDate || 'TBD'}
                        </div>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0 ${
                          task.status === 'Overdue' || task.priority === 'High'
                            ? 'bg-rose-50 text-rose-700'
                            : task.priority === 'Medium'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {task.status === 'Overdue' ? 'Overdue' : task.priority}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Live Recent Activity Feed */}
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-600" />
                <span>Recent Activity</span>
              </h3>
              <span className="text-[10px] text-slate-400 font-medium">
                {visibleActivities.length} events
              </span>
            </div>

            {visibleActivities.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                No recent activity recorded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {visibleActivities.slice(0, 4).map(act => (
                  <div
                    key={act.id}
                    onClick={() => act.projectId && onSelectProject(act.projectId)}
                    className="flex items-start gap-2 text-xs pb-2 border-b border-slate-100 last:border-b-0 last:pb-0 cursor-pointer hover:bg-slate-50/70 rounded-lg p-1 -m-1 transition"
                  >
                    <UserAvatar name={act.userName} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-slate-700 leading-snug line-clamp-1">
                        <span className="font-semibold text-slate-900">{act.userName}</span>{' '}
                        {act.description}
                      </p>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                        <span className="truncate">{projectMap.get(act.projectId) || 'Workspace'}</span>
                        <span>•</span>
                        <span className="shrink-0">{act.timestamp}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
