import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { UserAvatar } from './UserAvatar';
import {
  Shield,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
  EyeOff,
  UserPlus
} from 'lucide-react';

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export const AdminManagementView: React.FC = () => {
  const { currentUser, users, clients, createUser, updateUser, deleteUser, createClient } = useApp();
  const [activeTab, setActiveTab] = useState<'users' | 'clients'>('users');
  const [searchTerm, setSearchTerm] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // User / Admin creation modal state
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'admin' | 'user'>('user');
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userConfirmPassword, setUserConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>('EMPLOYEE');
  const [userTitle, setUserTitle] = useState('');
  const [userDept, setUserDept] = useState('');
  const [userStatus, setUserStatus] = useState<'Active' | 'Inactive'>('Active');
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);

  // Client modal
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientIndustry, setClientIndustry] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [clientFormError, setClientFormError] = useState<string | null>(null);
  const [isSubmittingClient, setIsSubmittingClient] = useState(false);

  const openUserModal = (mode: 'admin' | 'user') => {
    setModalMode(mode);
    setUserName('');
    setUserEmail('');
    setUserPassword('');
    setUserConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setUserRole(mode === 'admin' ? 'ADMIN' : 'EMPLOYEE');
    setUserTitle(mode === 'admin' ? 'System Administrator' : '');
    setUserDept(mode === 'admin' ? 'Administration' : '');
    setUserStatus('Active');
    setUserFormError(null);
    setIsUserModalOpen(true);
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError(null);

    const cleanName = userName.trim();
    const cleanEmail = userEmail.trim();
    const cleanDept = userDept.trim();
    const cleanTitle = userTitle.trim();

    if (!cleanName) {
      setUserFormError('Full Name is required.');
      return;
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      setUserFormError('Please enter a valid official email address.');
      return;
    }

    if (users.some(u => u.email.trim().toLowerCase() === cleanEmail.toLowerCase())) {
      setUserFormError(`An account with email "${cleanEmail}" already exists.`);
      return;
    }

    if (userPassword.length < 6) {
      setUserFormError('Password must be at least 6 characters long.');
      return;
    }

    if (userPassword !== userConfirmPassword) {
      setUserFormError('Password and Confirm Password do not match.');
      return;
    }

    if (!cleanDept) {
      setUserFormError('Department is required.');
      return;
    }

    if (!cleanTitle) {
      setUserFormError('Designation is required.');
      return;
    }

    setIsSubmittingUser(true);
    try {
      const result = await createUser({
        name: cleanName,
        email: cleanEmail,
        password: userPassword,
        role: userRole,
        title: cleanTitle,
        department: cleanDept,
        avatar: '',
        status: userStatus,
        joinDate: new Date().toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        })
      });

      if (!result.success) {
        setUserFormError(result.error || 'Failed to create account.');
        return;
      }

      setIsUserModalOpen(false);
      setFeedbackBanner(
        `${userRole === 'ADMIN' ? 'Admin' : 'User'} account created for ${cleanName} (${cleanEmail}).`
      );
      window.setTimeout(() => setFeedbackBanner(null), 5000);
    } finally {
      setIsSubmittingUser(false);
    }
  };

  const handleCreateClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || isSubmittingClient) return;
    setClientFormError(null);
    setIsSubmittingClient(true);
    try {
      await createClient({
        name: clientName.trim(),
        industry: clientIndustry.trim() || 'Enterprise Services',
        contactPerson: clientContact.trim() || 'Account Lead',
        status: 'Active'
      });

      const savedName = clientName.trim();
      setIsClientModalOpen(false);
      setClientName('');
      setClientIndustry('');
      setClientContact('');
      setFeedbackBanner(`Client "${savedName}" registered successfully.`);
      window.setTimeout(() => setFeedbackBanner(null), 5000);
    } catch (err) {
      setClientFormError(err instanceof Error ? err.message : 'Failed to create client.');
    } finally {
      setIsSubmittingClient(false);
    }
  };

  const filteredUsers = users.filter(u => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      u.department.toLowerCase().includes(q) ||
      u.title.toLowerCase().includes(q)
    );
  });

  const filteredClients = clients.filter(c => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.industry || '').toLowerCase().includes(q) ||
      (c.contactPerson || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-purple-100 text-purple-700 font-semibold text-[11px] rounded-full mb-1">
            <Shield className="w-3 h-3" />
            <span>Admin Executive Console</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">Access & Directory Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure system roles, create Admin & employee accounts, clients, and portal permissions
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {activeTab === 'users' ? (
            <>
              <button
                type="button"
                onClick={() => openUserModal('admin')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs rounded-lg shadow-sm transition"
              >
                <Shield className="w-4 h-4" />
                <span>Add Admin Account</span>
              </button>
              <button
                type="button"
                onClick={() => openUserModal('user')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-sm transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add User Account</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsClientModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Client</span>
            </button>
          )}
        </div>
      </div>

      {feedbackBanner && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-200 pb-1.5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`pb-1.5 px-1 font-semibold text-xs border-b-2 transition ${
              activeTab === 'users' ? 'border-purple-600 text-purple-700' : 'border-transparent text-slate-500'
            }`}
          >
            User Accounts ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('clients')}
            className={`pb-1.5 px-1 font-semibold text-xs border-b-2 transition ${
              activeTab === 'clients' ? 'border-purple-600 text-purple-700' : 'border-transparent text-slate-500'
            }`}
          >
            Client Directory ({clients.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder={activeTab === 'users' ? 'Search users by name, email, role...' : 'Search clients...'}
            className="w-full pl-8 pr-3 py-1 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* USERS TABLE */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 px-3">User</th>
                  <th className="py-2 px-3">Assigned Role</th>
                  <th className="py-2 px-3">Designation & Department</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Join Date</th>
                  <th className="py-2 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={u.name} role={u.role} size="sm" />
                        <div>
                          <div className="font-bold text-slate-900">{u.name}</div>
                          <div className="text-[11px] text-slate-400">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={u.role}
                        onChange={e => updateUser(u.id, { role: e.target.value as UserRole })}
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold border ${
                          u.role === 'ADMIN'
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : u.role === 'PROJECT_MANAGER'
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="PROJECT_MANAGER">PROJECT_MANAGER</option>
                        <option value="EMPLOYEE">EMPLOYEE</option>
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-800">{u.title}</div>
                      <div className="text-[11px] text-slate-400">{u.department}</div>
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={u.status}
                        onChange={e =>
                          updateUser(u.id, { status: e.target.value as 'Active' | 'Inactive' })
                        }
                        disabled={u.id === currentUser?.id}
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          u.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        } disabled:opacity-80`}
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </td>
                    <td className="py-2 px-3 text-slate-500 whitespace-nowrap">{u.joinDate || 'Jan 2024'}</td>
                    <td className="py-2 px-3 text-right">
                      {u.id !== currentUser?.id ? (
                        <button
                          type="button"
                          onClick={() => deleteUser(u.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                          title="Delete User"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-400">Current</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CLIENTS TABLE */}
      {activeTab === 'clients' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-medium">
                  <th className="py-2 px-3">Company / Client</th>
                  <th className="py-2 px-3">Industry</th>
                  <th className="py-2 px-3">Contact Person</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400 text-xs">
                      No clients found matching the search filter.
                    </td>
                  </tr>
                ) : (
                  filteredClients.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50/60">
                      <td className="py-2 px-3 font-bold text-slate-900">{c.name}</td>
                      <td className="py-2 px-3 text-slate-600">{c.industry || 'Technology'}</td>
                      <td className="py-2 px-3 text-slate-700">{c.contactPerson || 'Account Lead'}</td>
                      <td className="py-2 px-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                          {c.status === 'Active' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Create Admin / User Account */}
      {isUserModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  {modalMode === 'admin' ? 'Add New Admin Account' : 'Create Enterprise User Account'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {modalMode === 'admin'
                    ? 'Provision a new Administrator account with full workspace management permissions.'
                    : 'Create a new account and assign role, department, and credentials.'}
                </p>
              </div>
              {modalMode === 'admin' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 text-[11px] font-bold">
                  <Shield className="w-3 h-3" />
                  ADMIN
                </span>
              )}
            </div>

            {userFormError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{userFormError}</span>
              </div>
            )}

            <form onSubmit={handleCreateUserSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={userName}
                    onChange={e => setUserName(e.target.value)}
                    placeholder="e.g. Imran Khan"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={userEmail}
                    onChange={e => setUserEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={userPassword}
                      onChange={e => setUserPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full pl-3 pr-9 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(prev => !prev)}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={userConfirmPassword}
                      onChange={e => setUserConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-3 pr-9 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(prev => !prev)}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Department *
                  </label>
                  <input
                    type="text"
                    required
                    value={userDept}
                    onChange={e => setUserDept(e.target.value)}
                    placeholder="e.g. Administration"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={userTitle}
                    onChange={e => setUserTitle(e.target.value)}
                    placeholder="e.g. System Administrator"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Role *
                  </label>
                  <select
                    value={userRole}
                    onChange={e => setUserRole(e.target.value as UserRole)}
                    className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="PROJECT_MANAGER">PROJECT_MANAGER</option>
                    <option value="EMPLOYEE">EMPLOYEE</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Account Status *
                  </label>
                  <select
                    value={userStatus}
                    onChange={e => setUserStatus(e.target.value as 'Active' | 'Inactive')}
                    className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-blue-600"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isSubmittingUser}
                  className={`flex-1 py-2.5 text-white font-semibold text-xs rounded-lg shadow-sm transition disabled:opacity-50 ${
                    userRole === 'ADMIN'
                      ? 'bg-purple-600 hover:bg-purple-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {isSubmittingUser
                    ? 'Creating Account...'
                    : userRole === 'ADMIN'
                    ? 'Create Admin Account'
                    : 'Create User Account'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-xs rounded-lg transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Client */}
      {isClientModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-slate-900 text-sm mb-3">Register New Enterprise Client</h3>
            {clientFormError && (
              <div className="mb-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{clientFormError}</span>
              </div>
            )}
            <form onSubmit={handleCreateClientSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company / Client Name</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={e => setClientName(e.target.value)}
                  placeholder="e.g. Acme Corp"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
                <input
                  type="text"
                  value={clientIndustry}
                  onChange={e => setClientIndustry(e.target.value)}
                  placeholder="e.g. FinTech / HealthCare"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Contact Person</label>
                <input
                  type="text"
                  value={clientContact}
                  onChange={e => setClientContact(e.target.value)}
                  placeholder="e.g. John Doe (VP Tech)"
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isSubmittingClient}
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-sm disabled:opacity-50"
                >
                  {isSubmittingClient ? 'Saving...' : 'Save Client'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClientFormError(null);
                    setIsClientModalOpen(false);
                  }}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-xs rounded-lg"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
