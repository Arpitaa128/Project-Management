import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { PriorityLevel, Project, ProjectStatus, TeamMemberAssignment } from '../types';
import { UserAvatar } from './UserAvatar';
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  ChevronRight,
  FolderPlus,
  Loader2,
  Plus,
  Trash2,
  X
} from 'lucide-react';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (project: Project) => void;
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

function toInputDate(dateObj: Date): string {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPreviewProjectKey(name: string): string {
  const words = name
    .replace(/&/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'PRJ';
  const first = words[0].replace(/[^A-Za-z0-9]/g, '');
  if (first.length >= 2 && first.length <= 4 && first === first.toUpperCase()) {
    return first;
  }
  if (words.length >= 2) {
    return words
      .map(w => w.replace(/[^A-Za-z0-9]/g, '')[0] || '')
      .join('')
      .slice(0, 3)
      .toUpperCase();
  }
  return first.slice(0, 3).toUpperCase() || 'PRJ';
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  isOpen,
  onClose,
  onCreated
}) => {
  const { currentUser, users, clients, createProject } = useApp();

  const todayStr = useMemo(() => toInputDate(new Date()), []);
  const defaultEndDateStr = useMemo(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 30);
    return toInputDate(dt);
  }, []);

  // Form state
  const [projectName, setProjectName] = useState('');
  const [description, setDescription] = useState('');
  const [clientName, setClientName] = useState('');
  const [projectManagerName, setProjectManagerName] = useState('');
  const [selectedPmId, setSelectedPmId] = useState('');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(defaultEndDateStr);
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [status, setStatus] = useState<ProjectStatus>('Active');

  // Optional advanced team assignment state
  const [showTeamSection, setShowTeamSection] = useState(false);
  const [teamMembers, setTeamMembers] = useState<TeamMemberAssignment[]>([]);
  const [employeeInput, setEmployeeInput] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberAlloc, setNewMemberAlloc] = useState('50');

  // UI / submission state
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  // Dropdown state & refs
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [pmDropdownOpen, setPmDropdownOpen] = useState(false);
  const clientBoxRef = useRef<HTMLDivElement>(null);
  const pmBoxRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Reset form each time modal opens
  useEffect(() => {
    if (!isOpen) return;
    setProjectName('');
    setDescription('');
    setClientName('');
    setProjectManagerName('');
    setSelectedPmId('');
    setStartDate(todayStr);
    setEndDate(defaultEndDateStr);
    setPriority('Medium');
    setStatus('Active');
    setShowTeamSection(false);
    setTeamMembers([]);
    setEmployeeInput('');
    setNewMemberRole('');
    setNewMemberAlloc('50');
    setFormError(null);
    setClientDropdownOpen(false);
    setPmDropdownOpen(false);
    isSubmittingRef.current = false;
    setIsSubmitting(false);

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen, todayStr, defaultEndDateStr]);

  // Close dropdowns on outside mousedown
  useEffect(() => {
    if (!isOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (clientBoxRef.current && !clientBoxRef.current.contains(target)) {
        setClientDropdownOpen(false);
      }
      if (pmBoxRef.current && !pmBoxRef.current.contains(target)) {
        setPmDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [isOpen]);

  // Close modal on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmittingRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const sortedActiveUsers = useMemo(() => {
    return [...users]
      .filter(u => u.status === 'Active')
      .sort((a, b) => {
        const rank = (r: string) => (r === 'PROJECT_MANAGER' ? 0 : r === 'ADMIN' ? 1 : 2);
        return rank(a.role) - rank(b.role);
      });
  }, [users]);

  const resolvePmUser = (rawInput: string, preferredId?: string) => {
    const normalized = rawInput.trim().replace(/\s+/g, ' ').toLowerCase();
    if (preferredId) {
      const byId = users.find(u => u.id === preferredId);
      if (
        byId &&
        (!normalized || byId.name.trim().replace(/\s+/g, ' ').toLowerCase() === normalized)
      ) {
        return byId;
      }
    }
    if (!normalized) return undefined;
    return users.find(
      u =>
        u.id.toLowerCase() === normalized ||
        u.email.trim().toLowerCase() === normalized ||
        u.name.trim().replace(/\s+/g, ' ').toLowerCase() === normalized
    );
  };

  const selectedPmUser = resolvePmUser(projectManagerName, selectedPmId);

  const filteredClients = useMemo(
    () =>
      clients.filter(
        c => !clientName.trim() || c.name.toLowerCase().includes(clientName.trim().toLowerCase())
      ),
    [clients, clientName]
  );

  const filteredPmUsers = useMemo(
    () =>
      sortedActiveUsers.filter(
        u =>
          !projectManagerName.trim() ||
          u.name.toLowerCase().includes(projectManagerName.trim().toLowerCase()) ||
          u.email.toLowerCase().includes(projectManagerName.trim().toLowerCase()) ||
          u.title.toLowerCase().includes(projectManagerName.trim().toLowerCase())
      ),
    [sortedActiveUsers, projectManagerName]
  );

  const handleAddMember = () => {
    const trimmedInput = employeeInput.trim();
    if (!trimmedInput) {
      setFormError('Please select or enter an employee name before adding a team member.');
      return;
    }
    const trimmedRole = newMemberRole.trim() || 'Team Member';
    const alloc = Number(newMemberAlloc);
    if (!Number.isFinite(alloc) || alloc < 1 || alloc > 100) {
      setFormError('Team member allocation percentage must be between 1% and 100%.');
      return;
    }

    const clean = trimmedInput.toLowerCase();
    const matchedUser = users.find(
      u =>
        u.id.toLowerCase() === clean ||
        u.email.toLowerCase() === clean ||
        u.name.toLowerCase() === clean
    );

    if (matchedUser) {
      if (teamMembers.some(m => m.employeeId === matchedUser.id)) {
        setFormError('This employee is already in the team list.');
        return;
      }
    } else if (
      teamMembers.some(m => m.name.trim().toLowerCase() === trimmedInput.toLowerCase())
    ) {
      setFormError('This team member is already in the team list.');
      return;
    }

    const nextMember: TeamMemberAssignment = matchedUser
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

    setTeamMembers(prev => [...prev, nextMember]);
    setEmployeeInput('');
    setNewMemberRole('');
    setNewMemberAlloc('50');
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    if (currentUser?.role !== 'ADMIN') {
      setFormError('Only Administrators can create new projects.');
      return;
    }

    setFormError(null);

    const trimmedName = projectName.trim();
    if (!trimmedName) {
      setFormError('Project Name is required.');
      nameInputRef.current?.focus();
      return;
    }

    const trimmedClient = clientName.trim();
    if (!trimmedClient) {
      setFormError('Please select or enter a Client / Organization.');
      return;
    }

    const trimmedPm = projectManagerName.trim();
    if (status === 'Active' && !trimmedPm) {
      setFormError('Please select or assign a Project Manager.');
      return;
    }

    if (startDate && Number.isNaN(Date.parse(startDate))) {
      setFormError('Please enter a valid Start Date.');
      return;
    }
    if (endDate && Number.isNaN(Date.parse(endDate))) {
      setFormError('Please enter a valid End Date.');
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setFormError('End Date cannot be earlier than Start Date.');
      return;
    }

    const matchedClient = clients.find(
      c =>
        c.name.trim().toLowerCase() === trimmedClient.toLowerCase() ||
        c.id.trim().toLowerCase() === trimmedClient.toLowerCase()
    );

    const matchedPmUser = resolvePmUser(trimmedPm, selectedPmId);
    if (trimmedPm && !matchedPmUser) {
      setFormError(`Could not find an active employee matching "${trimmedPm}". Please select a Project Manager from the list.`);
      return;
    }

    const avgAllocation =
      teamMembers.length > 0
        ? Math.round(
            teamMembers.reduce((sum, m) => sum + m.allocationPercentage, 0) / teamMembers.length
          )
        : 0;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const created = await createProject({
        name: trimmedName,
        client: matchedClient?.name || trimmedClient,
        clientId: matchedClient?.id,
        projectManagerId: matchedPmUser?.id || currentUser.id,
        projectManagerName: matchedPmUser?.name || trimmedPm || currentUser.name,
        projectManagerEmail: matchedPmUser?.email || currentUser.email,
        projectManagerAvatar: matchedPmUser?.avatar || currentUser.avatar || '',
        description: description.trim(),
        startDate: startDate || todayStr,
        endDate: endDate || startDate || todayStr,
        priority,
        status,
        allocationPercentage: avgAllocation,
        progress: 0,
        teamMembers,
        milestones: [],
        tasks: [],
        technologies: []
      });

      onCreated(created);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to create project. Please try again.'
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const projectKeyPreview = getPreviewProjectKey(projectName);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4"
      onClick={e => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-modal-title"
    >
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-150">
        {/* Azure DevOps-Style Modal Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#1665ff]/10 border border-[#1665ff]/20 text-[#1665ff] flex items-center justify-center shrink-0">
              <FolderPlus className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2
                id="create-project-modal-title"
                className="text-base font-bold text-[#0f172a] leading-tight"
              >
                Create New Project
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Start a new project workspace and configure team & schedule details
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isSubmitting) onClose();
            }}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} noValidate className="flex-1 flex flex-col min-h-0">
          <div className="px-6 py-5 space-y-4 overflow-y-auto">
            {formError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="flex-1">{formError}</span>
              </div>
            )}

            {/* Project Name */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="new-project-name"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Project Name <span className="text-rose-500">*</span>
                </label>
                {projectName.trim() && (
                  <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                    Key: <span className="text-[#0f172a]">{projectKeyPreview}</span>
                  </span>
                )}
              </div>
              <input
                ref={nameInputRef}
                id="new-project-name"
                type="text"
                required
                value={projectName}
                onChange={e => {
                  setProjectName(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Enter project name"
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1665ff]/20 focus:border-[#1665ff] transition"
              />
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="new-project-description"
                className="block text-xs font-semibold text-slate-800 mb-1.5"
              >
                Description
              </label>
              <textarea
                id="new-project-description"
                rows={3}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Describe the project scope, goals, and key deliverables..."
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1665ff]/20 focus:border-[#1665ff] transition resize-y"
              />
            </div>

            {/* Project Configuration (Backend-supported fields) */}
            <div className="pt-1 border-t border-slate-100 space-y-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Project Configuration
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Client / Organization */}
                <div ref={clientBoxRef} className="relative">
                  <label
                    htmlFor="new-project-client"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Client / Organization <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="new-project-client"
                      type="text"
                      value={clientName}
                      onFocus={() => setClientDropdownOpen(true)}
                      onChange={e => {
                        setClientName(e.target.value);
                        setClientDropdownOpen(true);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Select or enter client"
                      className="w-full h-9 pl-3 pr-8 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1665ff]/20 focus:border-[#1665ff] transition"
                    />
                    <button
                      type="button"
                      aria-label="Toggle client options"
                      onClick={() => setClientDropdownOpen(prev => !prev)}
                      className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {clientDropdownOpen && (filteredClients.length > 0 || clients.length > 0) && (
                    <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-44 overflow-y-auto py-1">
                      {(filteredClients.length > 0 ? filteredClients : clients).map(c => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setClientName(c.name);
                            setClientDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 flex items-center justify-between cursor-pointer ${
                            clientName.trim().toLowerCase() === c.name.toLowerCase()
                              ? 'bg-blue-50/80 text-[#1665ff] font-semibold'
                              : 'text-slate-700'
                          }`}
                        >
                          <span className="truncate">{c.name}</span>
                          {c.industry && (
                            <span className="text-[10px] text-slate-400 ml-2 shrink-0">
                              {c.industry}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Project Manager */}
                <div ref={pmBoxRef} className="relative">
                  <label
                    htmlFor="new-project-manager"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Project Manager {status === 'Active' && <span className="text-rose-500">*</span>}
                  </label>
                  <div className="relative flex items-center">
                    {selectedPmUser && (
                      <div className="absolute left-2.5 pointer-events-none">
                        <UserAvatar
                          name={selectedPmUser.name}
                          size="xs"
                          role={selectedPmUser.role}
                        />
                      </div>
                    )}
                    <input
                      id="new-project-manager"
                      type="text"
                      value={projectManagerName}
                      onFocus={() => setPmDropdownOpen(true)}
                      onChange={e => {
                        setProjectManagerName(e.target.value);
                        setSelectedPmId('');
                        setPmDropdownOpen(true);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Select project manager"
                      className={`w-full h-9 ${
                        selectedPmUser ? 'pl-8' : 'pl-3'
                      } pr-8 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1665ff]/20 focus:border-[#1665ff] transition`}
                    />
                    <button
                      type="button"
                      aria-label="Toggle project manager options"
                      onClick={() => setPmDropdownOpen(prev => !prev)}
                      className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {pmDropdownOpen && sortedActiveUsers.length > 0 && (
                    <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-48 overflow-y-auto py-1">
                      {(filteredPmUsers.length > 0 ? filteredPmUsers : sortedActiveUsers).map(
                        u => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              setProjectManagerName(u.name);
                              setSelectedPmId(u.id);
                              setPmDropdownOpen(false);
                            }}
                            className={`w-full text-left px-3 py-1.5 text-xs hover:bg-blue-50 flex items-center gap-2 cursor-pointer ${
                              (selectedPmId
                                ? selectedPmId === u.id
                                : projectManagerName.trim().toLowerCase() === u.name.toLowerCase())
                                ? 'bg-blue-50/80 text-[#1665ff] font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            <UserAvatar name={u.name} size="xs" role={u.role} />
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-medium">{u.name}</div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {u.email} · {u.title || u.role}
                              </div>
                            </div>
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>

                {/* Start Date */}
                <div>
                  <label
                    htmlFor="new-project-start-date"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Start Date
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      id="new-project-start-date"
                      type="date"
                      value={startDate}
                      onChange={e => setStartDate(e.target.value)}
                      className="w-full h-9 pl-8 pr-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1665ff]/20 focus:border-[#1665ff] transition"
                    />
                  </div>
                </div>

                {/* End Date */}
                <div>
                  <label
                    htmlFor="new-project-end-date"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    End Date
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      id="new-project-end-date"
                      type="date"
                      value={endDate}
                      onChange={e => setEndDate(e.target.value)}
                      className="w-full h-9 pl-8 pr-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1665ff]/20 focus:border-[#1665ff] transition"
                    />
                  </div>
                </div>

                {/* Priority */}
                <div>
                  <label
                    htmlFor="new-project-priority"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Priority
                  </label>
                  <select
                    id="new-project-priority"
                    value={priority}
                    onChange={e => setPriority(e.target.value as PriorityLevel)}
                    className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1665ff]/20 focus:border-[#1665ff] transition"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                {/* Status */}
                <div>
                  <label
                    htmlFor="new-project-status"
                    className="block text-xs font-semibold text-slate-800 mb-1.5"
                  >
                    Status
                  </label>
                  <select
                    id="new-project-status"
                    value={status}
                    onChange={e => setStatus(e.target.value as ProjectStatus)}
                    className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1665ff]/20 focus:border-[#1665ff] transition"
                  >
                    <option value="Active">Active</option>
                    <option value="Draft">Draft</option>
                    <option value="On Hold">On Hold</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Collapsible Team Assignment (Azure DevOps "Advanced" style) */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setShowTeamSection(prev => !prev)}
                className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between text-xs font-semibold text-slate-700 transition cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {showTeamSection ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  <span>Advanced: Assign Team Members</span>
                </span>
              </button>

              {showTeamSection && (
                <div className="p-3.5 space-y-3 bg-white border-t border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Employee
                      </label>
                      <input
                        type="text"
                        list="modal-employee-options"
                        value={employeeInput}
                        onChange={e => setEmployeeInput(e.target.value)}
                        placeholder="Select or type name..."
                        className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:border-[#1665ff]"
                      />
                      <datalist id="modal-employee-options">
                        {sortedActiveUsers.map(u => (
                          <option key={u.id} value={u.name}>
                            {u.title} ({u.email})
                          </option>
                        ))}
                      </datalist>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Role
                      </label>
                      <input
                        type="text"
                        list="modal-role-options"
                        value={newMemberRole}
                        onChange={e => setNewMemberRole(e.target.value)}
                        placeholder="e.g. Data Engineer"
                        className="w-full h-8 px-2.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:border-[#1665ff]"
                      />
                      <datalist id="modal-role-options">
                        {PRESET_ROLES.map(r => (
                          <option key={r} value={r} />
                        ))}
                      </datalist>
                    </div>

                    <div className="sm:col-span-3 flex gap-1.5">
                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Alloc %
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={newMemberAlloc}
                          onChange={e => setNewMemberAlloc(e.target.value)}
                          className="w-full h-8 px-2 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:border-[#1665ff]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddMember}
                        className="h-8 px-2.5 mt-auto bg-slate-900 hover:bg-slate-800 text-white rounded-md text-xs font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0"
                        title="Add team member"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  {teamMembers.length > 0 && (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                      {teamMembers.map((member, index) => (
                        <div
                          key={`${member.employeeId}-${index}`}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <UserAvatar name={member.name} size="xs" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-800 truncate">
                                {member.name}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {member.role} · {member.allocationPercentage}%
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setTeamMembers(prev => prev.filter((_, idx) => idx !== index))
                            }
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                            aria-label={`Remove ${member.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!isSubmitting) onClose();
              }}
              disabled={isSubmitting}
              className="h-9 px-4 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-9 px-4 bg-[#1665ff] hover:bg-[#0f54db] text-white font-semibold text-xs rounded-lg shadow-xs inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create Project</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
