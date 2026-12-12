
'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  UserRound,
  XCircle,
  Send,
  RefreshCw,
  ShieldCheck,
  BriefcaseBusiness,
} from 'lucide-react';

type Delegate = {
  id: number;
  username: string;
  fullName: string;
  role: string;
  designation: string | null;
};

type Delegation = {
  id: number;
  delegatorUserId: number;
  delegateUserId: number;
  delegatorRole: string;
  startDate: string;
  endDate: string;
  reason: string | null;
  status: 'active' | 'cancelled';
  createdAt: string;
  cancelledAt: string | null;
  isMyDelegation: boolean;
  isDelegatedToMe: boolean;
  delegator: {
    username: string;
    fullName: string;
    role: string;
    designation: string | null;
  } | null;
  delegate: {
    username: string;
    fullName: string;
    role: string;
    designation: string | null;
  } | null;
};

function normalizeRole(role: string) {
  return role.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function formatRole(role: string) {
  return role
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getDelegationInstruction(role: string) {
  const normalized = normalizeRole(role);

  if (normalized === 'director') {
    return 'As a Director, you can delegate your own approval authority to another Director only.';
  }

  if (
    ['head_of_department', 'hod', 'department_head'].includes(normalized)
  ) {
    return 'As Head of Department, you can delegate your approval authority to a Senior Supervisor only.';
  }

  if (normalized === 'senior_supervisor') {
    return 'As Senior Supervisor, you can delegate your approval authority to an authorised Supervisor only.';
  }

  return 'You can view approval delegations assigned to your account here.';
}

function getDelegateLabel(role: string) {
  const normalized = normalizeRole(role);

  if (normalized === 'director') return 'Select Another Director';

  if (
    ['head_of_department', 'hod', 'department_head'].includes(normalized)
  ) {
    return 'Select Senior Supervisor';
  }

  if (normalized === 'senior_supervisor') return 'Select Supervisor';

  return 'Select Delegate';
}

function formatDate(value: string) {
  if (!value) return '—';

  const date = new Date(`${value.slice(0, 10)}T00:00:00`);

  return date.toLocaleDateString('en-KE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function OutOfOfficePage() {
  const [delegates, setDelegates] = useState<Delegate[]>([]);
  const [delegations, setDelegations] = useState<Delegation[]>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [currentRole, setCurrentRole] = useState('');

  const [delegateUserId, setDelegateUserId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await fetch('/api/approval-delegations', {
        cache: 'no-store',
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to load delegation records.');
      }

      setDelegates(data.eligibleDelegates || []);
      setDelegations(data.delegations || []);
      setCanCreate(Boolean(data.canCreateDelegation));

      if (data.delegations?.length > 0) {
        const ownDelegation = data.delegations.find(
          (item: Delegation) => item.isMyDelegation,
        );

        const receivedDelegation = data.delegations.find(
          (item: Delegation) => item.isDelegatedToMe,
        );

        setCurrentRole(
          ownDelegation?.delegatorRole ||
            receivedDelegation?.delegate?.role ||
            '',
        );
      }

      if (data.currentRole) {
        setCurrentRole(data.currentRole);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load delegation records.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage('');
    setError('');

    if (!delegateUserId || !startDate || !endDate || !reason.trim()) {
      setError('Please select a delegate, enter both dates and provide a reason.');
      return;
    }

    if (endDate < startDate) {
      setError('The end date cannot be before the start date.');
      return;
    }

    try {
      setSaving(true);

      const response = await fetch('/api/approval-delegations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          delegateUserId: Number(delegateUserId),
          startDate,
          endDate,
          reason: reason.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to create delegation.');
      }

      setMessage(data.message || 'Delegation created successfully.');
      setDelegateUserId('');
      setStartDate('');
      setEndDate('');
      setReason('');

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create delegation.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function cancelDelegation(id: number) {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this approval delegation?',
    );

    if (!confirmed) return;

    setError('');
    setMessage('');

    try {
      setCancellingId(id);

      const response = await fetch('/api/approval-delegations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to cancel delegation.');
      }

      setMessage(data.message || 'Delegation cancelled.');
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to cancel delegation.',
      );
    } finally {
      setCancellingId(null);
    }
  }

  const myDelegations = delegations.filter((item) => item.isMyDelegation);

  const receivedDelegations = delegations.filter(
    (item) => item.isDelegatedToMe,
  );

  const activeDelegations = delegations.filter(
    (item) => item.status === 'active',
  ).length;

  const inputClass =
    'w-full rounded-xl border border-white/10 bg-[#0b2119] px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/20';

  const panelClass =
    'rounded-2xl border border-white/10 bg-white/[0.045] shadow-xl shadow-black/10 backdrop-blur-xl';

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#071b14] text-white">
      <div
        aria-hidden
        className="pointer-events-none fixed -left-32 top-20 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed -right-32 bottom-0 h-96 w-96 rounded-full bg-teal-500/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <Link
          href="/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-white/60 transition hover:text-emerald-300"
        >
          <ArrowLeft size={18} />
          Back to Dashboard
        </Link>

        <section className="relative mb-8 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#153d2d] via-[#102f24] to-[#091d15] p-6 shadow-2xl shadow-black/20 sm:p-9">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl"
          />

          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-200">
                <ShieldCheck size={14} />
                Approval authority
              </span>

              <div className="mt-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-emerald-200">
                <CalendarDays size={27} />
              </div>

              <h1 className="mt-5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Out of Office / Delegate Approval
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-100/75">
                Arrange temporary approval delegation during your absence.
                Delegations must follow the authorised approval hierarchy.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </section>

        {message && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-200">
            <CheckCircle2 size={20} className="shrink-0" />
            <p>{message}</p>
          </div>
        )}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-200">
            <XCircle size={20} className="shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {loading ? (
          <div className={`${panelClass} flex items-center justify-center py-20`}>
            <Loader2 className="mr-3 animate-spin text-emerald-300" />
            <span className="text-sm text-white/60">
              Loading delegation records...
            </span>
          </div>
        ) : (
          <>
            <section className="mb-8 grid gap-4 sm:grid-cols-3">
              <div className={`${panelClass} p-5`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-white/50">
                      Total delegations
                    </p>
                    <p className="mt-2 text-3xl font-bold text-white">
                      {delegations.length}
                    </p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                    <CalendarDays size={21} />
                  </div>
                </div>
              </div>

              <div className={`${panelClass} p-5`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-white/50">
                      Active delegations
                    </p>
                    <p className="mt-2 text-3xl font-bold text-white">
                      {activeDelegations}
                    </p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-400/10 text-blue-300">
                    <CheckCircle2 size={21} />
                  </div>
                </div>
              </div>

              <div className={`${panelClass} p-5`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-white/50">
                      Delegations received
                    </p>
                    <p className="mt-2 text-3xl font-bold text-white">
                      {receivedDelegations.length}
                    </p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-400/10 text-violet-300">
                    <UserRound size={21} />
                  </div>
                </div>
              </div>
            </section>

            {canCreate && (
              <section className={`${panelClass} mb-8 overflow-hidden`}>
                <div className="border-b border-white/10 px-6 py-5 sm:px-7">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                      <BriefcaseBusiness size={20} />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-white">
                        Create New Delegation
                      </h2>
                      <p className="mt-1 text-xs text-white/50">
                        Set the authorised delegate and delegation period.
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-6 text-emerald-200/80">
                    {getDelegationInstruction(currentRole)}
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5 p-6 sm:p-7">
                  <div>
                    <label
                      htmlFor="delegate"
                      className="mb-2 block text-sm font-semibold text-white/80"
                    >
                      {getDelegateLabel(currentRole)}
                    </label>

                    <select
                      id="delegate"
                      value={delegateUserId}
                      onChange={(event) =>
                        setDelegateUserId(event.target.value)
                      }
                      required
                      className={inputClass}
                    >
                      <option value="">Select an eligible delegate</option>

                      {delegates.map((delegate) => (
                        <option key={delegate.id} value={delegate.id}>
                          {delegate.fullName} — {formatRole(delegate.role)}
                          {delegate.designation
                            ? ` (${delegate.designation})`
                            : ''}
                        </option>
                      ))}
                    </select>

                    {delegates.length === 0 && (
                      <p className="mt-2 text-xs text-amber-300">
                        No eligible active delegate accounts were found.
                      </p>
                    )}
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="startDate"
                        className="mb-2 block text-sm font-semibold text-white/80"
                      >
                        Start Date
                      </label>

                      <input
                        id="startDate"
                        type="date"
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        required
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="endDate"
                        className="mb-2 block text-sm font-semibold text-white/80"
                      >
                        End Date
                      </label>

                      <input
                        id="endDate"
                        type="date"
                        min={startDate || undefined}
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                        required
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reason"
                      className="mb-2 block text-sm font-semibold text-white/80"
                    >
                      Reason
                    </label>

                    <textarea
                      id="reason"
                      rows={3}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Enter the reason for delegating approval..."
                      required
                      className={`${inputClass} resize-y`}
                    />
                  </div>

                  <div className="rounded-xl border border-amber-300/15 bg-amber-400/[0.07] p-4 text-sm leading-6 text-amber-100/80">
                    <p className="font-semibold text-amber-200">
                      Important information
                    </p>
                    <p className="mt-1">
                      The selected delegate will be authorised to act on your
                      behalf during the specified dates. This delegation does
                      not transfer your entire account permissions.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={saving || delegates.length === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <Send size={18} />
                    )}

                    {saving ? 'Submitting...' : 'Submit Delegation'}
                  </button>
                </form>
              </section>
            )}

            {!canCreate && (
              <div className="mb-8 rounded-xl border border-blue-400/20 bg-blue-400/10 p-5 text-sm leading-6 text-blue-100">
                You can view approval delegations assigned to you here. Your
                account is not authorised to create new delegations.
              </div>
            )}

            <section className="mb-9">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    Delegations I Created
                  </h2>
                  <p className="mt-1 text-sm text-white/50">
                    Approval authority you have delegated to others.
                  </p>
                </div>

                <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-sm font-bold text-emerald-200">
                  {myDelegations.length}
                </span>
              </div>

              {myDelegations.length === 0 ? (
                <div className={`${panelClass} border-dashed p-9 text-center`}>
                  <UserRound size={28} className="mx-auto text-white/30" />
                  <p className="mt-3 text-sm text-white/55">
                    You have not created any delegations.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {myDelegations.map((item) => (
                    <div key={item.id} className={`${panelClass} p-5 sm:p-6`}>
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <UserRound
                              size={19}
                              className="text-emerald-300"
                            />

                            <h3 className="font-bold text-white">
                              {item.delegate?.fullName ||
                                item.delegate?.username ||
                                'Unknown delegate'}
                            </h3>
                          </div>

                          <p className="mt-1 text-sm text-white/50">
                            {item.delegate?.designation ||
                              formatRole(item.delegate?.role || 'Delegate')}
                          </p>
                        </div>

                        <span
                          className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                            item.status === 'active'
                              ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200'
                              : 'border-white/10 bg-white/10 text-white/55'
                          }`}
                        >
                          {item.status === 'active' ? (
                            <CheckCircle2 size={14} />
                          ) : (
                            <XCircle size={14} />
                          )}

                          {item.status === 'active' ? 'Active' : 'Cancelled'}
                        </span>
                      </div>

                      <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                        <div className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
                          <p className="text-xs text-white/45">Start Date</p>
                          <p className="mt-1 font-semibold text-white">
                            {formatDate(item.startDate)}
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
                          <p className="text-xs text-white/45">End Date</p>
                          <p className="mt-1 font-semibold text-white">
                            {formatDate(item.endDate)}
                          </p>
                        </div>
                      </div>

                      {item.reason && (
                        <p className="mt-4 text-sm leading-6 text-white/65">
                          <span className="font-semibold text-white/85">
                            Reason:
                          </span>{' '}
                          {item.reason}
                        </p>
                      )}

                      {item.status === 'active' && (
                        <div className="mt-5 border-t border-white/10 pt-4">
                          <button
                            type="button"
                            onClick={() => void cancelDelegation(item.id)}
                            disabled={cancellingId === item.id}
                            className="inline-flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-2.5 text-sm font-semibold text-rose-200 transition hover:bg-rose-400/15 disabled:opacity-50"
                          >
                            {cancellingId === item.id ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <XCircle size={16} />
                            )}

                            Cancel Delegation
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    Delegations Assigned to Me
                  </h2>
                  <p className="mt-1 text-sm text-white/50">
                    Approval authority delegated to your account.
                  </p>
                </div>

                <span className="rounded-full border border-blue-400/20 bg-blue-400/10 px-3 py-1.5 text-sm font-bold text-blue-200">
                  {receivedDelegations.length}
                </span>
              </div>

              {receivedDelegations.length === 0 ? (
                <div className={`${panelClass} border-dashed p-9 text-center`}>
                  <ShieldCheck size={28} className="mx-auto text-white/30" />
                  <p className="mt-3 text-sm text-white/55">
                    No one has delegated approval authority to you.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {receivedDelegations.map((item) => (
                    <div key={item.id} className={`${panelClass} p-5 sm:p-6`}>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="font-bold text-white">
                            {item.delegator?.fullName ||
                              item.delegator?.username ||
                              'Unknown delegator'}
                          </p>

                          <p className="mt-1 text-sm text-white/50">
                            {formatRole(
                              item.delegatorRole ||
                                item.delegator?.role ||
                                '',
                            )}
                          </p>
                        </div>

                        <span
                          className={`w-fit rounded-full border px-3 py-1.5 text-xs font-semibold ${
                            item.status === 'active'
                              ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200'
                              : 'border-white/10 bg-white/10 text-white/55'
                          }`}
                        >
                          {item.status === 'active' ? 'Active' : 'Cancelled'}
                        </span>
                      </div>

                      <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                        <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.035] p-4">
                          <CalendarDays
                            size={18}
                            className="mt-0.5 text-emerald-300"
                          />
                          <div>
                            <p className="text-xs text-white/45">
                              Delegation period
                            </p>
                            <p className="mt-1 font-semibold text-white">
                              {formatDate(item.startDate)} –{' '}
                              {formatDate(item.endDate)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.035] p-4">
                          <Clock
                            size={18}
                            className="mt-0.5 text-emerald-300"
                          />
                          <div>
                            <p className="text-xs text-white/45">Reason</p>
                            <p className="mt-1 font-medium leading-5 text-white/80">
                              {item.reason || 'No reason provided'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <footer className="mt-12 border-t border-white/10 py-6 text-center text-xs text-white/35">
              Kentalya PLC · Welfare Management System
            </footer>
          </>
        )}
      </div>

      <style jsx global>{`
        input,
        textarea,
        select {
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          caret-color: #ffffff !important;
          color-scheme: dark !important;
        }

        input::placeholder,
        textarea::placeholder {
          color: rgba(255, 255, 255, 0.45) !important;
          -webkit-text-fill-color: rgba(255, 255, 255, 0.45) !important;
          opacity: 1 !important;
        }

        select option {
          color: #ffffff !important;
          background-color: #10251e !important;
        }

        input[type='date']::-webkit-calendar-picker-indicator {
          filter: invert(1);
        }

        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus,
        textarea:-webkit-autofill {
          -webkit-text-fill-color: #ffffff !important;
          transition: background-color 9999s ease-in-out 0s;
        }
      `}</style>
    </main>
  );
}
