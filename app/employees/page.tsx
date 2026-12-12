
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Search,
  Plus,
  Users,
  UserRound,
  RefreshCw,
  X,
  Save,
  Mail,
  Phone,
  BriefcaseBusiness,
  Building2,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Pencil,
  UserX,
  UserCheck,
  ArrowUpRight,
  Sparkles,
} from 'lucide-react';

type Employee = {
  id: number;
  employeeNumber: string;
  fullName: string;
  designation: string;
  department: string | null;
  section: string | null;
  email: string | null;
  phone: string | null;
  status: 'active' | 'inactive';
};

type EmployeeForm = {
  employeeNumber: string;
  fullName: string;
  designation: string;
  department: string;
  section: string;
  email: string;
  phone: string;
};

const emptyForm: EmployeeForm = {
  employeeNumber: '',
  fullName: '',
  designation: '',
  department: 'Welfare',
  section: '',
  email: '',
  phone: '',
};

const inputClass =
  'w-full rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white outline-none placeholder:text-white/30 transition focus:border-emerald-400/50 focus:bg-white/[0.09] focus:ring-4 focus:ring-emerald-400/10';

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<EmployeeForm>(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingStatusId, setChangingStatusId] = useState<number | null>(null);

  const [canEdit, setCanEdit] = useState(false);
  const [canManageStatus, setCanManageStatus] = useState(false);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/employees', {
        cache: 'no-store',
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Could not load employees.');
      }

      setEmployees(data.employees || []);
      setCanEdit(data.canEdit === true);
      setCanManageStatus(data.canManageStatus === true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load employees.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const filteredEmployees = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return employees;

    return employees.filter((employee) =>
      [
        employee.employeeNumber,
        employee.fullName,
        employee.designation,
        employee.department,
        employee.section,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [employees, search]);

  function updateField(field: keyof EmployeeForm, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  function openNewForm() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage('');
    setError('');
    setShowForm(true);
  }

  function openEditForm(employee: Employee) {
    setEditingId(employee.id);

    setForm({
      employeeNumber: employee.employeeNumber || '',
      fullName: employee.fullName || '',
      designation: employee.designation || '',
      department: employee.department || 'Welfare',
      section: employee.section || '',
      email: employee.email || '',
      phone: employee.phone || '',
    });

    setMessage('');
    setError('');
    setShowForm(true);
  }

  function closeForm() {
    if (saving) return;

    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  async function saveEmployee(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setMessage('');
    setError('');

    try {
      const isEditing = editingId !== null;

      const response = await fetch('/api/employees', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isEditing ? { id: editingId, ...form } : form,
        ),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            (isEditing
              ? 'Could not update employee.'
              : 'Could not register employee.'),
        );
      }

      setMessage(
        data.message ||
          (isEditing
            ? 'Employee updated successfully.'
            : 'Employee registered successfully.'),
      );

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadEmployees();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save employee.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeEmployeeStatus(employee: Employee) {
    if (!canManageStatus || changingStatusId !== null) return;

    const newStatus =
      employee.status === 'active' ? 'inactive' : 'active';

    const actionLabel =
      newStatus === 'inactive' ? 'deactivate' : 'reactivate';

    const confirmed = window.confirm(
      newStatus === 'inactive'
        ? `Are you sure you want to deactivate ${employee.fullName} (${employee.employeeNumber})?\n\nExisting job cards and historical records will be preserved.`
        : `Are you sure you want to reactivate ${employee.fullName} (${employee.employeeNumber})?`,
    );

    if (!confirmed) return;

    setChangingStatusId(employee.id);
    setMessage('');
    setError('');

    try {
      const response = await fetch('/api/employees', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: employee.id,
          action: 'status',
          status: newStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || `Could not ${actionLabel} employee.`,
        );
      }

      setMessage(data.message || `Employee ${actionLabel}d successfully.`);
      await loadEmployees();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Could not ${actionLabel} employee.`,
      );
    } finally {
      setChangingStatusId(null);
    }
  }

  const activeCount = employees.filter(
    (employee) => employee.status === 'active',
  ).length;

  const inactiveCount = employees.length - activeCount;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#071b14] text-white selection:bg-emerald-400/30">

      {/* Background atmosphere */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-emerald-500/15 blur-[130px]" />
        <div className="absolute -right-40 top-40 h-[550px] w-[550px] rounded-full bg-teal-400/10 blur-[150px]" />
        <div className="absolute bottom-0 left-1/3 h-[400px] w-[400px] rounded-full bg-green-700/10 blur-[130px]" />
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">

        {/* Navigation */}
        <div className="mb-9 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-semibold text-white/65 backdrop-blur-xl transition hover:border-emerald-300/30 hover:bg-white/10 hover:text-emerald-200"
          >
            <ArrowLeft size={17} />
            Back to Dashboard
          </Link>

          <div className="flex items-center gap-2 text-xs text-emerald-200/50">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
            Welfare Management System
          </div>
        </div>

        {/* Page heading */}
        <section className="relative mb-8 overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-br from-white/[0.12] via-white/[0.06] to-white/[0.025] p-7 shadow-2xl shadow-black/20 backdrop-blur-2xl sm:p-9">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-[90px]" />

          <div className="relative flex flex-col justify-between gap-7 sm:flex-row sm:items-center">
            <div>
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-100">
                <Sparkles size={13} />
                Staff Management
              </div>

              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Employee <span className="font-serif font-normal italic text-emerald-300">Directory</span>
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-7 text-emerald-50/55">
                Register, maintain and manage employee information for
                Welfare operations and Job Card activities.
              </p>
            </div>

            {canEdit && (
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300/20 bg-emerald-400/15 px-5 py-3.5 text-sm font-bold text-emerald-100 shadow-lg shadow-emerald-950/20 transition hover:-translate-y-0.5 hover:bg-emerald-400/25"
              >
                <Plus size={19} />
                Add Employee
                <ArrowUpRight size={16} />
              </button>
            )}
          </div>
        </section>

        {/* Notifications */}
        {message && (
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-emerald-300/20 bg-emerald-400/10 p-4 text-sm font-medium text-emerald-100 backdrop-blur-xl">
            <CheckCircle2 size={19} className="shrink-0 text-emerald-300" />
            <span>{message}</span>
            <button
              type="button"
              onClick={() => setMessage('')}
              className="ml-auto rounded-lg p-1 hover:bg-white/10"
              aria-label="Dismiss message"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {error && (
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-rose-300/20 bg-rose-400/10 p-4 text-sm font-medium text-rose-100 backdrop-blur-xl">
            <AlertCircle size={19} className="shrink-0 text-rose-300" />
            {error}
          </div>
        )}

        {/* Statistics */}
        <section className="mb-9 grid gap-4 sm:grid-cols-3">
          {[
            {
              label: 'Total Employees',
              value: employees.length,
              icon: Users,
              color: 'text-white/80',
              background: 'bg-white/10',
            },
            {
              label: 'Active Employees',
              value: activeCount,
              icon: CheckCircle2,
              color: 'text-emerald-300',
              background: 'bg-emerald-400/10',
            },
            {
              label: 'Inactive Employees',
              value: inactiveCount,
              icon: UserRound,
              color: 'text-amber-300',
              background: 'bg-amber-400/10',
            },
          ].map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/10 bg-white/[0.055] p-5 shadow-xl shadow-black/10 backdrop-blur-2xl transition hover:-translate-y-1 hover:bg-white/[0.08]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/45">
                    {stat.label}
                  </span>
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${stat.background} ${stat.color}`}>
                    <Icon size={21} />
                  </div>
                </div>

                <p className="mt-5 text-3xl font-bold tracking-tight text-white">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-white/30">
                  Employee records
                </p>
              </div>
            );
          })}
        </section>

        {/* Employee register */}
        <section className="overflow-hidden rounded-[1.7rem] border border-white/10 bg-white/[0.055] shadow-2xl shadow-black/20 backdrop-blur-2xl">

          <div className="flex flex-col gap-5 border-b border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-300/60">
                Employee records
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-white">
                Registered <span className="font-serif italic text-emerald-300">Employees</span>
              </h2>
              <p className="mt-1 text-xs text-white/40">
                Employee records available for Job Card assignment.
              </p>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1 sm:w-72">
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35"
                  size={18}
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search employees..."
                  className="w-full rounded-xl border border-white/10 bg-white/[0.06] py-3 pl-10 pr-3 text-sm text-white outline-none placeholder:text-white/30 transition focus:border-emerald-400/50 focus:ring-4 focus:ring-emerald-400/10"
                />
              </div>

              <button
                type="button"
                onClick={() => void loadEmployees()}
                disabled={loading}
                className="rounded-xl border border-white/10 bg-white/[0.06] p-3 text-white/60 transition hover:bg-white/10 hover:text-emerald-300 disabled:opacity-50"
                title="Refresh employees"
              >
                <RefreshCw
                  size={18}
                  className={loading ? 'animate-spin' : ''}
                />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-16 text-center text-white/50">
              <RefreshCw className="mx-auto mb-4 animate-spin text-emerald-300" size={27} />
              <p className="text-sm">Loading employee records...</p>
            </div>
          ) : filteredEmployees.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300">
                <Users size={30} />
              </div>

              <h3 className="text-xl font-semibold text-white">
                {search ? 'No matching employees' : 'No employees registered yet'}
              </h3>

              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-white/40">
                {search
                  ? 'Try another name, P/No., designation or department.'
                  : 'Start by registering your first employee. Their details will be available when creating Welfare Job Cards.'}
              </p>

              {!search && canEdit && (
                <button
                  type="button"
                  onClick={openNewForm}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl border border-emerald-300/20 bg-emerald-400/15 px-5 py-3 text-sm font-bold text-emerald-100 transition hover:bg-emerald-400/25"
                >
                  <Plus size={18} />
                  Register First Employee
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="border-b border-white/10 bg-white/[0.035] text-[10px] font-semibold uppercase tracking-[0.15em] text-emerald-100/45">
                  <tr>
                    <th className="px-6 py-5">Employee</th>
                    <th className="px-6 py-5">P/No.</th>
                    <th className="px-6 py-5">Designation</th>
                    <th className="px-6 py-5">Department</th>
                    <th className="px-6 py-5">Section</th>
                    <th className="px-6 py-5">Status</th>
                    {(canEdit || canManageStatus) && (
                      <th className="px-6 py-5 text-center">Actions</th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[0.07]">
                  {filteredEmployees.map((employee) => (
                    <tr
                      key={employee.id}
                      className="transition hover:bg-white/[0.045]"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300/15 bg-emerald-400/10 text-sm font-bold text-emerald-200">
                            {employee.fullName
                              .split(' ')
                              .map((part) => part[0])
                              .slice(0, 2)
                              .join('')
                              .toUpperCase()}
                          </div>

                          <div>
                            <p className="font-semibold text-white">
                              {employee.fullName}
                            </p>
                            <p className="mt-1 text-[10px] text-white/35">
                              Employee ID: {employee.id}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-sm font-semibold text-emerald-100/80">
                        {employee.employeeNumber}
                      </td>

                      <td className="px-6 py-4 text-sm text-white/55">
                        {employee.designation}
                      </td>

                      <td className="px-6 py-4 text-sm text-white/55">
                        {employee.department || '—'}
                      </td>

                      <td className="px-6 py-4 text-sm text-white/55">
                        {employee.section || '—'}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide ${
                            employee.status === 'active'
                              ? 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200'
                              : 'border-white/10 bg-white/[0.05] text-white/45'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            employee.status === 'active'
                              ? 'bg-emerald-400'
                              : 'bg-white/30'
                          }`} />
                          {employee.status === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      {(canEdit || canManageStatus) && (
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-center gap-2">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditForm(employee)}
                                title={`Edit ${employee.fullName}`}
                                className="inline-flex items-center gap-2 rounded-lg border border-blue-300/20 bg-blue-400/10 px-3 py-2 text-xs font-bold text-blue-200 transition hover:bg-blue-400/20"
                              >
                                <Pencil size={14} />
                                Edit
                              </button>
                            )}

                            {canManageStatus && (
                              <button
                                type="button"
                                onClick={() => void changeEmployeeStatus(employee)}
                                disabled={changingStatusId !== null}
                                title={
                                  employee.status === 'active'
                                    ? 'Deactivate employee'
                                    : 'Reactivate employee'
                                }
                                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                  employee.status === 'active'
                                    ? 'border-rose-300/20 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20'
                                    : 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20'
                                }`}
                              >
                                {changingStatusId === employee.id ? (
                                  <RefreshCw size={14} className="animate-spin" />
                                ) : employee.status === 'active' ? (
                                  <UserX size={14} />
                                ) : (
                                  <UserCheck size={14} />
                                )}

                                {changingStatusId === employee.id
                                  ? 'Please wait...'
                                  : employee.status === 'active'
                                    ? 'Deactivate'
                                    : 'Reactivate'}
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 py-4 text-xs text-white/35">
            <span>
              Showing {filteredEmployees.length} of {employees.length} employees
            </span>
            <span className="text-emerald-200/40">
              Kentalya Welfare Records
            </span>
          </div>
        </section>

        {/* Registration / Edit modal */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#020b07]/80 p-4 backdrop-blur-xl">
            <div className="my-auto w-full max-w-2xl overflow-hidden rounded-[1.7rem] border border-white/15 bg-[#10291f] shadow-2xl shadow-black/50">

              <div className="relative flex items-center justify-between border-b border-white/10 bg-white/[0.035] px-6 py-6">
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-300/60">
                    Employee information
                  </p>

                  <h2 className="text-2xl font-semibold text-white">
                    {editingId !== null ? 'Edit ' : 'Register '}
                    <span className="font-serif italic text-emerald-300">
                      Employee
                    </span>
                  </h2>

                  <p className="mt-2 text-xs text-white/40">
                    Enter the employee&apos;s official details.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5 text-white/55 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                  aria-label="Close form"
                >
                  <X size={21} />
                </button>
              </div>

              <form onSubmit={saveEmployee} className="space-y-6 p-6">

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-emerald-100/70">
                      P/No. *
                    </label>
                    <input
                      required
                      maxLength={50}
                      value={form.employeeNumber}
                      onChange={(event) =>
                        updateField('employeeNumber', event.target.value)
                      }
                      placeholder="e.g. KG0936"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-emerald-100/70">
                      Full Name *
                    </label>
                    <input
                      required
                      maxLength={255}
                      value={form.fullName}
                      onChange={(event) =>
                        updateField('fullName', event.target.value)
                      }
                      placeholder="Employee full name"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-emerald-100/70">
                      Designation *
                    </label>
                    <div className="relative">
                      <BriefcaseBusiness
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-300/45"
                        size={17}
                      />
                      <input
                        required
                        maxLength={255}
                        value={form.designation}
                        onChange={(event) =>
                          updateField('designation', event.target.value)
                        }
                        placeholder="e.g. Welfare Officer"
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-emerald-100/70">
                      Department
                    </label>
                    <div className="relative">
                      <Building2
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-300/45"
                        size={17}
                      />
                      <input
                        value={form.department}
                        readOnly
                        className="w-full rounded-xl border border-white/10 bg-white/[0.035] py-3 pl-10 pr-4 text-sm text-white/50 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-emerald-100/70">
                      Section
                    </label>
                    <div className="relative">
                      <MapPin
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-300/45"
                        size={17}
                      />
                      <input
                        maxLength={255}
                        value={form.section}
                        onChange={(event) =>
                          updateField('section', event.target.value)
                        }
                        placeholder="Work section"
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-emerald-100/70">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-300/45"
                        size={17}
                      />
                      <input
                        maxLength={50}
                        value={form.phone}
                        onChange={(event) =>
                          updateField('phone', event.target.value)
                        }
                        placeholder="Phone number"
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-2 block text-xs font-semibold text-emerald-100/70">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-300/45"
                        size={17}
                      />
                      <input
                        type="email"
                        maxLength={255}
                        value={form.email}
                        onChange={(event) =>
                          updateField('email', event.target.value)
                        }
                        placeholder="employee@company.com"
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-white/10 pt-5 sm:flex-row">
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving}
                    className="rounded-xl border border-white/10 bg-white/[0.05] px-5 py-3 text-sm font-semibold text-white/65 transition hover:bg-white/10 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300/20 bg-emerald-400/15 px-6 py-3 text-sm font-bold text-emerald-100 shadow-lg shadow-emerald-950/20 transition hover:bg-emerald-400/25 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {saving ? (
                      <RefreshCw size={18} className="animate-spin" />
                    ) : (
                      <Save size={18} />
                    )}

                    {saving
                      ? 'Saving...'
                      : editingId !== null
                        ? 'Update Employee'
                        : 'Save Employee'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 py-6 text-xs text-white/30 sm:flex-row">
          <div className="flex items-center gap-2">
            <Users size={15} className="text-emerald-300/60" />
            Kentalya PLC · Welfare Management System
          </div>
          <span>Employee Directory</span>
        </footer>
      </div>
    </main>
  );
}
