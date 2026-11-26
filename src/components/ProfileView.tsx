import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Mail,
  Phone,
  Edit2,
  Check,
  Save
} from 'lucide-react';
import { UserAvatar } from './UserAvatar';

export const ProfileView: React.FC = () => {
  const { currentUser, updateUser } = useApp();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [department, setDepartment] = useState(currentUser?.department || '');
  const [title, setTitle] = useState(currentUser?.title || '');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      await updateUser(currentUser.id, {
        name: name.trim(),
        phone: phone.trim() || undefined,
        department: department.trim() || undefined,
        title: title.trim() || undefined
      });
      setIsEditing(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="px-5 py-3 max-w-5xl mx-auto space-y-3">
      {/* Top Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Cover banner */}
        <div className="h-20 bg-gradient-to-r from-blue-700 via-indigo-600 to-blue-900 relative" />

        <div className="px-6 pb-5 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 -mt-8 sm:-mt-9 mb-4">
            <div className="flex items-end gap-3.5">
              <div className="ring-4 ring-white rounded-xl overflow-hidden shadow-md bg-white">
                <UserAvatar
                  name={name || currentUser?.name || 'User'}
                  className="w-16 h-16 text-lg font-bold bg-blue-600 text-white"
                />
              </div>
              <div className="pt-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900 leading-tight">{name || currentUser?.name}</h1>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    {currentUser?.role || 'EMPLOYEE'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {title || currentUser?.title || 'Team Member'} • {department || currentUser?.department || 'General'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {savedSuccess && (
                <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Changes saved
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setSaveError(null);
                  setIsEditing(!isEditing);
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  isEditing
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                }`}
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Cancel Editing' : 'Edit Profile'}</span>
              </button>
            </div>
          </div>

          {saveError && (
            <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {saveError}
            </div>
          )}

          {/* Quick info row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-t border-b border-slate-100 text-xs">
            <div>
              <span className="text-slate-400 block font-medium text-[11px]">Employee ID</span>
              <span className="text-slate-800 font-bold mt-0.5 block">{currentUser?.id || 'Unassigned'}</span>
            </div>
            <div>
              <span className="text-slate-400 block font-medium text-[11px]">Department</span>
              <span className="text-slate-800 font-semibold mt-0.5 block">{department || currentUser?.department || 'Not assigned'}</span>
            </div>
            <div>
              <span className="text-slate-400 block font-medium text-[11px]">Joined Date</span>
              <span className="text-slate-800 font-semibold mt-0.5 block">{currentUser?.joinDate || 'Not set'}</span>
            </div>
            <div>
              <span className="text-slate-400 block font-medium text-[11px]">Role / Designation</span>
              <span className="text-slate-800 font-semibold mt-0.5 block">{title || currentUser?.title || currentUser?.role || 'Employee'}</span>
            </div>
          </div>

          {/* Profile Form / Display */}
          {isEditing ? (
            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Official Email</label>
                  <input
                    type="email"
                    disabled
                    value={currentUser?.email || ''}
                    className="w-full text-xs px-3 py-1.5 border border-slate-200 bg-slate-50 text-slate-500 rounded-lg cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    placeholder="Enter phone number"
                    className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={department}
                    onChange={e => setDepartment(e.target.value)}
                    placeholder="Department name"
                    className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title / Designation</label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Job title or designation"
                  className="w-full text-xs px-3 py-1.5 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3.5 py-1.5 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="flex items-center gap-2.5 text-xs text-slate-600">
                  <Mail className="w-4 h-4 text-slate-400" />
                  <span>{currentUser?.email || 'No email set'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-600">
                  <Phone className="w-4 h-4 text-slate-400" />
                  <span>{phone || currentUser?.phone || 'Not provided'}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};
