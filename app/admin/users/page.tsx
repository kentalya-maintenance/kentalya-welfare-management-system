
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Users,
  UserPlus,
  Search,
  RefreshCw,
  LockKeyhole,
  UserRound,
  Building2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ArrowLeft,
  KeyRound,
  Pencil,
  X,
  Save,
} from 'lucide-react';

type AppUser = {
  id: number;
  username: string;
  role: string;
  isActive: string;
  employeeId: number | null;
  employeeName: string | null;
  employeeNumber: string | null;
  department: string | null;
  designation: string | null;
  createdAt: string | Date | null;
};

type Employee = {
  id: number;
  fullName: string;
  employeeNumber: string;
  department: string;
  designation: string;
  employmentStatus?: string;
};

const roles = [
  { value: 'system_admin', label: 'System Administrator' },
  { value: 'director', label: 'Director' },
  { value: 'head_of_department', label: 'Head of Department' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'welfare_staff', label: 'Welfare Staff' },
];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('welfare_staff');
  const [employeeId, setEmployeeId] = useState('');

  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [editedUsername, setEditedUsername] = useState('');
  const [editedRole, setEditedRole] = useState('');
  const [editedEmployeeId, setEditedEmployeeId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [usersResponse, employeesResponse] = await Promise.all([
        fetch('/api/admin/users'),
        fetch('/api/employees'),
      ]);

      const usersData = await usersResponse.json();
      const employeesData = await employeesResponse.json();

      if (!usersResponse.ok) {
        throw new Error(usersData.message || usersData.error || 'Failed to load registered users.');
      }

      if (!employeesResponse.ok) {
        throw new Error(employeesData.message || employeesData.error || 'Failed to load employees.');
      }

      setUsers(usersData.users || []);
      setEmployees(employeesData.employees || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return users;

    return users.filter((user) =>
      [
        user.username,
        user.role,
        user.employeeName,
        user.employeeNumber,
        user.department,
        user.designation,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [users, search]);

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          password,
          role,
          employeeId: employeeId ? Number(employeeId) : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Failed to create user.');
      }

      setMessage('User account created successfully.');
      setUsername('');
      setPassword('');
      setRole('welfare_staff');
      setEmployeeId('');
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user.');
    } finally {
      setSaving(false);
    }
  }

  function startEditing(user: AppUser) {
    setEditingUser(user);
    setEditedUsername(user.username);
    setEditedRole(user.role);
    setEditedEmployeeId(user.employeeId ? String(user.employeeId) : '');
    setError('');
    setMessage('');
  }

  function cancelEditing() {
    setEditingUser(null);
    setEditedUsername('');
    setEditedRole('');
    setEditedEmployeeId('');
  }

  async function saveUsername(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!editingUser) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingUser.id,
          username: editedUsername.trim(),
          role: editedRole,
          employeeId: editedEmployeeId ? Number(editedEmployeeId) : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || 'Failed to update username.');
      }

      setMessage('Username updated successfully.');
      cancelEditing();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update username.');
    } finally {
      setSaving(false);
    }
  }

  const activeCount = users.filter((user) => user.isActive === 'yes').length;
  const inactiveCount = users.length - activeCount;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/dashboard"
              className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft size={16} />
              Back to Dashboard
            </Link>

            <h1 className="flex items-center gap-3 text-2xl font-bold text-slate-900 md:text-3xl">
              <ShieldCheck className="text-blue-700" size={30} />
              User Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage registered application accounts and their login usernames.
            </p>
          </div>

          <button
            onClick={() => {
              setShowForm(!showForm);
              setError('');
              setMessage('');
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <UserPlus size={18} />
            {showForm ? 'Close Form' : 'Register User'}
          </button>
        </div>

        {message && (
          <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            <CheckCircle2 size={18} />
            {message}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {showForm && (
          <form
            onSubmit={createUser}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <h2 className="mb-4 text-lg font-semibold text-slate-900">
              Register New User
            </h2>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Username
                </label>
                <input
                  required
                  minLength={3}
                  maxLength={50}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Enter username"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="flex">
                  <input
                    required
                    minLength={12}
                    maxLength={128}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full rounded-l-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Minimum 12 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="rounded-r-lg border border-l-0 border-slate-300 px-3 text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {roles.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Link Employee
                </label>
                <select
                  value={employeeId}
                  onChange={(event) => setEmployeeId(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">No employee linked</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.employeeNumber} - {employee.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Creating...' : 'Create User Account'}
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Total Accounts</p>
              <Users className="text-blue-700" size={22} />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{users.length}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Active Accounts</p>
              <CheckCircle2 className="text-green-600" size={22} />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{activeCount}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm text-slate-500">Inactive Accounts</p>
              <LockKeyhole className="text-amber-600" size={22} />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{inactiveCount}</p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Registered Users
              </h2>
              <p className="text-sm text-slate-500">
                Edit a user's application login username using the Actions column.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search users..."
                  className="w-56 rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                />
              </div>

              <button
                onClick={loadData}
                disabled={loading}
                className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                title="Refresh users"
              >
                <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Loading registered users...
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No registered users found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Department</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Account ID</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2 font-semibold text-slate-900">
                          <UserRound size={17} className="text-slate-400" />
                          {user.username}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="font-medium text-slate-800">
                          {user.employeeName || 'Not linked'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {user.employeeNumber || 'â€”'}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                          {roles.find((item) => item.value === user.role)?.label ||
                            user.role.replaceAll('_', ' ')}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Building2 size={15} className="text-slate-400" />
                          {user.department || 'â€”'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {user.isActive === 'yes' ? (
                          <span className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                            Inactive
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 font-mono text-xs text-slate-500">
                        #{user.id}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => startEditing(user)}
                          className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
          <div className="flex items-start gap-3">
            <KeyRound size={19} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Username editing</p>
              <p className="mt-1 text-blue-800">
                Editing changes only the application login username. It does not
                change the employee's official name, password, role, employee
                link, or account status.
              </p>
            </div>
          </div>
        </div>
      </div>

      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Username
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Account ID: #{editingUser.id}
                </p>
              </div>

              <button
                type="button"
                onClick={cancelEditing}
                disabled={saving}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mb-4 rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-medium uppercase text-slate-500">
                Linked employee
              </p>
              <p className="mt-1 font-semibold text-slate-800">
                {editingUser.employeeName || 'Not linked'}
              </p>
              <p className="text-xs text-slate-500">
                {editingUser.employeeNumber || 'No employee number'}
              </p>
            </div>

            <div className="mb-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Application Role
                </label>
                <select
                  required
                  value={editedRole}
                  onChange={(event) => setEditedRole(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                >
                  {roles.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Linked Employee
                </label>
                <select
                  value={editedEmployeeId}
                  required={editedRole !== 'system_admin'}
                  onChange={(event) => setEditedEmployeeId(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                >
                  <option value="">No employee linked</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.employeeNumber} - {employee.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <form onSubmit={saveUsername}>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Application Username
              </label>
              <input
                autoFocus
                required
                minLength={3}
                maxLength={50}
                pattern="[a-zA-Z0-9._-]{3,50}"
                title="Use 3â€“50 letters, numbers, dots, underscores or hyphens."
                value={editedUsername}
                onChange={(event) => setEditedUsername(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="Enter new username"
              />

              <p className="mt-2 text-xs text-slate-500">
                Use 3â€“50 characters: letters, numbers, dots, underscores or hyphens.
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || !editedUsername.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Save size={16} />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

