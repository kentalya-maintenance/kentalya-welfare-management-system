
'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ClipboardCheck,
  RefreshCw,
  Search,
  CalendarDays,
  MapPin,
  Clock,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  RotateCcw,
  ChevronRight,
  FileText,
  Activity,
  User,
  History,
} from 'lucide-react';

// ============================================================
// TYPES
// ============================================================

type EquipmentItem = {
  id: number;
  jobCardId: number;
  equipmentName: string;
  quantity: number;
  remarks: string | null;
  conditionOnIssue: string | null;
  conditionOnReturn: string | null;
};

type ApprovalHistoryItem = {
  id: number;
  jobCardId: number;
  action: string;
  approvalStage: string;
  actorUserId: number;
  actorName: string;
  comments: string | null;
  previousStatus: string | null;
  newStatus: string | null;
  createdAt: string;
};

type WorkStatus =
  | 'completed'
  | 'in_progress'
  | 'on_hold'
  | 'not_completed';

type JobCard = {
  id: number;
  jobCardNumber: string;
  employeeId: number;
  employeeName: string;
  employeeNumber: string;
  designation: string | null;
  jobDate: string;
  jobDescription: string;
  afterLunchWork: string | null;
  section: string | null;
  specificArea: string | null;
  defectsEncountered: string | null;
  status: string;
  submittedAt: string | null;
  supervisorComments: string | null;
  supervisorWorkStatus: WorkStatus | null;
  supervisorWorkAssessmentComments: string | null;
  supervisorAssessedBy: number | null;
  supervisorAssessedAt: string | null;
  hodComments: string | null;
  createdAt: string;
  department: string | null;
  equipment: EquipmentItem[];
  history?: ApprovalHistoryItem[];

  supervisorApprovedByName?: string | null;
  supervisorApprovedAt?: string | null;
  supervisorAssessedByName?: string | null;

  seniorSupervisorApprovedByName?: string | null;
  seniorSupervisorApprovedAt?: string | null;
  seniorSupervisorComments?: string | null;

  hodApprovedByName?: string | null;
  hodApprovedAt?: string | null;

  returnReason?: string | null;
  correctionReturnStage?: string | null;
  returnedAt?: string | null;
  resubmissionCount?: number;
};

type Props = {
  role: string;
  username: string;
  canVerify: boolean;
  canSeniorApprove: boolean;
  canApprove: boolean;
};

type ReviewAction = 'approve' | 'reject' | 'return';

// ============================================================
// CONSTANTS
// ============================================================

const WORK_STATUS_OPTIONS: {
  value: WorkStatus;
  label: string;
}[] = [
  { value: 'completed', label: 'Completed' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'not_completed', label: 'Not Completed' },
];

// ============================================================
// HELPERS
// ============================================================

function getWorkStatusLabel(status: WorkStatus | null) {
  return (
    WORK_STATUS_OPTIONS.find((item) => item.value === status)?.label ||
    'Not assessed'
  );
}

function getWorkStatusStyle(status: WorkStatus | null) {
  switch (status) {
    case 'completed':
      return 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300';

    case 'in_progress':
      return 'border-blue-400/20 bg-blue-400/10 text-blue-300';

    case 'on_hold':
      return 'border-amber-400/20 bg-amber-400/10 text-amber-300';

    case 'not_completed':
      return 'border-rose-400/20 bg-rose-400/10 text-rose-300';

    default:
      return 'border-white/10 bg-white/5 text-slate-400';
  }
}

function getHistoryActionLabel(action: string) {
  const labels: Record<string, string> = {
    submitted: 'Job Card submitted',
    returned_for_correction: 'Returned for correction',
    resubmitted: 'Job Card resubmitted',
    supervisor_approved: 'Supervisor verification completed',
    senior_supervisor_approved: 'Senior Supervisor approval completed',
    hod_approved: 'HOD final approval completed',
    rejected: 'Job Card rejected',
  };

  return labels[action] || action.replaceAll('_', ' ');
}

function getHistoryActionStyle(action: string) {
  switch (action) {
    case 'submitted':
    case 'resubmitted':
      return 'bg-blue-400/10 text-blue-300 border-blue-400/20';

    case 'returned_for_correction':
      return 'bg-orange-400/10 text-orange-300 border-orange-400/20';

    case 'supervisor_approved':
    case 'hod_approved':
      return 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20';

    case 'senior_supervisor_approved':
      return 'bg-purple-400/10 text-purple-300 border-purple-400/20';

    case 'rejected':
      return 'bg-rose-400/10 text-rose-300 border-rose-400/20';

    default:
      return 'bg-white/5 text-slate-400 border-white/10';
  }
}

function getStageLabel(status: string) {
  switch (status) {
    case 'submitted':
      return 'Awaiting Supervisor verification';

    case 'supervisor_approved':
      return 'Awaiting Senior Supervisor approval';

    case 'senior_supervisor_approved':
      return 'Awaiting HOD final approval';

    case 'returned_for_correction':
      return 'Returned for correction';

    case 'hod_approved':
      return 'Fully approved';

    case 'rejected':
      return 'Rejected';

    default:
      return status.replaceAll('_', ' ');
  }
}

function getStageDescription(status: string) {
  switch (status) {
    case 'submitted':
      return 'Review the work report, assess completion status and verify the work performed.';

    case 'supervisor_approved':
      return 'Review the Supervisor verification and decide whether to approve or return the report.';

    case 'senior_supervisor_approved':
      return 'Review previous approvals and give final departmental approval.';

    default:
      return 'Review the submitted Welfare Job Card.';
  }
}

function getStageBadgeStyle(status: string) {
  switch (status) {
    case 'submitted':
      return 'border-amber-400/20 bg-amber-400/10 text-amber-300';

    case 'supervisor_approved':
      return 'border-blue-400/20 bg-blue-400/10 text-blue-300';

    case 'senior_supervisor_approved':
      return 'border-purple-400/20 bg-purple-400/10 text-purple-300';

    case 'hod_approved':
      return 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300';

    case 'returned_for_correction':
      return 'border-orange-400/20 bg-orange-400/10 text-orange-300';

    case 'rejected':
      return 'border-rose-400/20 bg-rose-400/10 text-rose-300';

    default:
      return 'border-white/10 bg-white/5 text-slate-400';
  }
}

// ============================================================
// REUSABLE DISPLAY COMPONENTS
// ============================================================

function DetailBox({
  label,
  children,
  accent = false,
}: {
  label: string;
  children: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-3 ${
        accent
          ? 'border-emerald-400/20 bg-emerald-400/[0.07]'
          : 'border-white/[0.08] bg-white/[0.035]'
      }`}
    >
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <div className={`mt-1.5 text-sm font-semibold ${accent ? 'text-emerald-200' : 'text-slate-200'}`}>
        {children}
      </div>
    </div>
  );
}

function SectionHeading({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-100">
      <span className="text-emerald-400">{icon}</span>
      {children}
    </h3>
  );
}

// ============================================================
// COMPONENT
// ============================================================

export default function JobCardApprovalsClient({
  role,
  username,
  canVerify,
  canSeniorApprove,
  canApprove,
}: Props) {
  const [jobCards, setJobCards] = useState<JobCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [selectedCard, setSelectedCard] = useState<JobCard | null>(null);

  const [comments, setComments] = useState('');
  const [workStatus, setWorkStatus] = useState<WorkStatus | ''>('');
  const [workAssessmentComments, setWorkAssessmentComments] = useState('');

  const [processing, setProcessing] = useState(false);

  // ==========================================================
  // CURRENT USER STAGE
  // ==========================================================

  const isHodOnly = canApprove && !canVerify && !canSeniorApprove;

  const isSeniorOnly =
    canSeniorApprove && !canVerify && !canApprove;

  const pageTitle = isHodOnly
    ? 'HOD Final Approval'
    : isSeniorOnly
      ? 'Senior Supervisor Approval'
      : canVerify && canSeniorApprove && canApprove
        ? 'Job Card Approval Centre'
        : 'Supervisor Review Inbox';

  const pageDescription = isHodOnly
    ? 'Review Job Cards approved by the Senior Supervisor and give final departmental approval.'
    : isSeniorOnly
      ? 'Review Job Cards verified by location Supervisors before forwarding them for HOD approval.'
      : 'Review daily work reports submitted by active Welfare employees.';

  // ==========================================================
  // LOAD JOB CARDS
  // ==========================================================

  const loadJobCards = useCallback(async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const response = await fetch('/api/job-card-approvals', {
        method: 'GET',
        cache: 'no-store',
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to load Job Cards.');
      }

      setJobCards(data.jobCards || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load Job Card approvals.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadJobCards();
  }, [loadJobCards]);

  // ==========================================================
  // REVIEW MODAL
  // ==========================================================

  function openReview(card: JobCard) {
    setSelectedCard(card);
    setComments('');
    setWorkStatus(card.supervisorWorkStatus || '');
    setWorkAssessmentComments(
      card.supervisorWorkAssessmentComments || '',
    );
    setError('');
  }

  function closeReview() {
    if (processing) return;

    setSelectedCard(null);
    setComments('');
    setWorkStatus('');
    setWorkAssessmentComments('');
  }

  // ==========================================================
  // REVIEW ACTION
  // ==========================================================

  async function handleReview(action: ReviewAction) {
    if (!selectedCard) return;

    if (
      (action === 'reject' || action === 'return') &&
      !comments.trim()
    ) {
      setError(
        action === 'return'
          ? 'Please explain why this Job Card is being returned for correction.'
          : 'Please enter a reason before rejecting this Job Card.',
      );
      return;
    }

    const isSupervisorStage = selectedCard.status === 'submitted';

    if (action === 'approve' && isSupervisorStage && !workStatus) {
      setError(
        'Please select the work completion status before approving this Job Card.',
      );
      return;
    }

    const confirmation =
      action === 'approve'
        ? `Approve this Job Card at the ${getStageLabel(selectedCard.status)} stage?`
        : action === 'return'
          ? 'Return this Job Card to the original worker for correction?'
          : 'Are you sure you want to reject this Job Card?';

    if (!window.confirm(confirmation)) return;

    setProcessing(true);
    setError('');

    try {
      const response = await fetch('/api/job-card-approvals', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jobCardId: selectedCard.id,
          action,
          comments: comments.trim(),
          workStatus: isSupervisorStage ? workStatus : undefined,
          workAssessmentComments: isSupervisorStage
            ? workAssessmentComments.trim()
            : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Review action failed.');
      }

      setSelectedCard(null);
      setComments('');
      setWorkStatus('');
      setWorkAssessmentComments('');

      await loadJobCards(true);

      window.alert(data.message || 'Review completed successfully.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to process this Job Card.',
      );
    } finally {
      setProcessing(false);
    }
  }

  // ==========================================================
  // SEARCH
  // ==========================================================

  const filteredCards = jobCards.filter((card) => {
    const searchText = search.trim().toLowerCase();

    if (!searchText) return true;

    return [
      card.jobCardNumber,
      card.employeeName,
      card.employeeNumber,
      card.designation || '',
      card.section || '',
      card.specificArea || '',
    ].some((value) => value.toLowerCase().includes(searchText));
  });

  // ==========================================================
  // DATE FORMATTING
  // ==========================================================

  function formatDate(value: string | null) {
    if (!value) return 'Not recorded';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return 'Not recorded';

    return date.toLocaleDateString('en-KE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function formatDateTime(value: string | null) {
    if (!value) return 'Not recorded';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return 'Not recorded';

    return date.toLocaleString('en-KE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  // ==========================================================
  // PAGE
  // ==========================================================

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#061a13] text-slate-100">
      {/* BACKGROUND EFFECTS */}

      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-emerald-500/[0.09] blur-[130px]" />
        <div className="absolute -right-40 top-1/3 h-[500px] w-[500px] rounded-full bg-teal-400/[0.07] blur-[130px]" />
        <div className="absolute bottom-0 left-1/3 h-[400px] w-[400px] rounded-full bg-green-500/[0.05] blur-[120px]" />
      </div>

      {/* HEADER */}

      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#071b15]/85 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300 shadow-lg shadow-emerald-950/30">
              <ClipboardCheck size={22} />
            </div>

            <div>
              <h1 className="text-sm font-bold tracking-wide text-white sm:text-base">
                Kentalya Welfare
              </h1>
              <p className="text-[11px] text-emerald-300/60">
                Job Card Approvals
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-white">{username}</p>
              <p className="text-[10px] capitalize text-emerald-200/50">
                {role.replaceAll('_', ' ')}
              </p>
            </div>

            <Link
              href="/dashboard"
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-emerald-400/30 hover:bg-emerald-400/10 hover:text-white"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-5 py-8 lg:px-8">
        {/* PAGE BANNER */}

        <section className="relative mb-8 overflow-hidden rounded-3xl border border-emerald-300/15 bg-gradient-to-br from-[#123d2b]/90 via-[#0d3022]/90 to-[#071e16]/95 p-7 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-9">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-emerald-200/[0.07]" />
          <div className="pointer-events-none absolute -right-10 -top-14 h-52 w-52 rounded-full border border-emerald-200/[0.07]" />

          <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-200">
                <ShieldCheck size={13} />
                Welfare review process
              </span>

              <h2 className="mt-5 font-serif text-3xl italic tracking-tight text-white sm:text-4xl">
                {pageTitle}
              </h2>

              <p className="mt-3 max-w-2xl text-sm leading-7 text-emerald-100/65">
                {pageDescription}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] text-emerald-100/50">
                <span className="flex items-center gap-1.5">
                  <Activity size={13} className="text-emerald-400" />
                  Approval workflow
                </span>
                <span className="text-emerald-100/20">•</span>
                <span>Supervisor</span>
                <ChevronRight size={12} />
                <span>Senior Supervisor</span>
                <ChevronRight size={12} />
                <span>HOD</span>
              </div>
            </div>

            <div className="flex min-w-40 items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.055] p-5 shadow-inner backdrop-blur-xl">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300">
                <ClipboardCheck size={23} />
              </div>

              <div>
                <p className="text-3xl font-bold tabular-nums text-white">
                  {jobCards.length}
                </p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200/55">
                  Pending reviews
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* APPROVAL STAGES */}

        <section className="mb-9 grid gap-3 md:grid-cols-3">
          {[
            {
              number: '01',
              title: 'Supervisor',
              description: 'Verifies the work performed and records the work assessment.',
              icon: <UserCheck size={19} />,
              color: 'text-emerald-300',
            },
            {
              number: '02',
              title: 'Senior Supervisor',
              description: "Reviews the Supervisor's verification and approves the report.",
              icon: <ShieldCheck size={19} />,
              color: 'text-blue-300',
            },
            {
              number: '03',
              title: 'Head of Department',
              description: 'Gives the final departmental approval.',
              icon: <CheckCircle2 size={19} />,
              color: 'text-purple-300',
            },
          ].map((stage) => (
            <div
              key={stage.number}
              className="rounded-2xl border border-white/[0.09] bg-white/[0.035] p-5 shadow-lg shadow-black/10 backdrop-blur-xl transition hover:border-emerald-300/20 hover:bg-white/[0.055]"
            >
              <div className="flex items-center justify-between">
                <div className={`flex items-center gap-2 ${stage.color}`}>
                  {stage.icon}
                  <p className="text-sm font-bold text-slate-100">
                    {stage.title}
                  </p>
                </div>
                <span className="font-serif text-xl italic text-white/20">
                  {stage.number}
                </span>
              </div>
              <p className="mt-3 text-xs leading-6 text-slate-400">
                {stage.description}
              </p>
            </div>
          ))}
        </section>

        {/* INBOX HEADER */}

        <section className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              Approval workspace
            </p>
            <h3 className="mt-1 font-serif text-2xl italic text-white">
              {isHodOnly
                ? 'Senior Supervisor-approved reports'
                : isSeniorOnly
                  ? 'Supervisor-verified reports'
                  : 'Job Cards awaiting review'}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Your inbox displays Job Cards awaiting your approval stage.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadJobCards(true)}
            disabled={loading || refreshing}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-emerald-400/30 hover:bg-emerald-400/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin text-emerald-300' : ''}
            />
            Refresh inbox
          </button>
        </section>

        {/* SEARCH */}

        <div className="mb-5 rounded-2xl border border-white/[0.09] bg-white/[0.035] p-4 shadow-lg shadow-black/10 backdrop-blur-xl">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-300/50"
            />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by employee, Job Card number, section or specific area..."
              className="w-full rounded-xl border border-white/10 bg-[#061a13]/80 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/10"
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
            <span>
              {filteredCards.length} {filteredCards.length === 1 ? 'record' : 'records'} displayed
            </span>
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="font-semibold text-emerald-300 hover:text-emerald-200"
              >
                Clear search
              </button>
            )}
          </div>
        </div>

        {/* ERROR */}

        {error && !selectedCard && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.08] p-4 text-sm text-rose-200">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* JOB CARD LIST */}

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-14 text-center backdrop-blur-xl">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-emerald-400/20 border-t-emerald-400" />
            <p className="text-sm text-slate-400">
              Loading Job Card approvals...
            </p>
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.035] px-6 py-16 text-center shadow-lg backdrop-blur-xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.08] text-emerald-300">
              <CheckCircle2 size={29} />
            </div>
            <h3 className="mt-5 font-serif text-2xl italic text-white">
              {search ? 'No matching Job Cards' : 'Inbox is clear'}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
              {search
                ? 'Try another employee name, employee number, Job Card number or working area.'
                : 'There are currently no Job Cards waiting for your review.'}
            </p>
          </div>
        ) : (
          <section className="grid gap-5 lg:grid-cols-2">
            {filteredCards.map((card) => (
              <article
                key={card.id}
                className="overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.035] shadow-xl shadow-black/10 backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-emerald-300/25 hover:bg-white/[0.055]"
              >
                {/* CARD HEADER */}

                <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] p-5">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
                      {card.jobCardNumber}
                    </p>
                    <h3 className="mt-2 truncate text-lg font-bold text-white">
                      {card.employeeName}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {card.employeeNumber}
                      {card.designation ? ` · ${card.designation}` : ''}
                    </p>
                  </div>

                  <span
                    className={`max-w-[48%] shrink-0 rounded-full border px-3 py-1.5 text-center text-[9px] font-bold uppercase leading-4 tracking-wide ${getStageBadgeStyle(card.status)}`}
                  >
                    {getStageLabel(card.status)}
                  </span>
                </div>

                {/* CARD DETAILS */}

                <div className="grid grid-cols-2 gap-3 p-5">
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <CalendarDays size={16} className="shrink-0 text-emerald-400/60" />
                    <span>{formatDate(card.jobDate)}</span>
                  </div>

                  <div className="flex items-start gap-2 text-sm text-slate-400">
                    <MapPin size={16} className="mt-0.5 shrink-0 text-emerald-400/60" />
                    <div className="min-w-0">
                      <p className="font-medium text-slate-300">
                        {card.section || 'Section not specified'}
                      </p>
                      <p className="mt-1 break-words text-xs text-emerald-300/70">
                        {card.specificArea || 'Area not specified'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 px-5 pb-5">
                  <div className="rounded-xl border border-white/[0.06] bg-[#061a13]/55 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/70">
                      Morning work · 7:00 AM–12:00 PM
                    </p>
                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                      {card.jobDescription}
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/[0.06] bg-[#061a13]/55 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/70">
                      Evening work · 1:00 PM–4:00 PM
                    </p>
                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                      {card.afterLunchWork || 'No evening work details recorded.'}
                    </p>
                  </div>

                  {card.defectsEncountered && (
                    <div className="rounded-xl border border-amber-400/15 bg-amber-400/[0.06] p-4">
                      <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        <AlertTriangle size={14} />
                        Defects / problems
                      </p>
                      <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm leading-6 text-amber-100/80">
                        {card.defectsEncountered}
                      </p>
                    </div>
                  )}

                  {card.supervisorWorkStatus && (
                    <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Supervisor work assessment
                      </p>
                      <span
                        className={`mt-2 inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getWorkStatusStyle(card.supervisorWorkStatus)}`}
                      >
                        {getWorkStatusLabel(card.supervisorWorkStatus)}
                      </span>
                    </div>
                  )}
                </div>

                {/* CARD FOOTER */}

                <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] bg-black/10 p-4">
                  <span className="text-[11px] text-slate-500">
                    Submitted: {formatDate(card.submittedAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openReview(card)}
                    className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-[#052014] shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-400"
                  >
                    <Eye size={15} />
                    Review report
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        <footer className="mt-12 border-t border-white/[0.08] py-6 text-center text-[10px] tracking-wide text-slate-600">
          Kentalya PLC <span className="mx-2 text-emerald-500/40">•</span> Welfare Management System
        </footer>
      </div>

      {/* =====================================================
          REVIEW MODAL
      ====================================================== */}

      {selectedCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-2 backdrop-blur-md sm:p-4">
          <div className="my-auto flex max-h-[96vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-emerald-300/15 bg-[#0b241a] shadow-2xl shadow-black/60 sm:rounded-3xl">
            {/* MODAL HEADER */}

            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 bg-gradient-to-r from-[#123d2b]/70 to-[#0b241a] p-5 sm:p-6">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-400">
                  {selectedCard.jobCardNumber}
                </p>
                <h2 className="mt-2 font-serif text-2xl italic text-white">
                  Review Daily Work Report
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  {selectedCard.employeeName} · {selectedCard.employeeNumber}
                </p>
                <span
                  className={`mt-3 inline-flex rounded-full border px-3 py-1 text-[10px] font-bold ${getStageBadgeStyle(selectedCard.status)}`}
                >
                  {getStageLabel(selectedCard.status)}
                </span>
              </div>

              <button
                type="button"
                onClick={closeReview}
                disabled={processing}
                className="rounded-xl border border-white/10 bg-white/[0.05] p-2 text-slate-400 transition hover:bg-rose-400/10 hover:text-rose-300 disabled:opacity-50"
                aria-label="Close review"
              >
                <X size={20} />
              </button>
            </div>

            {/* MODAL CONTENT */}

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
              {/* MODAL ERROR */}

              {error && (
                <div className="flex items-start gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.08] p-3 text-sm text-rose-200">
                  <AlertTriangle size={17} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              {/* EMPLOYEE AND LOCATION DETAILS */}

              <section>
                <SectionHeading icon={<User size={17} />}>
                  Employee and Work Information
                </SectionHeading>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <DetailBox label="Work date">
                    {formatDate(selectedCard.jobDate)}
                  </DetailBox>
                  <DetailBox label="Designation">
                    {selectedCard.designation || 'Not recorded'}
                  </DetailBox>
                  <DetailBox label="Work section">
                    {selectedCard.section || 'Not recorded'}
                  </DetailBox>
                  <DetailBox label="Specific working area" accent>
                    {selectedCard.specificArea || 'Not recorded'}
                  </DetailBox>
                </div>
              </section>

              {/* APPROVAL PROGRESS */}

              <section className="rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.035] p-4 sm:p-5">
                <SectionHeading icon={<UserCheck size={17} />}>
                  Approval Progress
                </SectionHeading>

                <div className="mt-4 space-y-3">
                  {/* SUPERVISOR */}

                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-bold text-slate-300">
                        1. Supervisor verification
                      </p>
                      {selectedCard.supervisorApprovedByName ? (
                        <CheckCircle2 size={17} className="text-emerald-400" />
                      ) : (
                        <Clock size={16} className="text-amber-400" />
                      )}
                    </div>
                    <p className="mt-2 text-sm font-bold text-white">
                      {selectedCard.supervisorApprovedByName || 'Awaiting Supervisor verification'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {formatDateTime(selectedCard.supervisorApprovedAt || null)}
                    </p>
                    {selectedCard.supervisorComments && (
                      <p className="mt-3 whitespace-pre-wrap rounded-lg bg-black/20 p-3 text-sm leading-6 text-slate-300">
                        {selectedCard.supervisorComments}
                      </p>
                    )}
                  </div>

                  {/* SENIOR SUPERVISOR */}

                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-bold text-slate-300">
                        2. Senior Supervisor approval
                      </p>
                      {selectedCard.seniorSupervisorApprovedByName ? (
                        <CheckCircle2 size={17} className="text-emerald-400" />
                      ) : (
                        <Clock size={16} className="text-amber-400" />
                      )}
                    </div>
                    <p className="mt-2 text-sm font-bold text-white">
                      {selectedCard.seniorSupervisorApprovedByName || 'Awaiting Senior Supervisor approval'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {formatDateTime(selectedCard.seniorSupervisorApprovedAt || null)}
                    </p>
                    {selectedCard.seniorSupervisorComments && (
                      <p className="mt-3 whitespace-pre-wrap rounded-lg bg-black/20 p-3 text-sm leading-6 text-slate-300">
                        {selectedCard.seniorSupervisorComments}
                      </p>
                    )}
                  </div>

                  {/* HOD */}

                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-bold text-slate-300">
                        3. HOD final approval
                      </p>
                      {selectedCard.hodApprovedByName ? (
                        <CheckCircle2 size={17} className="text-emerald-400" />
                      ) : (
                        <Clock size={16} className="text-amber-400" />
                      )}
                    </div>
                    <p className="mt-2 text-sm font-bold text-white">
                      {selectedCard.hodApprovedByName || 'Awaiting HOD final approval'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {formatDateTime(selectedCard.hodApprovedAt || null)}
                    </p>
                    {selectedCard.hodComments && (
                      <p className="mt-3 whitespace-pre-wrap rounded-lg bg-black/20 p-3 text-sm leading-6 text-slate-300">
                        {selectedCard.hodComments}
                      </p>
                    )}
                  </div>
                </div>

                {selectedCard.resubmissionCount ? (
                  <p className="mt-3 text-xs text-slate-400">
                    Resubmission count: {selectedCard.resubmissionCount}
                  </p>
                ) : null}

                {selectedCard.returnReason && (
                  <div className="mt-3 rounded-xl border border-orange-400/20 bg-orange-400/[0.07] p-3">
                    <p className="text-xs font-bold text-orange-300">
                      Previous correction reason
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-orange-100/80">
                      {selectedCard.returnReason}
                    </p>
                  </div>
                )}
              </section>

              {/* COMPLETE APPROVAL HISTORY */}

              <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5">
                <SectionHeading icon={<History size={17} />}>
                  Complete Job Card History
                </SectionHeading>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  This timeline records all submissions, approvals, correction returns, resubmissions and rejections.
                </p>

                <div className="mt-4">
                  {selectedCard.history?.length ? (
                    <div className="space-y-4">
                      {selectedCard.history.map((item, index) => (
                        <div key={item.id} className="relative flex gap-3">
                          <div className="flex flex-col items-center">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${getHistoryActionStyle(item.action)}`}
                            >
                              {item.action === 'returned_for_correction' ? (
                                <RotateCcw size={15} />
                              ) : item.action === 'rejected' ? (
                                <XCircle size={15} />
                              ) : (
                                <CheckCircle2 size={15} />
                              )}
                            </div>
                            {index < (selectedCard.history?.length ?? 0) - 1 && (
                              <div className="mt-1 min-h-8 w-px flex-1 bg-white/10" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                            <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-start">
                              <p className="text-sm font-bold text-slate-200">
                                {getHistoryActionLabel(item.action)}
                              </p>
                              <span className="text-[10px] text-slate-500">
                                {formatDateTime(item.createdAt)}
                              </span>
                            </div>

                            <p className="mt-2 text-xs text-slate-400">
                              By:{' '}
                              <span className="font-semibold text-emerald-200">
                                {item.actorName || `Account ${item.actorUserId}`}
                              </span>
                            </p>

                            <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-slate-600">
                              Stage: {item.approvalStage.replaceAll('_', ' ')}
                            </p>

                            {item.comments && (
                              <div className="mt-3 rounded-lg border border-white/[0.06] bg-black/20 p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                  Comments
                                </p>
                                <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-slate-300">
                                  {item.comments}
                                </p>
                              </div>
                            )}

                            {(item.previousStatus || item.newStatus) && (
                              <p className="mt-2 text-[10px] text-slate-600">
                                {item.previousStatus
                                  ? item.previousStatus.replaceAll('_', ' ')
                                  : 'New'}{' '}
                                →{' '}
                                {item.newStatus
                                  ? item.newStatus.replaceAll('_', ' ')
                                  : 'Not recorded'}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-5 text-center">
                      <History size={22} className="mx-auto text-slate-600" />
                      <p className="mt-2 text-sm text-slate-500">
                        No approval history has been recorded for this Job Card yet.
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* SUPERVISOR WORK ASSESSMENT */}

              {selectedCard.supervisorWorkStatus && (
                <section className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5">
                  <SectionHeading icon={<ClipboardCheck size={17} />}>
                    Supervisor Work Assessment
                  </SectionHeading>

                  <span
                    className={`mt-3 inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getWorkStatusStyle(selectedCard.supervisorWorkStatus)}`}
                  >
                    {getWorkStatusLabel(selectedCard.supervisorWorkStatus)}
                  </span>

                  <p className="mt-3 text-sm font-semibold text-white">
                    {selectedCard.supervisorAssessedByName || 'Assessor not recorded'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {formatDateTime(selectedCard.supervisorAssessedAt || null)}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                    {selectedCard.supervisorWorkAssessmentComments ||
                      'No work assessment comments recorded.'}
                  </p>
                </section>
              )}

              {/* MORNING WORK */}

              <section>
                <SectionHeading icon={<Clock size={17} />}>
                  Morning Work Details (7:00 AM–12:00 PM)
                </SectionHeading>
                <div className="mt-3 whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 text-sm leading-7 text-slate-300">
                  {selectedCard.jobDescription}
                </div>
              </section>

              {/* EVENING WORK */}

              <section>
                <SectionHeading icon={<Clock size={17} />}>
                  Evening Work Details (1:00 PM–4:00 PM)
                </SectionHeading>
                <div className="mt-3 whitespace-pre-wrap rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 text-sm leading-7 text-slate-300">
                  {selectedCard.afterLunchWork || 'No evening work details recorded.'}
                </div>
              </section>

              {/* EQUIPMENT */}

              <section>
                <SectionHeading icon={<Wrench size={17} />}>
                  Tools and Equipment Used
                </SectionHeading>
                <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
                  {selectedCard.equipment?.length ? (
                    <div className="space-y-3">
                      {selectedCard.equipment.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-semibold text-slate-200">
                              {item.equipmentName}
                            </p>
                            <span className="shrink-0 rounded-full border border-emerald-400/15 bg-emerald-400/[0.08] px-2.5 py-1 text-xs font-semibold text-emerald-300">
                              Qty: {item.quantity}
                            </span>
                          </div>

                          {item.remarks && (
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-400">
                              {item.remarks}
                            </p>
                          )}

                          {item.conditionOnIssue && (
                            <p className="mt-2 text-xs text-slate-500">
                              Condition on issue: {item.conditionOnIssue}
                            </p>
                          )}

                          {item.conditionOnReturn && (
                            <p className="mt-1 text-xs text-slate-500">
                              Condition on return: {item.conditionOnReturn}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">
                      No tools or equipment were recorded.
                    </p>
                  )}
                </div>
              </section>

              {/* DEFECTS */}

              <section>
                <SectionHeading icon={<AlertTriangle size={17} />}>
                  Defects / Problems Encountered
                </SectionHeading>
                <div className="mt-3 whitespace-pre-wrap rounded-xl border border-amber-400/15 bg-amber-400/[0.04] p-4 text-sm leading-7 text-slate-300">
                  {selectedCard.defectsEncountered ||
                    'No defects or problems reported.'}
                </div>
              </section>

              {/* SUPERVISOR ASSESSMENT INPUT */}

              {selectedCard.status === 'submitted' && (
                <section className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.045] p-4 sm:p-5">
                  <SectionHeading icon={<ClipboardCheck size={18} />}>
                    Supervisor Work Assessment
                  </SectionHeading>

                  <p className="mt-2 text-xs leading-6 text-slate-400">
                    Assess the actual work performed and select its current condition before forwarding the report to the Senior Supervisor.
                  </p>

                  <label
                    htmlFor="work-status"
                    className="mt-4 block text-sm font-semibold text-slate-200"
                  >
                    Work completion status <span className="text-rose-400">*</span>
                  </label>

                  <select
                    id="work-status"
                    value={workStatus}
                    onChange={(event) =>
                      setWorkStatus(event.target.value as WorkStatus | '')
                    }
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#061a13] px-3 py-3 text-sm text-white outline-none transition focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/10"
                  >
                    <option value="">Select work status</option>
                    {WORK_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  <label
                    htmlFor="work-assessment-comments"
                    className="mt-4 block text-sm font-semibold text-slate-200"
                  >
                    Supervisor assessment comments
                  </label>

                  <textarea
                    id="work-assessment-comments"
                    value={workAssessmentComments}
                    onChange={(event) => setWorkAssessmentComments(event.target.value)}
                    rows={4}
                    placeholder="Explain the work condition, outstanding work, issues or action required..."
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#061a13] p-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/10"
                  />

                  <p className="mt-2 text-[11px] leading-5 text-slate-500">
                    These assessment comments will be visible to the Senior Supervisor and HOD.
                  </p>
                </section>
              )}

              {/* REVIEW COMMENTS */}

              <section>
                <label
                  htmlFor="review-comments"
                  className="flex items-center gap-2 text-sm font-bold text-slate-200"
                >
                  <MessageSquare size={17} className="text-emerald-400" />
                  Review Comments / Correction Reason
                </label>

                <textarea
                  id="review-comments"
                  value={comments}
                  onChange={(event) => setComments(event.target.value)}
                  rows={4}
                  placeholder="Enter review comments. A reason is required when returning or rejecting a Job Card..."
                  className="mt-3 w-full rounded-xl border border-white/10 bg-[#061a13] p-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/10"
                />

                <p className="mt-2 text-[11px] text-slate-500">
                  Optional for approval. Required for Return for Correction or Rejection.
                </p>
              </section>
            </div>

            {/* MODAL ACTIONS */}

            <div className="flex shrink-0 flex-col-reverse justify-between gap-3 border-t border-white/10 bg-[#081d15] p-4 sm:flex-row sm:items-center sm:p-5">
              <button
                type="button"
                disabled={processing}
                onClick={closeReview}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.08] disabled:opacity-50"
              >
                Close
              </button>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleReview('return')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-orange-400/20 bg-orange-400/[0.07] px-4 py-2.5 text-sm font-semibold text-orange-300 transition hover:bg-orange-400/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RotateCcw size={16} />
                  Return for Correction
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleReview('reject')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/[0.07] px-4 py-2.5 text-sm font-semibold text-rose-300 transition hover:bg-rose-400/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <XCircle size={16} />
                  Reject
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleReview('approve')}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-[#052014] shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 size={16} />
                  {processing ? 'Processing...' : 'Approve'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
