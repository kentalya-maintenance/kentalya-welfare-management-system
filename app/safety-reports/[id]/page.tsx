
'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ShieldCheck,
  AlertTriangle,
  CalendarDays,
  MapPin,
  UserRound,
  ClipboardList,
  RefreshCw,
  CheckCircle2,
  Clock,
  Wrench,
} from 'lucide-react';

type SafetyReport = {
  id: number;
  reportNumber: string;
  reportDate: string;
  reportType: string;
  severity: string;
  title: string;
  description: string;
  farm?: string | null;
  section?: string | null;
  location?: string | null;
  equipmentName?: string | null;
  equipmentCode?: string | null;
  immediateAction?: string | null;
  status: string;

  // Internal IDs are retained for application data handling.
  reportedByEmployeeId?: number | null;
  reportedByUserId?: number | null;
  assignedToEmployeeId?: number | null;

  // Read-only employee information returned by the API.
  reportedByEmployeeName?: string | null;
  reportedByEmployeeNumber?: string | null;
  submittedByEmployeeNumber?: string | null;

  createdAt?: string | null;
};

type CorrectiveAction = {
  id: number;
  actionDescription: string;
  status: string;
  dueDate?: string | null;
  createdAt?: string | null;
  employee?: {
    id: number;
    fullName: string;
    employeeNumber: string;
  } | null;
};

const categories: Record<string, string> = {
  hazard: 'Hazard',
  accident: 'Accident',
  injury: 'Injury',
  near_miss: 'Near Miss',
  equipment_defect: 'Equipment Defect',
};

const statusLabels: Record<string, string> = {
  open: 'Open',
  under_investigation: 'Under Investigation',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  closed: 'Closed',
  pending: 'Pending',
  completed: 'Completed',
};

const severityStyles: Record<string, string> = {
  low: 'bg-blue-50 text-blue-700',
  medium: 'bg-amber-50 text-amber-700',
  high: 'bg-orange-50 text-orange-700',
  critical: 'bg-red-50 text-red-700',
};

function formatDate(value?: string | null) {
  if (!value) return 'Not provided';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Africa/Nairobi',
  });
}

function Detail({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  return (
    <div className="rounded-lg bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-medium text-slate-900">
        {value === null || value === undefined || value === ''
          ? 'Not provided'
          : value}
      </p>
    </div>
  );
}

function SafetyReportDetailsContent() {
  const params = useParams<{ id: string }>();
  const reportId = Number(params.id);

  const [report, setReport] = useState<SafetyReport | null>(null);
  const [actions, setActions] = useState<CorrectiveAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionsError, setActionsError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    setActionsError('');

    try {
      if (!Number.isSafeInteger(reportId) || reportId <= 0) {
        throw new Error('Invalid safety report ID.');
      }

      const response = await fetch('/api/safety-reports', {
        cache: 'no-store',
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to retrieve safety reports.');
      }

      const foundReport = (data.reports || []).find(
        (item: SafetyReport) => Number(item.id) === reportId,
      );

      if (!foundReport) {
        throw new Error(
          'Safety report not found, or you do not have permission to view it.',
        );
      }

      setReport(foundReport);

      try {
        const actionsResponse = await fetch(
          `/api/safety-reports/actions?reportId=${reportId}`,
          { cache: 'no-store' },
        );

        const actionsData = await actionsResponse.json();

        if (!actionsResponse.ok || !actionsData.success) {
          throw new Error(
            actionsData.message || 'Unable to retrieve corrective actions.',
          );
        }

        setActions(actionsData.actions || []);
      } catch (actionError) {
        setActions([]);
        setActionsError(
          actionError instanceof Error
            ? actionError.message
            : 'Unable to retrieve corrective actions.',
        );
      }
    } catch (err) {
      setReport(null);
      setError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred.',
      );
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <Link
            href="/safety-reports/all"
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-emerald-700"
          >
            <ArrowLeft size={17} />
            Back to Safety Reports Register
          </Link>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-3 text-2xl font-bold text-slate-900">
                <ShieldCheck className="text-emerald-700" size={29} />
                Safety Report Details
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                View the submitted safety report and its corrective actions.
              </p>
            </div>

            <button
              onClick={loadReport}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? 'animate-spin' : ''}
              />
              Refresh
            </button>
          </div>
        </div>

        {loading && (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading safety report...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-white p-6">
            <div className="flex items-center gap-2 font-semibold text-red-700">
              <AlertTriangle size={20} />
              Unable to load safety report
            </div>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            <button
              onClick={loadReport}
              className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
            >
              Try Again
            </button>
          </div>
        )}

        {!loading && report && (
          <>
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Report Number
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">
                      {report.reportNumber}
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      {categories[report.reportType] || report.reportType}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-bold capitalize ${
                        severityStyles[report.severity] ||
                        'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {report.severity} Severity
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                      {statusLabels[report.status] || report.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-6 p-5">
                <div>
                  <h3 className="mb-3 text-base font-semibold text-slate-900">
                    Report Information
                  </h3>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Detail label="Report Title" value={report.title} />
                    <Detail
                      label="Report Date"
                      value={formatDate(report.reportDate)}
                    />
                    <Detail label="Farm" value={report.farm} />
                    <Detail label="Section" value={report.section} />
                    <Detail label="Specific Location" value={report.location} />
                    <Detail
                      label="Assigned Employee ID"
                      value={report.assignedToEmployeeId}
                    />
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 text-base font-semibold text-slate-900">
                    Description
                  </h3>
                  <div className="rounded-lg border border-slate-200 p-4">
                    <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                      {report.description || 'No description provided.'}
                    </p>
                  </div>
                </div>

                {report.immediateAction && (
                  <div>
                    <h3 className="mb-3 text-base font-semibold text-slate-900">
                      Immediate Action Taken
                    </h3>
                    <div className="rounded-lg border border-slate-200 p-4">
                      <p className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                        {report.immediateAction}
                      </p>
                    </div>
                  </div>
                )}

                {(report.equipmentName || report.equipmentCode) && (
                  <div>
                    <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
                      <Wrench size={18} />
                      Equipment Details
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Detail
                        label="Equipment Name"
                        value={report.equipmentName}
                      />
                      <Detail
                        label="Equipment Code"
                        value={report.equipmentCode}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="mb-3 text-base font-semibold text-slate-900">
                    Submission Information
                  </h3>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Detail
                      label="Reported By Employee"
                      value={
                        report.reportedByEmployeeName
                          ? `${report.reportedByEmployeeName}${
                              report.reportedByEmployeeNumber
                                ? ` (${report.reportedByEmployeeNumber})`
                                : ''
                            }`
                          : 'Employee record not linked'
                      }
                    />

                    <Detail
                      label="Submitted By (Employee Number)"
                      value={
                        report.submittedByEmployeeNumber ||
                        'User account not linked to an employee'
                      }
                    />

                    <Detail
                      label="Date Created"
                      value={formatDate(report.createdAt)}
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-3 border-b border-slate-200 p-5">
                <ClipboardList className="text-emerald-700" size={22} />
                <div>
                  <h2 className="font-bold text-slate-900">
                    Corrective Actions
                  </h2>
                  <p className="text-xs text-slate-500">
                    Actions recorded against this safety report.
                  </p>
                </div>
              </div>

              <div className="p-5">
                {actionsError && (
                  <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                    {actionsError}
                  </p>
                )}

                {actions.length === 0 ? (
                  <div className="py-8 text-center">
                    <ClipboardList
                      size={30}
                      className="mx-auto text-slate-300"
                    />
                    <p className="mt-2 text-sm font-medium text-slate-600">
                      No corrective actions recorded.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {actions.map((action) => (
                      <div
                        key={action.id}
                        className="rounded-lg border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-500">
                            Corrective Action #{action.id}
                          </span>
                          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                            {statusLabels[action.status] || action.status}
                          </span>
                        </div>

                        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-800">
                          {action.actionDescription}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <UserRound size={14} />
                            {action.employee?.fullName || 'Not assigned'}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays size={14} />
                            Due: {formatDate(action.dueDate)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock size={14} />
                            Created: {formatDate(action.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        <div className="pb-4 text-center text-xs text-slate-400">
          Kentalya PLC · Welfare Management System
        </div>
      </div>
    </main>
  );
}

export default function SafetyReportDetailsPage() {
  return (
    <Suspense fallback={<div className="p-6">Loading safety report...</div>}>
      <SafetyReportDetailsContent />
    </Suspense>
  );
}
