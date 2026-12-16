import { Project, Task, User } from '../types';

export function isUserTeamMemberOnProject(project: Project, user: User | null | undefined): boolean {
  if (!user) return false;
  const uid = String(user.id || '').trim();
  const email = (user.email || '').trim().toLowerCase();
  return (project.teamMembers || []).some(
    (m) =>
      (Boolean(uid) && String(m.employeeId || '').trim() === uid) ||
      (Boolean(email) && (m.email || '').trim().toLowerCase() === email)
  );
}

export function isUserProjectManagerOf(project: Project, user: User | null | undefined): boolean {
  if (!user) return false;
  const uid = String(user.id || '').trim();
  const email = (user.email || '').trim().toLowerCase();
  const pmEmail = (project.projectManagerEmail || '').trim().toLowerCase();
  return (
    (Boolean(uid) && String(project.projectManagerId || '').trim() === uid) ||
    (Boolean(email) && Boolean(pmEmail) && pmEmail === email)
  );
}

export function canUserAccessProject(project: Project, user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role === 'PROJECT_MANAGER') {
    return isUserProjectManagerOf(project, user) || isUserTeamMemberOnProject(project, user);
  }
  return isUserTeamMemberOnProject(project, user);
}

export function canUserManageProject(project: Project, user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (user.role === 'PROJECT_MANAGER') {
    return isUserProjectManagerOf(project, user);
  }
  return false;
}

export function isTaskAssignedToUser(task: Task, user: User | null | undefined): boolean {
  if (!user) return false;
  const uid = String(user.id || '').trim();
  return Boolean(uid) && String(task.assignedToId || '').trim() === uid;
}
