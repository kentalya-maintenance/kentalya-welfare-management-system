
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  ShieldCheck,
  ClipboardList,
  Clock3,
  CheckCircle2,
  Plus,
  Activity,
  Wrench,
  HeartPulse,
  Flame,
  Eye,
} from 'lucide-react';
import { and, count, eq, inArray, or } from 'drizzle-orm';

export const instant = false;

import { getSession } from '@/lib/auth';
import { hasPermission, PERMISSIONS } from '@/lib/permissions';
import { db } from '@/db';
import {
  safetyReports,
  employeeSupervisorAssignments,
} from '@/db/schema';

async function getStatistics(session: {
  userId: number;
  employeeId: number | null;
  role: string;
}) {
  const conditions = [];

  const canViewAll =
    hasPermission(session.role, PERMISSIONS.VIEW_ALL_SAFETY_REPORTS) ||
    hasPermission(session.role, PERMISSIONS.VIEW_DEPARTMENT_SAFETY_REPORTS);

  if (!canViewAll) {
    if (
      hasPermission(session.role, PERMISSIONS.VIEW_ASSIGNED_SAFETY_REPORTS) &&
      session.employeeId
    ) {
      const supervisedEmployeeIds = db
        .select({
          employeeId: employeeSupervisorAssignments.employeeId,
        })
        .from(employeeSupervisorAssignments)
        .where(
          eq(
            employeeSupervisorAssignments.supervisorEmployeeId,
            session.employeeId,
          ),
        );

      conditions.push(
        or(
          eq(safetyReports.reportedByUserId, session.userId),
          inArray(safetyReports.reportedByEmployeeId, supervisedEmployeeIds),
          inArray(safetyReports.assignedToEmployeeId, supervisedEmployeeIds),
          eq(safetyReports.assignedToEmployeeId, session.employeeId),
        )!,
      );
    } else {
      const ownConditions = [
        eq(safetyReports.reportedByUserId, session.userId),
      ];

      if (session.employeeId) {
        ownConditions.push(
          eq(safetyReports.reportedByEmployeeId, session.employeeId),
        );
      }

      conditions.push(or(...ownConditions)!);
    }
  }

  const whereCondition =
    conditions.length > 0 ? and(...conditions) : undefined;

  const [
    totalResult,
    openResult,
    investigationResult,
    resolvedResult,
    criticalResult,
  ] = await Promise.all([
    db.select({ total: count() }).from(safetyReports).where(whereCondition),
    db
      .select({ total: count() })
      .from(safetyReports)
      .where(
        whereCondition
          ? and(whereCondition, eq(safetyReports.status, 'open'))
          : eq(safetyReports.status, 'open'),
      ),
    db
      .select({ total: count() })
      .from(safetyReports)
      .where(
        whereCondition
          ? and(
              whereCondition,
              eq(safetyReports.status, 'under_investigation'),
            )
          : eq(safetyReports.status, 'under_investigation'),
      ),
    db
      .select({ total: count() })
      .from(safetyReports)
      .where(
        whereCondition
          ? and(whereCondition, eq(safetyReports.status, 'resolved'))
          : eq(safetyReports.status, 'resolved'),
      ),
    db
      .select({ total: count() })
      .from(safetyReports)
      .where(
        whereCondition
          ? and(whereCondition, eq(safetyReports.severity, 'critical'))
          : eq(safetyReports.severity, 'critical'),
      ),
  ]);

  return {
    total: Number(totalResult[0]?.total ?? 0),
    open: Number(openResult[0]?.total ?? 0),
    investigation: Number(investigationResult[0]?.total ?? 0),
    resolved: Number(resolvedResult[0]?.total ?? 0),
    critical: Number(criticalResult[0]?.total ?? 0),
  };
}

const quickLinks = [
  {
    title: 'Hazard Reports',
    description: 'Unsafe conditions and potential workplace risks.',
    icon: AlertTriangle,
    iconStyle: 'bg-amber-400/10 text-amber-300 border-amber-300/15',
    type: 'hazard',
  },
  {
    title: 'Accidents & Injuries',
    description: 'Record workplace accidents and employee injuries.',
    icon: HeartPulse,
    iconStyle: 'bg-rose-400/10 text-rose-300 border-rose-300/15',
    type: 'accident',
  },
  {
    title: 'Near Misses',
    description: 'Record incidents that could have caused harm.',
    icon: Eye,
    iconStyle: 'bg-violet-400/10 text-violet-300 border-violet-300/15',
    type: 'near_miss',
  },
  {
    title: 'Equipment Defects',
    description: 'Report faulty equipment requiring attention.',
    icon: Wrench,
    iconStyle: 'bg-sky-400/10 text-sky-300 border-sky-300/15',
    type: 'equipment_defect',
  },
];

export default async function SafetyReportsPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const canView =
    hasPermission(session.role, PERMISSIONS.VIEW_ALL_SAFETY_REPORTS) ||
    hasPermission(session.role, PERMISSIONS.VIEW_DEPARTMENT_SAFETY_REPORTS) ||
    hasPermission(session.role, PERMISSIONS.VIEW_ASSIGNED_SAFETY_REPORTS) ||
    hasPermission(session.role, PERMISSIONS.VIEW_OWN_SAFETY_REPORTS);

  if (!canView) {
    redirect('/dashboard');
  }

  const stats = await getStatistics({
    userId: session.userId,
    employeeId: session.employeeId,
    role: session.role,
  });

  const statisticCards = [
    {
      title: 'Total Reports',
      value: stats.total,
      description: 'All reports visible to you',
      icon: ClipboardList,
      iconStyle: 'bg-sky-400/10 text-sky-300',
    },
    {
      title: 'Open Reports',
      value: stats.open,
      description: 'Awaiting investigation',
      icon: AlertTriangle,
      iconStyle: 'bg-amber-400/10 text-amber-300',
    },
    {
      title: 'Under Investigation',
      value: stats.investigation,
      description: 'Currently being addressed',
      icon: Activity,
      iconStyle: 'bg-violet-400/10 text-violet-300',
    },
    {
      title: 'Resolved Reports',
      value: stats.resolved,
      description: 'Successfully resolved',
      icon: CheckCircle2,
      iconStyle: 'bg-emerald-400/10 text-emerald-300',
    },
  ];

  const canCreate = hasPermission(
    session.role,
    PERMISSIONS.CREATE_SAFETY_REPORTS,
  );

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#071b14] text-white">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -left-40 -top-40 h-[480px] w-[480px] rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute -right-40 top-40 h-[420px] w-[420px] rounded-full bg-teal-400/10 blur-[120px]" />
        <div className="absolute bottom-0 left-1/3 h-[350px] w-[350px] rounded-full bg-green-500/5 blur-[110px]" />
      </div>

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#071b14]/80 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-white/70 transition hover:border-emerald-400/30 hover:bg-emerald-400/10 hover:text-white"
              aria-label="Back to dashboard"
            >
              <ArrowLeft size={18} />
            </Link>

            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-400/10 text-emerald-300">
              <ShieldCheck size={21} />
            </div>

            <div>
              <h1 className="text-sm font-bold tracking-wide text-white">
                Safety & Defects
              </h1>
              <p className="text-xs text-white/45">
                Workplace safety management
              </p>
            </div>
          </div>

          {canCreate && (
            <Link
              href="/safety-reports/new"
              className="flex items-center gap-2 rounded-xl border border-emerald-300/20 bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-400"
            >
              <Plus size={17} />
              <span className="hidden sm:inline">New Report</span>
              <span className="sm:hidden">New</span>
            </Link>
          )}
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-5 py-8 lg:px-8">
        <section className="relative mb-8 overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#153d2d]/95 via-[#102f24]/95 to-[#10251e]/95 p-7 shadow-2xl shadow-black/20 backdrop-blur-2xl sm:p-9">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-24 h-80 w-80 rounded-full bg-emerald-400/10 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-32 right-1/3 h-64 w-64 rounded-full bg-teal-300/10 blur-3xl"
          />

          <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/15 bg-emerald-300/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-200">
                <ShieldCheck size={13} />
                Workplace Safety
              </span>

              <h2 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                <span className="font-serif italic font-normal text-emerald-200">
                  Safety & Defects
                </span>{' '}
                Management
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-7 text-emerald-50/65">
                Identify hazards, report incidents, monitor equipment defects
                and track corrective actions to maintain a safer workplace.
              </p>
            </div>

            <div className="min-w-52 rounded-2xl border border-rose-300/15 bg-rose-400/[0.07] p-5 shadow-lg backdrop-blur-xl">
              <div className="flex items-center gap-2 text-rose-200">
                <Flame size={18} />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Critical Reports
                </span>
              </div>
              <p className="mt-3 text-4xl font-semibold tabular-nums text-white">
                {stats.critical}
              </p>
              <p className="mt-1 text-xs text-rose-100/55">
                Require urgent attention
              </p>
            </div>
          </div>
        </section>

        <section className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statisticCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="group rounded-2xl border border-white/[0.09] bg-white/[0.045] p-5 shadow-lg shadow-black/10 backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-emerald-300/20 hover:bg-white/[0.075]"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.iconStyle}`}
                  >
                    <Icon size={21} />
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-medium text-white/40">
                    Live
                  </span>
                </div>

                <p className="mt-5 text-3xl font-semibold tabular-nums text-white">
                  {item.value}
                </p>

                <h3 className="mt-1 text-sm font-semibold text-white/85">
                  {item.title}
                </h3>

                <p className="mt-1 text-xs text-white/40">
                  {item.description}
                </p>
              </div>
            );
          })}
        </section>

        <section className="mb-10">
          <div className="mb-5">
            <h2 className="text-xl font-semibold text-white">
              Report <span className="font-serif italic font-normal text-emerald-300">Categories</span>
            </h2>
            <p className="mt-1 text-sm text-white/45">
              Select a category when creating a new safety report.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {quickLinks.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.title}
                  href={
                    canCreate
                      ? `/safety-reports/new?type=${item.type}`
                      : '/safety-reports/all'
                  }
                  className="group rounded-2xl border border-white/[0.09] bg-white/[0.045] p-5 shadow-lg shadow-black/10 backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-emerald-300/25 hover:bg-white/[0.075]"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border ${item.iconStyle}`}
                    >
                      <Icon size={21} />
                    </div>

                    <ArrowRight
                      size={17}
                      className="text-white/25 transition group-hover:translate-x-1 group-hover:text-emerald-300"
                    />
                  </div>

                  <h3 className="mt-5 text-sm font-semibold text-white">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-xs leading-6 text-white/45">
                    {item.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.045] p-6 shadow-lg shadow-black/10 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-300/15 bg-emerald-400/10 text-emerald-300">
                <ClipboardList size={20} />
              </div>
              <div>
                <h3 className="font-semibold text-white">
                  Safety Reports Register
                </h3>
                <p className="mt-1 text-xs text-white/45">
                  View and track recorded reports.
                </p>
              </div>
            </div>

            <Link
              href="/safety-reports/all"
              className="mt-6 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.035] px-4 py-3 text-sm font-semibold text-white/75 transition hover:border-emerald-300/25 hover:bg-emerald-400/10 hover:text-emerald-200"
            >
              View All Reports
              <ArrowRight size={17} />
            </Link>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-white/[0.045] p-6 shadow-lg shadow-black/10 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/15 bg-amber-400/10 text-amber-300">
                <Clock3 size={20} />
              </div>
              <div>
                <h3 className="font-semibold text-white">
                  Corrective Actions
                </h3>
                <p className="mt-1 text-xs text-white/45">
                  Follow up on actions assigned to address reported issues.
                </p>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-white/[0.025] px-4 py-3 text-xs leading-5 text-white/45">
              Corrective actions are managed within each safety report.
            </div>
          </div>
        </section>

        <footer className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 py-6 text-xs text-white/35 sm:flex-row">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 transition hover:text-emerald-300"
          >
            <ArrowLeft size={14} />
            Return to Dashboard
          </Link>

          <span>Kentalya PLC · Welfare Management System</span>
        </footer>
      </div>
    </main>
  );
}
