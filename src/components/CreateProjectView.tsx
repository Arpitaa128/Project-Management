import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { PriorityLevel, TeamMemberAssignment, Milestone, Task } from '../types';
import { UserAvatar } from './UserAvatar';
import {
  Plus,
  Trash2,
  Info,
  CheckCircle2,
  ChevronDown,
  Folder,
  Flag,
  FileCheck,
  Calendar
} from 'lucide-react';

interface CreateProjectProps {
  onSuccess?: () => void;
}

const PRESET_ROLES = [
  'Data Engineer',
  'BI Developer',
  'QA Engineer',
  'ETL Developer',
  'Architect',
  'Data Consultant',
  'Project Manager'
];

export const CreateProjectView: React.FC<CreateProjectProps> = ({ onSuccess }) => {
  const { users, clients, createProject, setSelectedProjectId } = useApp();
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  // Step 1: Project Details (clean empty initial state)
  const [projectName, setProjectName] = useState('');
  const [clientName, setClientName] = useState('');
  const [projectManagerName, setProjectManagerName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [priority, setPriority] = useState<PriorityLevel | ''>('');
  const [projectDescription, setProjectDescription] = useState('');

  // dropdown open states for Step 1 fields
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [pmDropdownOpen, setPmDropdownOpen] = useState(false);
  const [priorityDropdownOpen, setPriorityDropdownOpen] = useState(false);
  const clientBoxRef = useRef<HTMLDivElement>(null);
  const pmBoxRef = useRef<HTMLDivElement>(null);
  const priorityBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (clientBoxRef.current && !clientBoxRef.current.contains(target)) {
        setClientDropdownOpen(false);
      }
      if (pmBoxRef.current && !pmBoxRef.current.contains(target)) {
        setPmDropdownOpen(false);
      }
      if (priorityBoxRef.current && !priorityBoxRef.current.contains(target)) {
        setPriorityDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Step 2: Assign Team
  const [teamMembers, setTeamMembers] = useState<TeamMemberAssignment[]>([]);

  // Step 3: Milestones & Tasks
  const [milestones, setMilestones] = useState<Array<{
    id: string;
    number: string;
    name: string;
    dueDate: string;
    tasks: Array<{
      id: string;
      name: string;
      assigneeId: string;
      dueDate: string;
      status: 'Planned' | 'In Progress' | 'Completed';
    }>;
  }>>([]);

  // Add member inline state
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [employeeInput, setEmployeeInput] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberAlloc, setNewMemberAlloc] = useState<string>('50');

  const [expandedMilestones, setExpandedMilestones] = useState<Record<string, boolean>>({});

  const toggleMilestone = (mId: string) => {
    setExpandedMilestones(prev => ({ ...prev, [mId]: !prev[mId] }));
  };

  const findMatchedEmployee = (rawInput: string) => {
    const clean = rawInput.trim().toLowerCase();
    if (!clean) return undefined;
    return users.find(
      u =>
        u.id.toLowerCase() === clean ||
        u.email.toLowerCase() === clean ||
        u.name.toLowerCase() === clean
    );
  };

  const selectedPmUser = projectManagerName.trim()
    ? users.find(
        u =>
          u.name.toLowerCase() === projectManagerName.trim().toLowerCase() ||
          u.email.toLowerCase() === projectManagerName.trim().toLowerCase() ||
          u.id === projectManagerName.trim()
      )
    : undefined;

  const sortedActiveUsers = [...users]
    .filter(u => u.status === 'Active')
    .sort((a, b) => {
      const rank = (r: string) => (r === 'PROJECT_MANAGER' ? 0 : r === 'ADMIN' ? 1 : 2);
      return rank(a.role) - rank(b.role);
    });

  // Add Member
  const handleAddMember = () => {
    const trimmedInput = employeeInput.trim();
    if (!trimmedInput) {
      setFormError('Please select an employee or enter an employee name.');
      return;
    }

    const trimmedRole = newMemberRole.trim();
    if (!trimmedRole) {
      setFormError('Please select or enter a Project Role.');
      return;
    }

    const alloc = Number(newMemberAlloc);
    if (newMemberAlloc.trim() === '' || !Number.isFinite(alloc) || alloc < 1 || alloc > 100) {
      setFormError('Allocation percentage must be between 1% and 100%.');
      return;
    }

    const matchedUser = findMatchedEmployee(trimmedInput);

    if (matchedUser) {
      if (teamMembers.some(m => m.employeeId === matchedUser.id)) {
        setFormError('This employee is already assigned to the project team.');
        return;
      }
    } else if (
      teamMembers.some(m => m.name.trim().toLowerCase() === trimmedInput.toLowerCase())
    ) {
      setFormError('This team member is already in the assigned team list.');
      return;
    }

    const newMember: TeamMemberAssignment = matchedUser
      ? {
          employeeId: matchedUser.id,
          name: matchedUser.name,
          email: matchedUser.email,
          role: trimmedRole,
          allocationPercentage: Math.round(alloc),
          avatar: matchedUser.avatar
        }
      : {
          employeeId: `manual_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: trimmedInput,
          email: '',
          role: trimmedRole,
          allocationPercentage: Math.round(alloc),
          avatar: ''
        };

    setTeamMembers(prev => [...prev, newMember]);
    setEmployeeInput('');
    setNewMemberRole('');
    setNewMemberAlloc('50');
    setIsAddingMember(false);
    setFormError(null);
  };

  const handleRemoveMember = (targetIndex: number) => {
    const removed = teamMembers[targetIndex];
    setTeamMembers(prev => prev.filter((_, idx) => idx !== targetIndex));
    if (removed?.employeeId) {
      setMilestones(prev =>
        prev.map(m => ({
          ...m,
          tasks: m.tasks.map(t =>
            t.assigneeId === removed.employeeId ? { ...t, assigneeId: '' } : t
          )
        }))
      );
    }
  };

  // Add Milestone
  const handleAddMilestone = () => {
    const mNum = `M${milestones.length + 1}`;
    const newM = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      number: mNum,
      name: '',
      dueDate: '',
      tasks: []
    };
    setMilestones(prev => [...prev, newM]);
    setExpandedMilestones(prev => ({ ...prev, [newM.id]: true }));
  };

  const handleUpdateMilestone = (mId: string, patch: { name?: string; dueDate?: string }) => {
    setMilestones(prev =>
      prev.map(m => (m.id === mId ? { ...m, ...patch } : m))
    );
  };

  const handleRemoveMilestone = (mId: string) => {
    setMilestones(prev =>
      prev
        .filter(m => m.id !== mId)
        .map((m, idx) => ({ ...m, number: `M${idx + 1}` }))
    );
    setExpandedMilestones(prev => {
      const next = { ...prev };
      delete next[mId];
      return next;
    });
  };

  // Add Task to Milestone
  const handleAddTaskToMilestone = (mId: string) => {
    setMilestones(prev =>
      prev.map(m => {
        if (m.id !== mId) return m;
        return {
          ...m,
          tasks: [
            ...m.tasks,
            {
              id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: '',
              assigneeId: '',
              dueDate: '',
              status: 'Planned'
            }
          ]
        };
      })
    );
    setExpandedMilestones(prev => ({ ...prev, [mId]: true }));
  };

  const handleRemoveTask = (mId: string, taskId: string) => {
    setMilestones(prev =>
      prev.map(m => {
        if (m.id !== mId) return m;
        return {
          ...m,
          tasks: m.tasks.filter(t => t.id !== taskId)
        };
      })
    );
  };

  // Save / Submit handlers
  const handleSave = async (status: 'Draft' | 'Active') => {
    if (isSaving) return;
    setFormError(null);
    setSaveSuccess(null);

    const trimmedProjectName = projectName.trim();
    if (!trimmedProjectName) {
      setFormError('Please enter a Project Name.');
      return;
    }

    const finalClient = clientName.trim();
    const typedPm = projectManagerName.trim();

    if (status === 'Active') {
      if (!finalClient) {
        setFormError('Please select or enter a Client.');
        return;
      }
      if (!typedPm) {
        setFormError('Please select or enter a Project Manager.');
        return;
      }
      if (!startDate || Number.isNaN(Date.parse(startDate))) {
        setFormError('Please select a valid Start Date.');
        return;
      }
      if (!endDate || Number.isNaN(Date.parse(endDate))) {
        setFormError('Please select a valid End Date.');
        return;
      }
      if (endDate < startDate) {
        setFormError('End Date cannot be earlier than Start Date.');
        return;
      }
      if (!priority) {
        setFormError('Please select a Priority level.');
        return;
      }
    } else if (startDate && endDate && endDate < startDate) {
      setFormError('End Date cannot be earlier than Start Date.');
      return;
    }

    const matchedClient = clients.find(
      c =>
        c.name.trim().toLowerCase() === finalClient.toLowerCase() ||
        c.id.trim().toLowerCase() === finalClient.toLowerCase()
    );

    const matchedPmUser = typedPm
      ? users.find(
          u =>
            u.name.toLowerCase() === typedPm.toLowerCase() ||
            u.email.toLowerCase() === typedPm.toLowerCase() ||
            u.id === typedPm
        )
      : undefined;

    const invalidAlloc = teamMembers.find(
      m => !Number.isFinite(m.allocationPercentage) || m.allocationPercentage < 1 || m.allocationPercentage > 100
    );
    if (invalidAlloc) {
      setFormError(`Allocation percentage for "${invalidAlloc.name}" must be between 1% and 100%.`);
      return;
    }

    const assignedMembers = teamMembers.filter(m => m.name.trim() !== '');
    for (const m of milestones) {
      const mName = m.name.trim();
      if (!mName) {
        setFormError(`Please enter a name for milestone "${m.number}".`);
        return;
      }
      if (!m.dueDate.trim() || Number.isNaN(Date.parse(m.dueDate))) {
        setFormError(`Please select a valid due date for milestone "${m.number} • ${mName}".`);
        return;
      }
      if (startDate && m.dueDate < startDate) {
        setFormError(`Due date for milestone "${m.number} • ${mName}" cannot be earlier than the project start date.`);
        return;
      }

      for (const t of m.tasks) {
        const tName = t.name.trim();
        if (!tName) {
          setFormError(`Please enter a task name for all tasks under milestone "${m.number} • ${mName}".`);
          return;
        }
        if (!t.assigneeId.trim() || !assignedMembers.some(tm => tm.employeeId === t.assigneeId)) {
          setFormError(
            assignedMembers.length === 0
              ? `No team members assigned yet. Assign a team member and select an assignee for task "${tName}".`
              : `Please select an assigned team member for task "${tName}" under milestone "${m.number} • ${mName}".`
          );
          return;
        }
        if (!t.dueDate.trim() || Number.isNaN(Date.parse(t.dueDate))) {
          setFormError(`Please select a valid due date for task "${tName}" under milestone "${m.number} • ${mName}".`);
          return;
        }
        if (startDate && t.dueDate < startDate) {
          setFormError(`Due date for task "${tName}" cannot be earlier than the project start date.`);
          return;
        }
      }
    }

    const tempProjectId = `proj_${Date.now()}`;
    const allTasks: Task[] = [];
    const allMilestones: Milestone[] = [];

    milestones.forEach(m => {
      const mName = m.name.trim();
      const milestoneObj: Milestone = {
        id: m.id,
        projectId: tempProjectId,
        milestoneNumber: m.number,
        name: mName,
        dueDate: m.dueDate,
        status: 'Planned',
        progress: 0,
        ownerId: matchedPmUser?.id || '',
        ownerName: matchedPmUser?.name || typedPm,
        ownerAvatar: matchedPmUser?.avatar || ''
      };
      allMilestones.push(milestoneObj);

      m.tasks.forEach(t => {
        const assignedMember = assignedMembers.find(tm => tm.employeeId === t.assigneeId)!;
        const assignedUser = users.find(u => u.id === t.assigneeId);
        allTasks.push({
          id: `TSK-${Math.floor(1000 + Math.random() * 9000)}`,
          projectId: tempProjectId,
          milestoneId: milestoneObj.id,
          name: t.name.trim(),
          description: `Task under milestone ${mName}`,
          type: 'Development',
          priority: (priority as PriorityLevel) || 'Medium',
          assignedToId: assignedMember.employeeId,
          assignedToName: assignedUser?.name || assignedMember.name,
          assignedToAvatar: assignedUser?.avatar || assignedMember.avatar,
          startDate: startDate || '',
          dueDate: t.dueDate,
          status: t.status,
          progress: t.status === 'Completed' ? 100 : t.status === 'In Progress' ? 50 : 0,
          estimatedHours: 0,
          loggedHours: 0,
          labels: [mName]
        });
      });
    });

    const avgAllocation =
      assignedMembers.length > 0
        ? Math.round(
            assignedMembers.reduce((sum, m) => sum + m.allocationPercentage, 0) / assignedMembers.length
          )
        : 0;

    setIsSaving(true);
    try {
      const newProj = await createProject({
        name: trimmedProjectName,
        client: matchedClient?.name || finalClient,
        clientId: matchedClient?.id,
        projectManagerId: matchedPmUser?.id || '',
        projectManagerName: matchedPmUser?.name || typedPm,
        projectManagerAvatar: matchedPmUser?.avatar || '',
        description: projectDescription.trim(),
        startDate,
        endDate,
        priority,
        status,
        allocationPercentage: avgAllocation,
        progress: 0,
        teamMembers: assignedMembers,
        milestones: allMilestones,
        tasks: allTasks,
        technologies: []
      });

      setSelectedProjectId(newProj.id);
      setSaveSuccess(
        status === 'Draft'
          ? `Draft "${newProj.name}" saved successfully.`
          : `Project "${newProj.name}" created and assigned successfully.`
      );

      if (onSuccess) {
        redirectTimerRef.current = window.setTimeout(() => {
          onSuccess();
        }, 900);
      }
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Failed to save project. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Dynamic summary counts
  const totalMembers = teamMembers.length;
  const totalMilestonesCount = milestones.length;
  const totalTasksCount = milestones.reduce(
    (acc, m) => acc + m.tasks.filter(t => t.name.trim() !== '').length,
    0
  );

  const filteredClients = clients.filter(
    c => !clientName.trim() || c.name.toLowerCase().includes(clientName.trim().toLowerCase())
  );

  const filteredPmUsers = sortedActiveUsers.filter(
    u =>
      !projectManagerName.trim() ||
      u.name.toLowerCase().includes(projectManagerName.trim().toLowerCase()) ||
      u.title.toLowerCase().includes(projectManagerName.trim().toLowerCase())
  );

  const priorityDotColor =
    priority === 'High'
      ? 'bg-rose-500'
      : priority === 'Medium'
      ? 'bg-amber-500'
      : priority === 'Low'
      ? 'bg-emerald-500'
      : 'bg-slate-300';

  return (
    <div className="min-h-full flex flex-col px-2.5 py-2 sm:px-3 max-w-[1440px] mx-auto gap-2">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <div>
          <h1 className="text-lg font-bold text-[#0f172a] tracking-tight leading-tight">
            Create Project
          </h1>
          <p className="text-[11px] text-[#3b5998]">
            Set up your project, assign your team and plan milestone-based tasks
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave('Draft')}
            className="px-3 py-1 bg-white border border-slate-200 text-blue-600 font-semibold text-xs rounded-lg hover:bg-slate-50 transition shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            {isSaving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave('Active')}
            className="px-3 py-1 bg-[#0066ff] hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition shadow-sm shadow-blue-600/20 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            {isSaving ? 'Saving...' : 'Create & Assign'}
          </button>
        </div>
      </div>

      {formError && (
        <div className="px-2.5 py-1 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium">
            <Info className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>{formError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="text-rose-500 hover:text-rose-800 font-bold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {saveSuccess && (
        <div className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccess(null)}
            className="text-emerald-600 hover:text-emerald-800 font-bold shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/*  (Project Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-stretch">
        <div className="lg:col-span-9 flex flex-col gap-2">
          {/* STEP 1: Project Details */}
          <section className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-5 h-5 rounded-full bg-[#0066ff] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                1
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h2 className="text-sm font-bold text-[#0f172a] leading-tight">Project Details</h2>
                <p className="text-[11px] text-[#3b5998]/85">
                  Enter basic details about the project
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-2.5 gap-y-2">
              {/* Project Name */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-800 mb-0.5">
                  Project Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={e => setProjectName(e.target.value)}
                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition"
                  placeholder="Enter project name"
                />
              </div>

              {/* Client Dropdown + Free Input */}
              <div ref={clientBoxRef} className="relative">
                <label className="block text-[11px] font-semibold text-slate-800 mb-0.5">
                  Client <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={clientName}
                    onFocus={() => setClientDropdownOpen(true)}
                    onChange={e => {
                      setClientName(e.target.value);
                      setClientDropdownOpen(true);
                    }}
                    placeholder="Select Client"
                    className="w-full pl-2 pr-7 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition"
                  />
                  <button
                    type="button"
                    aria-label="Toggle Client Options"
                    onClick={() => setClientDropdownOpen(prev => !prev)}
                    className="absolute inset-y-0 right-0 px-2 flex items-center text-slate-500 hover:text-slate-700"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {clientDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto py-1">
                    {(filteredClients.length > 0 ? filteredClients : clients).map(c => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setClientName(c.name);
                          setClientDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 flex items-center justify-between ${
                          clientName.trim().toLowerCase() === c.name.toLowerCase()
                            ? 'bg-blue-50/80 text-blue-700 font-semibold'
                            : 'text-slate-700'
                        }`}
                      >
                        <span>{c.name}</span>
                        {c.industry && (
                          <span className="text-[10px] text-slate-400">{c.industry}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Project Manager with Avatar inside input */}
              <div ref={pmBoxRef} className="relative">
                <label className="block text-[11px] font-semibold text-slate-800 mb-0.5">
                  Project Manager <span className="text-rose-500">*</span>
                </label>
                <div className="relative flex items-center">
                  {selectedPmUser && (
                    <div className="absolute left-2 pointer-events-none">
                      <UserAvatar name={selectedPmUser.name} size="xs" role={selectedPmUser.role} />
                    </div>
                  )}
                  <input
                    type="text"
                    value={projectManagerName}
                    onFocus={() => setPmDropdownOpen(true)}
                    onChange={e => {
                      setProjectManagerName(e.target.value);
                      setPmDropdownOpen(true);
                    }}
                    placeholder="Select Project Manager"
                    className={`w-full ${
                      selectedPmUser ? 'pl-8' : 'pl-2'
                    } pr-7 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition`}
                  />
                  <button
                    type="button"
                    aria-label="Toggle Project Manager Options"
                    onClick={() => setPmDropdownOpen(prev => !prev)}
                    className="absolute inset-y-0 right-0 px-2 flex items-center text-slate-500 hover:text-slate-700"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {pmDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-52 overflow-y-auto py-1">
                    {(filteredPmUsers.length > 0 ? filteredPmUsers : sortedActiveUsers).map(u => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          setProjectManagerName(u.name);
                          setPmDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 flex items-center gap-2 ${
                          projectManagerName.trim().toLowerCase() === u.name.toLowerCase()
                            ? 'bg-blue-50/80 text-blue-700 font-semibold'
                            : 'text-slate-700'
                        }`}
                      >
                        <UserAvatar name={u.name} size="xs" role={u.role} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium">{u.name}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {u.title || u.role}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Start Date */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-800 mb-0.5">
                  Start Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className={`w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition ${
                    !startDate ? 'text-slate-400' : 'text-slate-900'
                  }`}
                />
              </div>

              {/* End Date */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-800 mb-0.5">
                  End Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  className={`w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition ${
                    !endDate ? 'text-slate-400' : 'text-slate-900'
                  }`}
                />
              </div>

              {/* Priority with Colored Dot */}
              <div ref={priorityBoxRef} className="relative">
                <label className="block text-[11px] font-semibold text-slate-800 mb-0.5">
                  Priority <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setPriorityDropdownOpen(prev => !prev)}
                  className="w-full px-2 py-1 bg-white border border-slate-200 rounded-md text-xs flex items-center justify-between focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition"
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${priorityDotColor}`} />
                    <span
                      className={
                        priority === 'High'
                          ? 'text-rose-600 font-medium'
                          : priority
                          ? 'text-slate-900 font-medium'
                          : 'text-slate-400'
                      }
                    >
                      {priority || 'Select Priority'}
                    </span>
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                </button>

                {priorityDropdownOpen && (
                  <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg py-1">
                    {(['High', 'Medium', 'Low'] as PriorityLevel[]).map(level => {
                      const dotClass =
                        level === 'High'
                          ? 'bg-rose-500'
                          : level === 'Medium'
                          ? 'bg-amber-500'
                          : 'bg-emerald-500';
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => {
                            setPriority(level);
                            setPriorityDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 flex items-center gap-2 ${
                            priority === level
                              ? 'bg-blue-50/80 font-semibold text-blue-700'
                              : 'text-slate-700'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full ${dotClass}`} />
                          <span>{level}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Project Description (full width textarea matching mockup) */}
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-800 mb-0.5">
                  Project Description
                </label>
                <textarea
                  rows={2}
                  value={projectDescription}
                  onChange={e => setProjectDescription(e.target.value)}
                  placeholder="Enter brief project scope and objectives..."
                  className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition resize-y"
                />
              </div>
            </div>
          </section>

          {/* STEP 2: Assign Team */}
          <section className="flex-1 bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-5 h-5 rounded-full bg-[#0066ff] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  2
                </div>
                <div className="flex flex-wrap items-baseline gap-x-2 min-w-0">
                  <h2 className="text-sm font-bold text-[#0f172a] leading-tight">Assign Team</h2>
                  <p className="text-[11px] text-[#3b5998]/85">
                    Add team members and define their allocation for this project
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAddingMember(prev => !prev)}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white text-blue-600 hover:bg-blue-50 rounded-md text-xs font-semibold border border-slate-200 hover:border-blue-400 transition shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Member</span>
              </button>
            </div>

            {/* Inline Add Member Form */}
            {isAddingMember && (
              <div className="p-2 bg-slate-50 rounded-lg border border-blue-200 mb-1.5 grid grid-cols-1 sm:grid-cols-4 gap-1.5 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                    Member
                  </label>
                  <input
                    type="text"
                    list="employee-suggestions"
                    value={employeeInput}
                    onChange={e => setEmployeeInput(e.target.value)}
                    placeholder="Select or type name..."
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                  />
                  <datalist id="employee-suggestions">
                    {users.map(u => (
                      <option key={u.id} value={u.name}>
                        {u.title} ({u.email})
                      </option>
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                    Project Role
                  </label>
                  <input
                    type="text"
                    list="project-role-suggestions"
                    value={newMemberRole}
                    onChange={e => setNewMemberRole(e.target.value)}
                    placeholder="Select or enter role..."
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                    Allocation %
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={newMemberAlloc}
                    onChange={e => setNewMemberAlloc(e.target.value)}
                    placeholder="1 - 100"
                    className="w-full px-2 py-1 bg-white border border-slate-300 rounded-md text-xs text-slate-900"
                  />
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddMember}
                    className="flex-1 py-1 bg-[#0066ff] text-white font-semibold text-xs rounded-md hover:bg-blue-700 transition whitespace-nowrap"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingMember(false);
                      setEmployeeInput('');
                      setNewMemberRole('');
                      setNewMemberAlloc('50');
                    }}
                    className="px-2 py-1 bg-slate-200 text-slate-700 text-xs font-medium rounded-md hover:bg-slate-300 transition whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <datalist id="project-role-suggestions">
              {PRESET_ROLES.map(r => (
                <option key={r} value={r} />
              ))}
            </datalist>

            <div className="flex-1 flex flex-col overflow-x-auto">
              {teamMembers.length === 0 ? (
                <div className="flex-1 min-h-[115px] px-3 py-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-center">
                  <p className="text-xs font-semibold text-slate-700">No team members assigned yet</p>
                  <p className="text-[11px] text-slate-400 mt-0.5 max-w-sm">
                    Assign employees with their project role and allocation percentage so you can assign tasks to them.
                  </p>
                  {!isAddingMember && (
                    <button
                      type="button"
                      onClick={() => setIsAddingMember(true)}
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-600 border border-blue-200 rounded-md text-xs font-semibold transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add First Member</span>
                    </button>
                  )}
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-800 font-semibold text-xs">
                      <th className="py-1 pr-2.5 w-[30%]">Member</th>
                      <th className="py-1 pr-2.5 w-[28%]">Role</th>
                      <th className="py-1 pr-2.5 w-[32%]">Allocation</th>
                      <th className="py-1 text-right w-[10%]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teamMembers.map((member, index) => {
                      const roleOptions = PRESET_ROLES.includes(member.role)
                        ? PRESET_ROLES
                        : [member.role, ...PRESET_ROLES].filter(Boolean);

                      const barColorClass =
                        member.allocationPercentage >= 60
                          ? 'bg-[#0066ff]'
                          : member.allocationPercentage >= 45
                          ? 'bg-emerald-500'
                          : 'bg-amber-500';

                      return (
                        <tr
                          key={member.employeeId || `manual-${member.name.toLowerCase()}-${index}`}
                          className="group hover:bg-slate-50/70 transition"
                        >
                          <td className="py-1 pr-2.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <UserAvatar name={member.name} size="sm" />
                              <div className="min-w-0">
                                <div className="font-semibold text-[#0f172a] text-xs truncate">
                                  {member.name}
                                </div>
                                {member.employeeId.startsWith('manual_') && (
                                  <div className="text-[10px] text-slate-400">Manual</div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-1 pr-2.5">
                            <div className="relative max-w-[180px]">
                              <select
                                value={member.role}
                                onChange={e => {
                                  const newR = e.target.value;
                                  setTeamMembers(prev =>
                                    prev.map((m, idx) => (idx === index ? { ...m, role: newR } : m))
                                  );
                                }}
                                className="w-full appearance-none pl-2 pr-6 py-0.5 bg-white border border-slate-200 rounded-md text-xs text-slate-800 focus:outline-none focus:border-blue-600 cursor-pointer"
                              >
                                {roleOptions.map(role => (
                                  <option key={role} value={role}>
                                    {role}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                          </td>
                          <td className="py-1 pr-2.5">
                            <div className="flex items-center gap-2">
                              <div className="flex items-center shrink-0">
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={member.allocationPercentage}
                                  onChange={e => {
                                    const parsed = Number(e.target.value);
                                    const clamped = Number.isFinite(parsed)
                                      ? Math.max(0, Math.min(100, Math.round(parsed)))
                                      : 0;
                                    setTeamMembers(prev =>
                                      prev.map((m, idx) =>
                                        idx === index ? { ...m, allocationPercentage: clamped } : m
                                      )
                                    );
                                  }}
                                  className="w-9 text-right font-semibold text-slate-800 text-xs tabular-nums bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blue-600 focus:outline-none"
                                />
                                <span className="text-xs font-semibold text-slate-700">%</span>
                              </div>
                              <div className="flex-1 max-w-[175px] min-w-[70px] bg-slate-100 h-2 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${barColorClass}`}
                                  style={{
                                    width: `${Math.min(100, Math.max(0, member.allocationPercentage))}%`
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-1 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(index)}
                              className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition"
                              title="Remove Member"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Project Summary Card + Info Callout */}
        <aside className="lg:col-span-3 flex flex-col gap-2">
          <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs">
            <h3 className="text-xs font-bold text-[#0f172a] tracking-tight mb-2">
              Project Summary
            </h3>

            <div className="space-y-2">
              {/* Stat 1: Team Members */}
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <Folder className="w-3.5 h-3.5" />
                </div>
                <div className="flex items-baseline gap-1.5">
                  <div className="text-sm font-bold text-[#0f172a] tabular-nums leading-tight">
                    {totalMembers}
                  </div>
                  <div className="text-[11px] text-[#3b5998]/85">
                    Team Members
                  </div>
                </div>
              </div>

              {/* Stat 2: Milestones */}
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <Flag className="w-3.5 h-3.5" />
                </div>
                <div className="flex items-baseline gap-1.5">
                  <div className="text-sm font-bold text-[#0f172a] tabular-nums leading-tight">
                    {totalMilestonesCount}
                  </div>
                  <div className="text-[11px] text-[#3b5998]/85">
                    Milestones
                  </div>
                </div>
              </div>

              {/* Stat 3: Tasks */}
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <FileCheck className="w-3.5 h-3.5" />
                </div>
                <div className="flex items-baseline gap-1.5">
                  <div className="text-sm font-bold text-[#0f172a] tabular-nums leading-tight">
                    {totalTasksCount}
                  </div>
                  <div className="text-[11px] text-[#3b5998]/85">
                    Tasks
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Info notice box */}
          <div className="p-2.5 bg-[#f4f7fb] border border-slate-200/90 rounded-xl flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
            <p className="text-[11px] text-[#334155] leading-snug">
              Team members can update task status, log time and submit work for milestone approval.
            </p>
          </div>
        </aside>
      </div>

      {/* Bottom Full-Width Band: STEP 3 Milestones & Tasks */}
      <section className="w-full flex-1 min-h-[220px] bg-white rounded-xl border border-slate-200/90 p-3 shadow-2xs flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-5 h-5 rounded-full bg-[#0066ff] text-white font-bold text-[11px] flex items-center justify-center shrink-0">
              3
            </div>
            <div className="flex flex-wrap items-baseline gap-x-2 min-w-0">
              <h2 className="text-sm font-bold text-[#0f172a] leading-tight">
                Milestones &amp; Tasks
              </h2>
              <p className="text-[11px] text-[#3b5998]/85">
                Define project milestones and add tasks with assignees and due dates
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddMilestone}
            className="inline-flex items-center gap-1 px-2 py-0.5 bg-white text-blue-600 hover:bg-blue-50 rounded-md text-xs font-semibold border border-slate-200 hover:border-blue-400 transition shrink-0 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Milestone</span>
          </button>
        </div>

        <div className="flex-1 flex flex-col overflow-x-auto">
          {milestones.length === 0 ? (
            <div className="flex-1 min-h-[160px] px-4 py-6 flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50 text-center">
              <p className="text-xs font-semibold text-slate-700">No milestones added yet</p>
              <p className="text-[11px] text-slate-400 mt-0.5 max-w-md">
                Break the project into delivery milestones and schedule tasks with team assignees and due dates.
              </p>
              <button
                type="button"
                onClick={handleAddMilestone}
                className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-600 border border-blue-200 rounded-md text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Milestone</span>
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-800 font-semibold text-xs">
                  <th className="py-1 pl-7 pr-2.5 w-[34%]">Task</th>
                  <th className="py-1 pr-2.5 w-[22%]">Assigned To</th>
                  <th className="py-1 pr-2.5 w-[16%]">Due Date</th>
                  <th className="py-1 pr-2.5 w-[14%]">Status</th>
                  <th className="py-1 pr-2 text-right w-[14%]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {milestones.map(milestone => {
                  const isExpanded = expandedMilestones[milestone.id];
                  const assignedTeamMembers = teamMembers.filter(tm => tm.name.trim() !== '');

                  return (
                    <React.Fragment key={milestone.id}>
                      {/* Milestone Group Row */}
                      <tr
                        className="bg-[#eff4fb]/80 border-b border-slate-200/80 cursor-pointer hover:bg-[#e5eefb]/70 transition"
                        onClick={() => toggleMilestone(milestone.id)}
                      >
                        <td className="py-1 pl-2 pr-2.5" colSpan={2}>
                          <div className="flex items-center gap-1.5">
                            <ChevronDown
                              className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform ${
                                isExpanded ? 'rotate-0' : '-rotate-90'
                              }`}
                            />
                            <span className="font-bold text-[#0f172a] text-xs shrink-0">
                              {milestone.number} ·
                            </span>
                            <input
                              type="text"
                              value={milestone.name}
                              placeholder="Milestone name"
                              onClick={e => e.stopPropagation()}
                              onChange={e =>
                                handleUpdateMilestone(milestone.id, { name: e.target.value })
                              }
                              className="bg-white/80 hover:bg-white focus:bg-white border border-transparent focus:border-blue-500 rounded px-1.5 py-0.5 font-bold text-[#0f172a] text-xs placeholder:text-slate-400 placeholder:font-normal focus:outline-none w-full max-w-[260px]"
                            />
                          </div>
                        </td>
                        <td className="py-1 pr-2.5" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-semibold text-slate-600">Due</span>
                            <input
                              type="date"
                              value={milestone.dueDate}
                              onChange={e =>
                                handleUpdateMilestone(milestone.id, { dueDate: e.target.value })
                              }
                              className={`bg-white border border-slate-200 rounded-md px-1.5 py-0.5 text-xs focus:outline-none focus:border-blue-500 ${
                                !milestone.dueDate
                                  ? 'text-slate-400'
                                  : 'text-slate-800 font-semibold'
                              }`}
                            />
                          </div>
                        </td>
                        <td className="py-1 pr-2.5">
                          <span className="text-xs text-slate-600 font-medium tabular-nums">
                            {milestone.tasks.length}{' '}
                            {milestone.tasks.length === 1 ? 'Task' : 'Tasks'}
                          </span>
                        </td>
                        <td className="py-1 pr-2 text-right" onClick={e => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleAddTaskToMilestone(milestone.id)}
                              className="px-2 py-0.5 bg-white border border-blue-400 text-blue-600 hover:bg-blue-50 font-semibold rounded-md text-[11px] inline-flex items-center gap-1 transition whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Task</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMilestone(milestone.id)}
                              className="p-0.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                              title="Remove Milestone"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Task Rows under Milestone */}
                      {isExpanded &&
                        (milestone.tasks.length === 0 ? (
                          <tr className="border-b border-slate-100 bg-white">
                            <td colSpan={5} className="py-1.5 text-center text-xs text-slate-400">
                              No tasks added under {milestone.number} yet. Click &quot;+ Add Task&quot;.
                            </td>
                          </tr>
                        ) : (
                          milestone.tasks.map(task => {
                            const assignee = assignedTeamMembers.find(
                              tm => tm.employeeId === task.assigneeId
                            );
                            const pillClasses =
                              task.status === 'Completed'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : task.status === 'In Progress'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200';
                            const dotClasses =
                              task.status === 'Completed'
                                ? 'bg-emerald-500'
                                : task.status === 'In Progress'
                                ? 'bg-amber-500'
                                : 'bg-[#0066ff]';

                            return (
                              <tr
                                key={task.id}
                                className="border-b border-slate-100 bg-white hover:bg-slate-50/60 transition"
                              >
                                <td className="py-1 pl-7 pr-2.5">
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="checkbox"
                                      checked={task.status === 'Completed'}
                                      onChange={e => {
                                        const nextStatus = e.target.checked
                                          ? 'Completed'
                                          : 'Planned';
                                        setMilestones(prev =>
                                          prev.map(m =>
                                            m.id !== milestone.id
                                              ? m
                                              : {
                                                  ...m,
                                                  tasks: m.tasks.map(t =>
                                                    t.id === task.id
                                                      ? { ...t, status: nextStatus }
                                                      : t
                                                  )
                                                }
                                          )
                                        );
                                      }}
                                      className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                                    />
                                    <input
                                      type="text"
                                      value={task.name}
                                      placeholder="Task name"
                                      onChange={e => {
                                        const val = e.target.value;
                                        setMilestones(prev =>
                                          prev.map(m =>
                                            m.id !== milestone.id
                                              ? m
                                              : {
                                                  ...m,
                                                  tasks: m.tasks.map(t =>
                                                    t.id === task.id ? { ...t, name: val } : t
                                                  )
                                                }
                                          )
                                        );
                                      }}
                                      className={`w-full min-w-[140px] bg-transparent border border-transparent focus:border-blue-500 rounded px-1.5 py-0.5 text-xs focus:outline-none ${
                                        task.status === 'Completed'
                                          ? 'line-through text-slate-400'
                                          : 'text-slate-800 font-medium'
                                      }`}
                                    />
                                  </div>
                                </td>
                                <td className="py-1 pr-2.5">
                                  <div className="flex items-center gap-1.5">
                                    {assignee && <UserAvatar name={assignee.name} size="xs" />}
                                    <select
                                      value={assignee ? task.assigneeId : ''}
                                      onChange={e => {
                                        const aId = e.target.value;
                                        setMilestones(prev =>
                                          prev.map(m =>
                                            m.id !== milestone.id
                                              ? m
                                              : {
                                                  ...m,
                                                  tasks: m.tasks.map(t =>
                                                    t.id === task.id
                                                      ? { ...t, assigneeId: aId }
                                                      : t
                                                  )
                                                }
                                          )
                                        );
                                      }}
                                      className={`bg-transparent border border-transparent hover:border-slate-200 focus:border-blue-500 rounded px-1 py-0.5 text-xs focus:outline-none cursor-pointer max-w-[165px] ${
                                        !assignee
                                          ? 'text-slate-400'
                                          : 'text-slate-800 font-medium'
                                      }`}
                                    >
                                      <option value="" disabled>
                                        {assignedTeamMembers.length === 0
                                          ? 'Assign team first'
                                          : 'Select employee'}
                                      </option>
                                      {assignedTeamMembers.map(tm => (
                                        <option
                                          key={tm.employeeId}
                                          value={tm.employeeId}
                                          className="text-slate-800"
                                        >
                                          {tm.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </td>
                                <td className="py-1 pr-2.5">
                                  <div className="inline-flex items-center gap-1">
                                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <input
                                      type="date"
                                      value={task.dueDate}
                                      onChange={e => {
                                        const d = e.target.value;
                                        setMilestones(prev =>
                                          prev.map(m =>
                                            m.id !== milestone.id
                                              ? m
                                              : {
                                                  ...m,
                                                  tasks: m.tasks.map(t =>
                                                    t.id === task.id ? { ...t, dueDate: d } : t
                                                  )
                                                }
                                          )
                                        );
                                      }}
                                      className={`bg-transparent border border-slate-200 rounded-md px-1.5 py-0.5 text-xs focus:outline-none focus:border-blue-500 ${
                                        !task.dueDate ? 'text-slate-400' : 'text-slate-700'
                                      }`}
                                    />
                                  </div>
                                </td>
                                <td className="py-1 pr-2.5">
                                  <div
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${pillClasses}`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${dotClasses}`} />
                                    <select
                                      value={task.status}
                                      onChange={e => {
                                        const nextStatus = e.target.value as
                                          | 'Planned'
                                          | 'In Progress'
                                          | 'Completed';
                                        setMilestones(prev =>
                                          prev.map(m =>
                                            m.id !== milestone.id
                                              ? m
                                              : {
                                                  ...m,
                                                  tasks: m.tasks.map(t =>
                                                    t.id === task.id
                                                      ? { ...t, status: nextStatus }
                                                      : t
                                                  )
                                                }
                                          )
                                        );
                                      }}
                                      className="bg-transparent border-0 text-[11px] font-semibold py-0 pl-0 pr-0.5 focus:ring-0 focus:outline-none cursor-pointer"
                                    >
                                      <option value="Planned" className="text-slate-800">
                                        Planned
                                      </option>
                                      <option value="In Progress" className="text-slate-800">
                                        In Progress
                                      </option>
                                      <option value="Completed" className="text-slate-800">
                                        Completed
                                      </option>
                                    </select>
                                  </div>
                                </td>
                                <td className="py-1 pr-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveTask(milestone.id, task.id)}
                                    className="p-0.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                                    title="Remove Task"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
