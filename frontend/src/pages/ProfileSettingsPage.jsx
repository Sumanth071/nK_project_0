import React, { useState } from 'react';
import { Save, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi, extractErrorMessage } from '../services/api';
import { RoleBadge } from '../components/StatusBadge';

export default function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [language, setLanguage] = useState(user?.preferred_language || 'en');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);
    try {
      await authApi.updateProfile({ full_name: fullName, preferred_language: language });
      await refreshUser();
      setProfileMsg('Profile preferences updated.');
    } catch (err) {
      setProfileErr(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (passwords.next.length < 8) {
      setPwErr('New password must be at least 8 characters.');
      return;
    }
    if (passwords.next !== passwords.confirm) {
      setPwErr('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await authApi.changePassword({
        current_password: passwords.current,
        new_password: passwords.next,
      });
      setPasswords({ current: '', next: '', confirm: '' });
      setPwMsg('Password changed successfully.');
    } catch (err) {
      setPwErr(extractErrorMessage(err, 'Password change failed.'));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold gradient-title">Profile Settings</h1>
          <p className="text-sm text-slate-500">Manage your identity, language, and credentials.</p>
        </div>
        <RoleBadge role={user?.role} />
      </div>

      <form onSubmit={handleProfileSave} className="saas-card p-6 space-y-4">
        <h2 className="text-base font-bold text-navy-900">Account Details</h2>
        {profileErr && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {profileErr}
          </div>
        )}
        {profileMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
            {profileMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-field mt-1.5"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600">Email</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="input-field mt-1.5 bg-slate-100 text-slate-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-600">
            Preferred Language
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="input-field mt-1.5 max-w-xs"
          >
            <option value="en">English</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="te">Telugu (తెలుగు)</option>
          </select>
        </div>

        <button type="submit" disabled={savingProfile} className="btn-primary">
          {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Profile
        </button>
      </form>

      <form onSubmit={handlePasswordChange} className="saas-card p-6 space-y-4">
        <h2 className="text-base font-bold text-navy-900">Security & Password</h2>
        {pwErr && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
            {pwErr}
          </div>
        )}
        {pwMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
            {pwMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600">
              Current Password
            </label>
            <input
              type="password"
              value={passwords.current}
              onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
              className="input-field mt-1.5"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600">
              New Password
            </label>
            <input
              type="password"
              value={passwords.next}
              onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
              className="input-field mt-1.5"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600">
              Confirm Password
            </label>
            <input
              type="password"
              value={passwords.confirm}
              onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
              className="input-field mt-1.5"
              required
            />
          </div>
        </div>

        <button type="submit" disabled={savingPw} className="btn-secondary">
          {savingPw ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <KeyRound className="h-4 w-4" />
          )}
          Update Password
        </button>
      </form>
    </div>
  );
}
