
'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Search,
  ClipboardList,
  CalendarDays,
  User,
  RefreshCw,
  FileText,
  ChevronRight,
  AlertCircle,
  Filter,
  Pencil,
  Clock3,
  CheckCircle2,
  Layers3,
  XCircle,
  MapPin,
} from 'lucide-react';

type JobCardStatus =
  | 'draft'
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'submitted'
  | 'supervisor_approved'
  | 'senior_supervisor_approved'
  | 'hod_approved'
  | 'returned_for_correction'
  | 'rejected';

type JobCard = {
  id: number;
  jobCardNumber: string;
  employeeName: string;
  employeeNumber: string;
  designation: string | null;
  jobDate: string;
  jobDescription: string;
  section: string | null;
  status: JobCardStatus;
  language: 'en' | 'sw';
  createdAt: string;
  returnReason?: string | null;
  correctionReturnStage?: 'supervisor' | 'senior_supervisor' | 'hod' | null;
};

const statusOptions = [
  { value: 'all', label: 'All Job Cards' },
  { value: 'returned_for_correction', label: 'Returned for Correction' },
  { value: 'submitted', label: 'Submitted for Approval' },
  { value: 'supervisor_approved', label: 'Supervisor Approved' },
  { value: 'senior_supervisor_approved', label: 'Senior Supervisor Approved' },
  { value: 'hod_approved', label: 'HOD Approved' },
  { value: 'draft', label: 'Draft' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'rejected', label: 'Rejected' },
];

function getStatusStyle(status: string) {
  switch (status) {
    case 'completed':
    case 'hod_approved':
      return 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300';

    case 'supervisor_approved':
      return 'border-blue-400/20 bg-blue-400/10 text-blue-300';

    case 'senior_supervisor_approved':
      return 'border-indigo-400/20 bg-indigo-400/10 text-indigo-300';

    case 'in_progress':
      return 'border-sky-400/20 bg-sky-400/10 text-sky-300';

    case 'assigned':
      return 'border-violet-400/20 bg-violet-400/10 text-violet-300';

    case 'submitted':
      return 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300';

    case 'returned_for_correction':
      return 'border-orange-400/20 bg-orange-400/10 text-orange-300';

    case 'rejected':
    case 'cancelled':
      return 'border-red-400/20 bg-red-400/10 text-red-300';

    default:
      return 'border-amber-400/20 bg-amber-400/10 text-amber-300';
  }
}

function formatStatus(status: string) {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (letter) =>
    letter.toUpperCase(),
  );
}

function formatDate(value: string) {
  if (!value) return 'Date not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Date not available';

  return new Intl.DateTimeFormat('en-KE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatCorrectionStage(stage?: string | null) {
  switch (stage) {
    case 'supervisor':
      return 'Location Supervisor';
    case 'senior_supervisor':
      return 'Senior Supervisor';
    case 'hod':
      return 'Head of Department';
    default:
      return 'Review stage';
  }
}

export default function JobCardsPage() {
  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadJobCards() {
    try {
      setLoading(true);
      setError('');

      const response = await fetch('/api/job-cards', {
        method: 'GET',
        cache: 'no-store',
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to load job cards.');
      }

      setJobCards(data.jobCards || []);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while loading job cards.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadJobCards();
  }, []);

  const filteredJobCards = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return jobCards.filter((card) => {
      const matchesSearch =
        !searchTerm ||
        card.jobCardNumber?.toLowerCase().includes(searchTerm) ||
        card.employeeName?.toLowerCase().includes(searchTerm) ||
        card.employeeNumber?.toLowerCase().includes(searchTerm) ||
        card.jobDescription?.toLowerCase().includes(searchTerm);

      const matchesStatus =
        selectedStatus === 'all' || card.status === selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [jobCards, search, selectedStatus]);

  const returnedCount = jobCards.filter(
    (card) => card.status === 'returned_for_correction',
  ).length;

  const completedCount = jobCards.filter(
    (card) =>
      card.status === 'completed' || card.status === 'hod_approved',
  ).length;

  const activeCount = jobCards.filter(
    (card) =>
      card.status === 'in_progress' ||
      card.status === 'submitted' ||
      card.status === 'supervisor_approved' ||
      card.status === 'senior_supervisor_approved',
  ).length;

  const pendingCount = jobCards.filter(
    (card) => card.status === 'draft' || card.status === 'assigned',
  ).length;

  const statistics = [
    {
      label: 'Total Job Cards',
      value: jobCards.length,
      description: 'Records available',
      icon: FileText,
      iconStyle: 'bg-white/10 text-slate-200',
    },
    {
      label: 'Pending',
      value: pendingCount,
      description: 'Draft or assigned',
      icon: Clock3,
      iconStyle: 'bg-amber-400/10 text-amber-300',
    },
    {
      label: 'Awaiting Approval',
      value: activeCount,
      description: 'Approval workflow',
      icon: RefreshCw,
      iconStyle: 'bg-blue-400/10 text-blue-300',
    },
    {
      label: 'Returned',
      value: returnedCount,
      description: 'Require correction',
      icon: AlertCircle,
      iconStyle: 'bg-orange-400/10 text-orange-300',
    },
    {
      label: 'Approved',
      value: completedCount,
      description: 'Completed or HOD approved',
      icon: CheckCircle2,
      iconStyle: 'bg-emerald-400/10 text-emerald-300',
    },
  ];

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#071b15] text-slate-100">
      {/* Background decoration */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-emerald-600/10 blur-[130px]" />
        <div className="absolute -right-40 top-1/3 h-[500px] w-[500px] rounded-full bg-teal-500/10 blur-[130px]" />
        <div className="absolute bottom-0 left-1/3 h-[350px] w-[350px] rounded-full bg-green-500/5 blur-[120px]" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#071b15]/85 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition hover:border-emerald-400/40 hover:bg-emerald-400/10 hover:text-emerald-300"
              title="Back to dashboard"
            >
              <ArrowLeft size={19} />
            </Link>

            <div>
              <h1 className="text-lg font-semibold tracking-wide text-white">
                Job Cards
              </h1>
              <p className="text-xs text-emerald-200/60">
                Welfare work management
              </p>
            </div>
          </div>

          <Link
            href="/job-cards/new"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-900/30 transition hover:bg-emerald-400"
          >
            <Plus size={18} />
            <span className="hidden sm:inline">New Job Card</span>
            <span className="sm:hidden">New</span>
          </Link>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
        {/* Introduction */}
        <section className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-emerald-900/80 via-[#103d2e]/80 to-[#0c3027]/90 p-7 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-10">
          <div className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full border-[45px] border-white/[0.04]" />
          <div className="pointer-events-none absolute -bottom-32 right-1/3 h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />

          <div className="relative z-10 max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3.5 py-2 text-xs font-medium tracking-wide text-emerald-200">
              <ClipboardList size={15} />
              WELFARE OPERATIONS
            </div>

            <h2 className="font-serif text-4xl italic leading-tight tracking-tight text-white sm:text-5xl">
              Employee Job Cards
            </h2>

            <p className="mt-4 max-w-xl text-sm leading-7 text-emerald-100/75 sm:text-base">
              Create, assign and monitor employee work activities, equipment
              issued, working hours and completed tasks.
            </p>

            <Link
              href="/job-cards/new"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-emerald-950 shadow-xl transition hover:bg-emerald-50"
            >
              <Plus size={17} />
              Create a Job Card
            </Link>
          </div>

          <div className="pointer-events-none absolute bottom-7 right-10 hidden opacity-10 lg:block">
            <ClipboardList size={180} strokeWidth={0.8} />
          </div>
        </section>

        {/* Statistics */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {statistics.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-white/10 bg-white/[0.045] p-5 shadow-lg shadow-black/10 backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-emerald-400/25 hover:bg-white/[0.07]"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-slate-300/80">
                    {item.label}
                  </p>
                  <span className={`rounded-xl p-2.5 ${item.iconStyle}`}>
                    <Icon size={19} />
                  </span>
                </div>

                <p className="mt-5 text-3xl font-semibold tabular-nums text-white">
                  {item.value}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {item.description}
                </p>
              </div>
            );
          })}
        </section>

        {/* Job card records */}
        <section className="overflow-hidden rounded-[26px] border border-white/10 bg-white/[0.045] shadow-2xl shadow-black/20 backdrop-blur-2xl">
          <div className="border-b border-white/10 p-5 sm:p-7">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <Layers3 size={19} className="text-emerald-400" />
                  <h3 className="text-lg font-semibold text-white">
                    Job Card Records
                  </h3>
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  Search and manage employee work records.
                </p>
              </div>

              <button
                onClick={loadJobCards}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-emerald-400/30 hover:bg-emerald-400/10 hover:text-emerald-200 disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={loading ? 'animate-spin' : ''}
                />
                Refresh
              </button>
            </div>

            <div className="mt-6 flex flex-col gap-3 md:flex-row">
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search job card number, employee or P/No..."
                  className="w-full rounded-xl border border-white/10 bg-[#061711]/70 py-3.5 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400/50 focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>

              <div className="relative md:w-72">
                <Filter
                  size={17}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                />
                <select
                  value={selectedStatus}
                  onChange={(event) => setSelectedStatus(event.target.value)}
                  className="w-full appearance-none rounded-xl border border-white/10 bg-[#061711]/70 py-3.5 pl-11 pr-4 text-sm text-slate-200 outline-none transition focus:border-emerald-400/50 focus:ring-4 focus:ring-emerald-500/10"
                >
                  {statusOptions.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                      className="bg-[#0b2119] text-white"
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-7">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <RefreshCw
                  size={32}
                  className="animate-spin text-emerald-400"
                />
                <p className="mt-4 text-sm font-medium text-slate-300">
                  Loading job cards...
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Retrieving your work records
                </p>
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-400/20 bg-red-400/5 p-7 text-center">
                <AlertCircle
                  className="mx-auto text-red-400"
                  size={32}
                />
                <p className="mt-3 font-semibold text-red-300">
                  Unable to load job cards
                </p>
                <p className="mt-2 text-sm text-red-200/70">{error}</p>
                <button
                  onClick={loadJobCards}
                  className="mt-5 rounded-xl bg-red-500/90 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-400"
                >
                  Try Again
                </button>
              </div>
            ) : filteredJobCards.length === 0 ? (
              <div className="py-16 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-300">
                  <ClipboardList size={30} />
                </div>

                <h4 className="mt-5 font-serif text-2xl italic text-white">
                  {jobCards.length === 0
                    ? 'No job cards created yet'
                    : 'No matching job cards'}
                </h4>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
                  {jobCards.length === 0
                    ? 'Start by creating the first employee job card.'
                    : 'Try changing your search or selected status.'}
                </p>

                {jobCards.length === 0 && (
                  <Link
                    href="/job-cards/new"
                    className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-400"
                  >
                    <Plus size={17} />
                    Create First Job Card
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredJobCards.map((card) => (
                  <article
                    key={card.id}
                    className={`group rounded-2xl border p-4 transition duration-300 sm:p-5 ${
                      card.status === 'returned_for_correction'
                        ? 'border-orange-400/25 bg-orange-400/[0.045] hover:border-orange-400/40'
                        : 'border-white/10 bg-white/[0.025] hover:border-emerald-400/25 hover:bg-emerald-400/[0.035]'
                    }`}
                  >
                    <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-semibold tracking-wide text-white">
                            {card.jobCardNumber}
                          </span>

                          <span
                            className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${getStatusStyle(card.status)}`}
                          >
                            {formatStatus(card.status)}
                          </span>

                          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-300">
                            {card.language === 'sw' ? 'Kiswahili' : 'English'}
                          </span>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-300">
                          <span className="inline-flex items-center gap-2">
                            <User size={15} className="text-emerald-400" />
                            {card.employeeName}
                          </span>

                          <span className="inline-flex items-center gap-2">
                            <ClipboardList
                              size={15}
                              className="text-emerald-400"
                            />
                            P/No: {card.employeeNumber}
                          </span>

                          <span className="inline-flex items-center gap-2">
                            <CalendarDays
                              size={15}
                              className="text-emerald-400"
                            />
                            {formatDate(card.jobDate)}
                          </span>
                        </div>

                        <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-400">
                          {card.jobDescription}
                        </p>

                        {card.section && (
                          <p className="mt-3 inline-flex items-center gap-2 text-xs font-medium text-slate-400">
                            <MapPin size={14} className="text-emerald-400" />
                            Section: {card.section}
                          </p>
                        )}

                        {card.status === 'returned_for_correction' && (
                          <div className="mt-5 rounded-xl border border-orange-400/20 bg-orange-400/[0.06] p-4">
                            <div className="flex items-center gap-2 text-sm font-semibold text-orange-300">
                              <AlertCircle size={17} />
                              Correction Required
                            </div>

                            <p className="mt-2 text-sm leading-6 text-slate-300">
                              {card.returnReason ||
                                'This Job Card was returned for correction. Please review and update the information.'}
                            </p>

                            <p className="mt-3 text-xs font-medium text-orange-300/80">
                              Returned by:{' '}
                              {formatCorrectionStage(
                                card.correctionReturnStage,
                              )}
                            </p>

                            <Link
                              href={`/job-cards/new?edit=${card.id}`}
                              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-400"
                            >
                              <Pencil size={16} />
                              Edit & Resubmit
                            </Link>
                          </div>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Link
                          href={`/job-cards/${card.id}`}
                          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-emerald-400/40 hover:bg-emerald-400/10 hover:text-emerald-300"
                        >
                          View Details
                          <ChevronRight size={16} />
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {!loading && !error && filteredJobCards.length > 0 && (
              <p className="mt-6 border-t border-white/10 pt-5 text-xs text-slate-500">
                Showing {filteredJobCards.length} of {jobCards.length} job
                cards (up to 100 most recent records).
              </p>
            )}
          </div>
        </section>

        <footer className="pb-4 text-center text-xs text-slate-500">
          Kentalya Welfare Management System
        </footer>
      </div>
    </main>
  );
}
