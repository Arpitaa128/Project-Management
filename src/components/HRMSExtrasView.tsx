import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Check, Shield, Bell } from 'lucide-react';

interface HRMSExtrasViewProps {
  section: 'settings';
}

export const HRMSExtrasView: React.FC<HRMSExtrasViewProps> = ({ section }) => {
  const { currentUser } = useApp();

  // Settings State
  const [emailDigest, setEmailDigest] = useState(true);
  const [projectAlerts, setProjectAlerts] = useState(true);
  const [timesheetReminders, setTimesheetReminders] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  return (
    <div className="px-5 py-3 max-w-[1600px] mx-auto space-y-3">
      {section === 'settings' && (
        <div className="space-y-3 max-w-4xl">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">System & Account Settings</h1>
            <p className="text-xs text-slate-500 mt-0.5">Manage notification preferences, display options, and security</p>
          </div>

          <form onSubmit={handleSaveSettings} className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-2.5 flex items-center gap-2">
                <Bell className="w-4 h-4 text-blue-600" />
                <span>Notification Preferences</span>
              </h3>
              <div className="space-y-2.5 text-xs">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={emailDigest}
                    onChange={e => setEmailDigest(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <div>
                    <div className="font-semibold text-slate-800">Daily Project & Task Digest</div>
                    <div className="text-slate-500 text-[11px]">Receive daily summary of tasks due and recent updates</div>
                  </div>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={projectAlerts}
                    onChange={e => setProjectAlerts(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <div>
                    <div className="font-semibold text-slate-800">Project Milestone & Status Alerts</div>
                    <div className="text-slate-500 text-[11px]">Instant alerts when a milestone is completed or marked at risk</div>
                  </div>
                </label>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={timesheetReminders}
                    onChange={e => setTimesheetReminders(e.target.checked)}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <div>
                    <div className="font-semibold text-slate-800">Timesheet Submission Reminder</div>
                    <div className="text-slate-500 text-[11px]">Remind every Friday at 5:00 PM to submit weekly timesheet</div>
                  </div>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-600" />
                <span>Security & Login</span>
              </h3>
              <div className="space-y-1 text-xs">
                <div className="text-slate-600">Logged in as <strong className="text-slate-900">{currentUser?.email}</strong></div>
                <div className="text-slate-500 text-[11px]">Two-factor authentication is enforced across QuikChex HRMS.</div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              {settingsSaved ? (
                <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                  <Check className="w-4 h-4" /> Preferences updated successfully
                </span>
              ) : <div />}
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition shadow-xs"
              >
                Save Preferences
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
