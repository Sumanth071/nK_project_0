import React, { useEffect, useState } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { adminApi, extractErrorMessage } from '../services/api';
import { RoleBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadUsers = async (q = search, rf = roleFilter) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (q.trim()) params.search = q.trim();
      if (rf !== 'all') params.role = rf;
      const res = await adminApi.users(params);
      setUsers(res.data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const handleUpdate = async (targetUser, payload) => {
    setError('');
    setNotice('');
    try {
      const res = await adminApi.updateUser(targetUser.id, payload);
      setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? res.data : u)));
      setNotice(`Updated account for ${targetUser.email}.`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Update failed.'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-zinc-900">Team & Role Management</h1>
        <p className="text-sm text-zinc-500">
          Assign roles (User, Moderator, Admin) and manage account access.
        </p>
      </div>

      <div className="saas-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-2">
          {['all', 'user', 'moderator', 'admin'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                roleFilter === r
                  ? 'bg-zinc-900 text-white'
                  : 'bg-[#FAF9F6] border border-[#E6E2DA] text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadUsers(search, roleFilter);
          }}
          className="flex items-center gap-2 w-full sm:w-auto"
        >
          <div className="relative flex-1 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="input-field pl-9 py-2"
            />
          </div>
          <button type="submit" className="btn-secondary py-2">
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <div className="saas-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E6E2DA] text-sm">
            <thead className="bg-[#FAF9F6] text-left text-xs font-bold uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Email</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Assign Role</th>
                <th className="px-6 py-3 text-right">Account State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-teal-700" />
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-[#FAF9F6] transition">
                      <td className="px-6 py-3.5 font-semibold text-zinc-900">{u.full_name}</td>
                      <td className="px-6 py-3.5 text-zinc-600">{u.email}</td>
                      <td className="px-6 py-3.5">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5">
                        <select
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleUpdate(u, { role: e.target.value })}
                          className="rounded-lg border border-[#D8D3C8] bg-white px-2.5 py-1 text-xs font-medium disabled:opacity-50"
                        >
                          <option value="user">User</option>
                          <option value="moderator">Moderator</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleUpdate(u, { is_active: !u.is_active })}
                          className="rounded-lg border border-[#D8D3C8] px-3 py-1 text-xs font-semibold text-zinc-700 hover:bg-[#FAF9F6] disabled:opacity-40"
                        >
                          {u.is_active ? 'Suspend' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
