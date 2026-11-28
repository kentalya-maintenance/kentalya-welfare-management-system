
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
// WORK STATUS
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

function getWorkStatusLabel(status: WorkStatus | null) {
  return (
    WORK_STATUS_OPTIONS.find((item) => item.value === status)?.label ||
    'Not assessed'
  );
}

function getWorkStatusStyle(status: WorkStatus | null) {
  switch (status) {
    case 'completed':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';

    case 'in_progress':
      return 'bg-blue-50 text-blue-700 ring-blue-600/20';

    case 'on_hold':
      return 'bg-amber-50 text-amber-700 ring-amber-600/20';

    case 'not_completed':
      return 'bg-rose-50 text-rose-700 ring-rose-600/20';

    default:
      return 'bg-gray-100 text-gray-600 ring-gray-500/20';
  }
}

// ============================================================
// APPROVAL HISTORY HELPERS
// ============================================================

function getHistoryActionLabel(action: string) {
  const labels: Record<string, string> = {
    submitted: 'Job Card submitted',
    returned_for_correction: 'Returned for correction',
    resubmitted: 'Job Card resubmitted',
    supervisor_approved: 'Supervisor verification completed',
    senior_supervisor_approved:
      'Senior Supervisor approval completed',
    hod_approved: 'HOD final approval completed',
    rejected: 'Job Card rejected',
  };

  return labels[action] || action.replaceAll('_', ' ');
}

function getHistoryActionStyle(action: string) {
  switch (action) {
    case 'submitted':
    case 'resubmitted':
      return 'bg-blue-100 text-blue-700';

    case 'returned_for_correction':
      return 'bg-orange-100 text-orange-700';

    case 'supervisor_approved':
    case 'hod_approved':
      return 'bg-emerald-100 text-emerald-700';

    case 'senior_supervisor_approved':
      return 'bg-purple-100 text-purple-700';

    case 'rejected':
      return 'bg-rose-100 text-rose-700';

    default:
      return 'bg-gray-100 text-gray-600';
  }
}

// ============================================================
// APPROVAL STAGE HELPERS
// ============================================================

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
      return 'Review the previous approvals and give final departmental approval.';

    default:
      return 'Review the submitted Welfare Job Card.';
  }
}

function getStageBadgeStyle(status: string) {
  switch (status) {
    case 'submitted':
      return 'bg-amber-50 text-amber-700 ring-amber-600/20';

    case 'supervisor_approved':
      return 'bg-blue-50 text-blue-700 ring-blue-600/20';

    case 'senior_supervisor_approved':
      return 'bg-purple-50 text-purple-700 ring-purple-600/20';

    case 'hod_approved':
      return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';

    case 'returned_for_correction':
      return 'bg-orange-50 text-orange-700 ring-orange-600/20';

    case 'rejected':
      return 'bg-rose-50 text-rose-700 ring-rose-600/20';

    default:
      return 'bg-gray-100 text-gray-600 ring-gray-500/20';
  }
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
        throw new Error(
          data.message || 'Failed to load Job Cards.',
        );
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

    const isSupervisorStage =
      selectedCard.status === 'submitted';

    if (
      action === 'approve' &&
      isSupervisorStage &&
      !workStatus
    ) {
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

          workStatus: isSupervisorStage
            ? workStatus
            : undefined,

          workAssessmentComments: isSupervisorStage
            ? workAssessmentComments.trim()
            : undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'Review action failed.',
        );
      }

      setSelectedCard(null);
      setComments('');
      setWorkStatus('');
      setWorkAssessmentComments('');

      await loadJobCards(true);

      window.alert(
        data.message || 'Review completed successfully.',
      );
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
    ].some((value) =>
      value.toLowerCase().includes(searchText),
    );
  });

  // ==========================================================
  // DATE FORMATTING
  // ==========================================================

  function formatDate(value: string | null) {
    if (!value) return 'Not recorded';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Not recorded';
    }

    return date.toLocaleDateString('en-KE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  function formatDateTime(value: string | null) {
    if (!value) return 'Not recorded';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Not recorded';
    }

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
    <main className="min-h-screen bg-[#f4f7f5]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#123d2b] to-[#1c5a40] text-white shadow-md">
              <ClipboardCheck size={22} />
            </div>

            <div>
              <h1 className="text-sm font-bold text-gray-900 sm:text-base">
                Kentalya Welfare
              </h1>
              <p className="text-[11px] text-gray-500">
                Job Card Approvals
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-gray-900">
                {username}
              </p>
              <p className="text-[10px] capitalize text-gray-500">
                {role.replaceAll('_', ' ')}
              </p>
            </div>

            <Link
              href="/dashboard"
              className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              <ArrowLeft size={16} />
              <span className="hidden sm:inline">
                Dashboard
              </span>
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 lg:px-8">
        {/* PAGE BANNER */}

        <section className="mb-8 rounded-3xl bg-gradient-to-br from-[#0f3021] via-[#123d2b] to-[#0b2618] p-7 text-white shadow-xl sm:p-9">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-emerald-100">
                <ShieldCheck size={13} />
                Welfare review process
              </span>

              <h2 className="mt-4 text-2xl font-bold sm:text-3xl">
                {pageTitle}
              </h2>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-100/80">
                {pageDescription}
              </p>
            </div>

            <div className="flex min-w-36 items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                <ClipboardCheck size={22} />
              </div>

              <div>
                <p className="text-2xl font-bold">
                  {jobCards.length}
                </p>
                <p className="text-xs text-emerald-100/70">
                  Pending reviews
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* APPROVAL STAGES */}

        <section className="mb-8 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <UserCheck size={18} className="text-emerald-700" />
              <p className="text-sm font-bold text-gray-900">
                1. Supervisor
              </p>
            </div>
            <p className="mt-2 text-xs leading-5 text-gray-500">
              Verifies the work performed and records the work assessment.
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-blue-700" />
              <p className="text-sm font-bold text-gray-900">
                2. Senior Supervisor
              </p>
            </div>
            <p className="mt-2 text-xs leading-5 text-gray-500">
              Reviews the Supervisor's verification and approves the report.
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={18} className="text-purple-700" />
              <p className="text-sm font-bold text-gray-900">
                3. Head of Department
              </p>
            </div>
            <p className="mt-2 text-xs leading-5 text-gray-500">
              Gives the final departmental approval.
            </p>
          </div>
        </section>

        {/* INBOX HEADER */}

        <section className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-xl font-bold text-gray-900">
              {isHodOnly
                ? 'Senior Supervisor-approved reports'
                : isSeniorOnly
                  ? 'Supervisor-verified reports'
                  : 'Job Cards awaiting review'}
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              Your inbox displays Job Cards awaiting your approval stage.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadJobCards(true)}
            disabled={loading || refreshing}
            className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'animate-spin' : ''}
            />
            Refresh inbox
          </button>
        </section>

        {/* SEARCH */}

        <div className="mb-5 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search by employee, Job Card number, section or specific area..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm text-gray-800 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-100"
            />
          </div>
        </div>

        {/* ERROR */}

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <AlertTriangle
              size={18}
              className="mt-0.5 shrink-0"
            />
            <p>{error}</p>
          </div>
        )}

        {/* JOB CARD LIST */}

        {loading ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-emerald-800 border-t-transparent" />
            <p className="text-sm text-gray-500">
              Loading Job Card approvals...
            </p>
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white px-6 py-14 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 size={27} />
            </div>

            <h3 className="mt-4 text-lg font-bold text-gray-900">
              {search ? 'No matching Job Cards' : 'Inbox is clear'}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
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
                className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3 border-b border-gray-100 p-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                      {card.jobCardNumber}
                    </p>

                    <h3 className="mt-2 text-lg font-bold text-gray-900">
                      {card.employeeName}
                    </h3>

                    <p className="mt-1 text-xs text-gray-500">
                      {card.employeeNumber}
                      {card.designation
                        ? ` · ${card.designation}`
                        : ''}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1.5 text-center text-[10px] font-bold uppercase tracking-wide ring-1 ${getStageBadgeStyle(card.status)}`}
                  >
                    {getStageLabel(card.status)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 p-5">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <CalendarDays
                      size={16}
                      className="shrink-0 text-gray-400"
                    />
                    <span>{formatDate(card.jobDate)}</span>
                  </div>

                  <div className="flex items-start gap-2 text-sm text-gray-600">
                    <MapPin
                      size={16}
                      className="mt-0.5 shrink-0 text-gray-400"
                    />
                    <div className="min-w-0">
                      <p className="font-medium">
                        {card.section || 'Section not specified'}
                      </p>
                      <p className="mt-1 break-words text-xs text-emerald-700">
                        Specific area: {card.specificArea || 'Not specified'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 px-5 pb-5">
                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
                      Morning work · 7:00 AM–12:00 PM
                    </p>
                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                      {card.jobDescription}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
                      Evening work · 1:00 PM–4:00 PM
                    </p>
                    <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                      {card.afterLunchWork ||
                        'No evening work details recorded.'}
                    </p>
                  </div>

                  {card.defectsEncountered && (
                    <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
                      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-amber-800">
                        <AlertTriangle size={14} />
                        Defects / problems
                      </p>
                      <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-sm leading-6 text-amber-900">
                        {card.defectsEncountered}
                      </p>
                    </div>
                  )}

                  {card.supervisorWorkStatus && (
                    <div className="rounded-xl border border-gray-200 bg-white p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">
                        Supervisor work assessment
                      </p>
                      <span
                        className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1 ${getWorkStatusStyle(card.supervisorWorkStatus)}`}
                      >
                        {getWorkStatusLabel(card.supervisorWorkStatus)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/70 p-4">
                  <span className="text-xs text-gray-500">
                    Submitted: {formatDate(card.submittedAt)}
                  </span>

                  <button
                    type="button"
                    onClick={() => openReview(card)}
                    className="flex items-center gap-2 rounded-lg bg-[#123d2b] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1c5a40]"
                  >
                    <Eye size={16} />
                    Review report
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}

        <footer className="mt-12 border-t border-gray-200 py-6 text-center text-xs text-gray-400">
          Kentalya PLC · Welfare Management System
        </footer>
      </div>

      {/* =====================================================
          REVIEW MODAL
      ====================================================== */}

      {selectedCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="my-auto w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* MODAL HEADER */}

            <div className="flex items-start justify-between gap-4 border-b border-gray-200 p-5 sm:p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                  {selectedCard.jobCardNumber}
                </p>

                <h2 className="mt-1 text-xl font-bold text-gray-900">
                  Review Daily Work Report
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  {selectedCard.employeeName} · {selectedCard.employeeNumber}
                </p>

                <span
                  className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1 ${getStageBadgeStyle(selectedCard.status)}`}
                >
                  {getStageLabel(selectedCard.status)}
                </span>
              </div>

              <button
                type="button"
                onClick={closeReview}
                className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
                aria-label="Close review"
              >
                <X size={21} />
              </button>
            </div>

            {/* MODAL CONTENT */}

            <div className="max-h-[65vh] space-y-5 overflow-y-auto p-5 sm:p-6">
              {/* EMPLOYEE AND LOCATION DETAILS */}

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="text-[10px] font-bold uppercase text-gray-400">
                    Work date
                  </p>
                  <p className="mt-1 text-sm font-semibold text-gray-800">
                    {formatDate(selectedCard.jobDate)}
                  </p>
                </div>

                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="text-[10px] font-bold uppercase text-gray-400">
                    Designation
                  </p>
                  <p className="mt-1 text-sm font-semibold text-gray-800">
                    {selectedCard.designation || 'Not recorded'}
                  </p>
                </div>

                <div className="rounded-xl bg-gray-50 p-3">
                  <p className="text-[10px] font-bold uppercase text-gray-400">
                    Work section
                  </p>
                  <p className="mt-1 text-sm font-semibold text-gray-800">
                    {selectedCard.section || 'Not recorded'}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">
                    Specific working area
                  </p>
                  <p className="mt-1 break-words text-sm font-semibold text-emerald-900">
                    {selectedCard.specificArea || 'Not recorded'}
                  </p>
                </div>
              </div>

              {/* APPROVAL PROGRESS */}

              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                  <UserCheck
                    size={17}
                    className="text-emerald-700"
                  />
                  Approval Progress
                </h3>

                <div className="mt-3 space-y-3">
                  {/* SUPERVISOR */}

                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                    <p className="text-xs font-semibold text-gray-500">
                      1. Supervisor verification
                    </p>

                    <p className="mt-1 text-sm font-bold text-gray-900">
                      {selectedCard.supervisorApprovedByName ||
                        'Awaiting Supervisor verification'}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {formatDateTime(
                        selectedCard.supervisorApprovedAt || null,
                      )}
                    </p>

                    {selectedCard.supervisorComments && (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">
                        {selectedCard.supervisorComments}
                      </p>
                    )}
                  </div>

                  {/* SENIOR SUPERVISOR */}

                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                    <p className="text-xs font-semibold text-gray-500">
                      2. Senior Supervisor approval
                    </p>

                    <p className="mt-1 text-sm font-bold text-gray-900">
                      {selectedCard.seniorSupervisorApprovedByName ||
                        'Awaiting Senior Supervisor approval'}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {formatDateTime(
                        selectedCard.seniorSupervisorApprovedAt || null,
                      )}
                    </p>

                    {selectedCard.seniorSupervisorComments && (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">
                        {selectedCard.seniorSupervisorComments}
                      </p>
                    )}
                  </div>

                  {/* HOD */}

                  <div className="rounded-lg border border-gray-200 bg-white p-3">
                    <p className="text-xs font-semibold text-gray-500">
                      3. HOD final approval
                    </p>

                    <p className="mt-1 text-sm font-bold text-gray-900">
                      {selectedCard.hodApprovedByName ||
                        'Awaiting HOD final approval'}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {formatDateTime(
                        selectedCard.hodApprovedAt || null,
                      )}
                    </p>

                    {selectedCard.hodComments && (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">
                        {selectedCard.hodComments}
                      </p>
                    )}
                  </div>
                </div>

                {selectedCard.resubmissionCount ? (
                  <p className="mt-3 text-xs text-gray-600">
                    Resubmission count: {selectedCard.resubmissionCount}
                  </p>
                ) : null}

                {selectedCard.returnReason && (
                  <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-3">
                    <p className="text-xs font-bold text-orange-800">
                      Previous correction reason
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-orange-900">
                      {selectedCard.returnReason}
                    </p>
                  </div>
                )}
              </div>

              {/* COMPLETE APPROVAL HISTORY */}

              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                  <Clock size={17} className="text-emerald-700" />
                  Complete Job Card History
                </h3>

                <p className="mt-1 text-xs leading-5 text-gray-500">
                  This timeline records all submissions, approvals,
                  correction returns, resubmissions and rejections.
                </p>

                <div className="mt-4">
                  {selectedCard.history?.length ? (
                    <div className="space-y-4">
                      {selectedCard.history.map((item, index) => (
                        <div
                          key={item.id}
                          className="relative flex gap-3"
                        >
                          <div className="flex flex-col items-center">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${getHistoryActionStyle(item.action)}`}
                            >
                              {item.action === 'returned_for_correction' ? (
                                <RotateCcw size={16} />
                              ) : item.action === 'rejected' ? (
                                <XCircle size={16} />
                              ) : (
                                <CheckCircle2 size={16} />
                              )}
                            </div>

                            {index <
                              (selectedCard.history?.length ?? 0) - 1 && (
                              <div className="mt-1 min-h-8 w-px flex-1 bg-gray-200" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 rounded-lg border border-gray-100 bg-gray-50 p-3">
                            <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-start">
                              <p className="text-sm font-bold text-gray-900">
                                {getHistoryActionLabel(item.action)}
                              </p>

                              <span className="text-[10px] font-medium text-gray-400">
                                {formatDateTime(item.createdAt)}
                              </span>
                            </div>

                            <p className="mt-1 text-xs text-gray-600">
                              By:{' '}
                              <span className="font-semibold text-gray-800">
                                {item.actorName ||
                                  `Account ${item.actorUserId}`}
                              </span>
                            </p>

                            <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-gray-400">
                              Stage:{' '}
                              {item.approvalStage.replaceAll('_', ' ')}
                            </p>

                            {item.comments && (
                              <div className="mt-2 rounded-md border border-gray-200 bg-white p-2">
                                <p className="text-xs font-semibold text-gray-500">
                                  Comments
                                </p>
                                <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-gray-700">
                                  {item.comments}
                                </p>
                              </div>
                            )}

                            {(item.previousStatus || item.newStatus) && (
                              <p className="mt-2 text-[10px] text-gray-400">
                                {item.previousStatus
                                  ? item.previousStatus.replaceAll('_', ' ')
                                  : 'New'}{' '}
                                {' → '}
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
                    <div className="rounded-lg bg-gray-50 p-4 text-center">
                      <p className="text-sm text-gray-500">
                        No approval history has been recorded for this Job Card yet.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* SUPERVISOR WORK ASSESSMENT */}

              {selectedCard.supervisorWorkStatus && (
                <div className="rounded-xl border border-gray-200 bg-white p-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                    <ClipboardCheck
                      size={17}
                      className="text-emerald-700"
                    />
                    Supervisor Work Assessment
                  </h3>

                  <span
                    className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1 ${getWorkStatusStyle(selectedCard.supervisorWorkStatus)}`}
                  >
                    {getWorkStatusLabel(
                      selectedCard.supervisorWorkStatus,
                    )}
                  </span>

                  <p className="mt-2 text-sm font-semibold text-gray-900">
                    {selectedCard.supervisorAssessedByName ||
                      'Assessor not recorded'}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {formatDateTime(
                      selectedCard.supervisorAssessedAt || null,
                    )}
                  </p>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-gray-600">
                    {selectedCard.supervisorWorkAssessmentComments ||
                      'No work assessment comments recorded.'}
                  </p>
                </div>
              )}

              {/* MORNING WORK */}

              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                  <Clock
                    size={17}
                    className="text-emerald-700"
                  />
                  Morning Work Details (7:00 AM–12:00 PM)
                </h3>

                <div className="mt-2 whitespace-pre-wrap rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm leading-7 text-gray-700">
                  {selectedCard.jobDescription}
                </div>
              </div>

              {/* EVENING WORK */}

              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                  <Clock
                    size={17}
                    className="text-emerald-700"
                  />
                  Evening Work Details (1:00 PM–4:00 PM)
                </h3>

                <div className="mt-2 whitespace-pre-wrap rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm leading-7 text-gray-700">
                  {selectedCard.afterLunchWork ||
                    'No evening work details recorded.'}
                </div>
              </div>

              {/* EQUIPMENT */}

              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                  <Wrench
                    size={17}
                    className="text-emerald-700"
                  />
                  Tools and Equipment Used
                </h3>

                <div className="mt-2 rounded-xl border border-gray-200 bg-gray-50 p-4">
                  {selectedCard.equipment?.length ? (
                    <div className="space-y-3">
                      {selectedCard.equipment.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-gray-200 bg-white p-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-sm font-semibold text-gray-800">
                              {item.equipmentName}
                            </p>

                            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                              Qty: {item.quantity}
                            </span>
                          </div>

                          {item.remarks && (
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600">
                              {item.remarks}
                            </p>
                          )}

                          {item.conditionOnIssue && (
                            <p className="mt-2 text-xs text-gray-500">
                              Condition on issue: {item.conditionOnIssue}
                            </p>
                          )}

                          {item.conditionOnReturn && (
                            <p className="mt-1 text-xs text-gray-500">
                              Condition on return: {item.conditionOnReturn}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">
                      No tools or equipment were recorded.
                    </p>
                  )}
                </div>
              </div>

              {/* DEFECTS */}

              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                  <AlertTriangle
                    size={17}
                    className="text-amber-600"
                  />
                  Defects / Problems Encountered
                </h3>

                <div className="mt-2 whitespace-pre-wrap rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm leading-7 text-gray-700">
                  {selectedCard.defectsEncountered ||
                    'No defects or problems reported.'}
                </div>
              </div>

              {/* SUPERVISOR ASSESSMENT INPUT */}

              {selectedCard.status === 'submitted' && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                    <ClipboardCheck
                      size={18}
                      className="text-emerald-700"
                    />
                    Supervisor Work Assessment
                  </h3>

                  <p className="mt-1 text-xs leading-5 text-gray-600">
                    Assess the actual work performed and select its current condition before forwarding the report to the Senior Supervisor.
                  </p>

                  <label
                    htmlFor="work-status"
                    className="mt-4 block text-sm font-semibold text-gray-800"
                  >
                    Work completion status{' '}
                    <span className="text-rose-600">*</span>
                  </label>

                  <select
                    id="work-status"
                    value={workStatus}
                    onChange={(event) =>
                      setWorkStatus(
                        event.target.value as WorkStatus | '',
                      )
                    }
                    className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm text-gray-800 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  >
                    <option value="">
                      Select work status
                    </option>

                    {WORK_STATUS_OPTIONS.map((option) => (
                      <option
                        key={option.value}
                        value={option.value}
                      >
                        {option.label}
                      </option>
                    ))}
                  </select>

                  <label
                    htmlFor="work-assessment-comments"
                    className="mt-4 block text-sm font-semibold text-gray-800"
                  >
                    Supervisor assessment comments
                  </label>

                  <textarea
                    id="work-assessment-comments"
                    value={workAssessmentComments}
                    onChange={(event) =>
                      setWorkAssessmentComments(event.target.value)
                    }
                    rows={4}
                    placeholder="Explain the work condition, outstanding work, issues or action required..."
                    className="mt-2 w-full rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-800 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  />

                  <p className="mt-1 text-xs text-gray-500">
                    These assessment comments will be visible to the Senior Supervisor and HOD.
                  </p>
                </div>
              )}

              {/* REVIEW COMMENTS */}

              <div>
                <label
                  htmlFor="review-comments"
                  className="flex items-center gap-2 text-sm font-bold text-gray-900"
                >
                  <MessageSquare
                    size={17}
                    className="text-emerald-700"
                  />
                  Review Comments / Correction Reason
                </label>

                <textarea
                  id="review-comments"
                  value={comments}
                  onChange={(event) =>
                    setComments(event.target.value)
                  }
                  rows={4}
                  placeholder="Enter review comments. A reason is required when returning or rejecting a Job Card..."
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-800 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />

                <p className="mt-1 text-xs text-gray-400">
                  Optional for approval. Required for Return for Correction or Rejection.
                </p>
              </div>
            </div>

            {/* MODAL ACTIONS */}

            <div className="flex flex-col-reverse justify-between gap-3 border-t border-gray-200 bg-gray-50 p-5 sm:flex-row sm:items-center sm:p-6">
              <button
                type="button"
                disabled={processing}
                onClick={closeReview}
                className="rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
              >
                Close
              </button>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleReview('return')}
                  className="flex items-center justify-center gap-2 rounded-lg border border-orange-200 bg-white px-4 py-2.5 text-sm font-semibold text-orange-700 transition hover:bg-orange-50 disabled:opacity-50"
                >
                  <RotateCcw size={17} />
                  Return for Correction
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleReview('reject')}
                  className="flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <XCircle size={17} />
                  Reject
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleReview('approve')}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#123d2b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1c5a40] disabled:opacity-50"
                >
                  <CheckCircle2 size={17} />
                  {processing
                    ? 'Processing...'
                    : 'Approve'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
