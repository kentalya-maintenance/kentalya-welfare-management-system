
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';

import {
  HeartHandshake,
  ClipboardList,
  ClipboardCheck,
  Users,
  CalendarDays,
  ShieldCheck,
  BarChart3,
  Settings,
  LogOut,
  Clock3,
  ArrowUpRight,
  Sparkles,
  LayoutGrid,
  Activity,
  CheckCircle2,
} from 'lucide-react';

import { getSession, deleteSession } from '@/lib/auth';
import { hasPermission, PERMISSIONS } from '@/lib/permissions';
import LanguageSwitcher from '@/app/components/language-switcher';

const modules = [
  {
    title: 'Job Cards',
    description: 'Submit daily work reports and record tools and equipment used.',
    icon: ClipboardList,
    gradient: 'from-blue-500 to-blue-600',
    status: 'Core module',
    href: '/job-cards',
  },
  {
    title: 'Job Card Approvals',
    description: 'Review, verify and approve daily Welfare employee job reports.',
    icon: ClipboardCheck,
    gradient: 'from-emerald-500 to-teal-600',
    status: 'Core module',
    href: '/job-card-approvals',
  },
  {
    title: 'Out of Office / Delegate Approval',
    description: 'Delegate approval authority during your absence.',
    icon: CalendarDays,
    gradient: 'from-cyan-500 to-blue-600',
    status: 'Core module',
    href: '/out-of-office',
  },
  {
    title: 'Employee Directory',
    description: 'View and manage employee information.',
    icon: Users,
    gradient: 'from-violet-500 to-purple-600',
    status: 'Core module',
    href: '/employees',
  },
  {
    title: 'Work Scheduling',
    description: 'Organise daily tasks and employee assignments.',
    icon: CalendarDays,
    gradient: 'from-orange-500 to-amber-600',
    status: 'Core module',
    href: '/work-schedules',
  },
  {
    title: 'Safety & Defects',
    description: 'Record safety issues, equipment defects and incidents.',
    icon: ShieldCheck,
    gradient: 'from-rose-500 to-red-600',
    status: 'Core module',
    href: '/safety-reports',
  },
  {
    title: 'Reports',
    description: 'Review job completion, employee performance and welfare analytics.',
    icon: BarChart3,
    gradient: 'from-emerald-500 to-teal-600',
    status: 'Core module',
    href: '/reports',
  },
  {
    title: 'Administration',
    description: 'Manage accounts, roles and system permissions.',
    icon: Settings,
    gradient: 'from-slate-600 to-gray-700',
    status: 'Administrator',
    href: '/admin/users',
  },
];

function getStatusStyle(status: string) {
  if (status === 'Core module') {
    return 'border-emerald-300/30 bg-emerald-400/10 text-emerald-100';
  }

  if (status === 'Planned') {
    return 'border-amber-300/30 bg-amber-400/10 text-amber-100';
  }

  if (status === 'Administrator') {
    return 'border-violet-300/30 bg-violet-400/10 text-violet-100';
  }

  return 'border-white/20 bg-white/10 text-white/80';
}

async function logoutAction() {
  'use server';

  await deleteSession();
  redirect('/login');
}

function DashboardLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#071b14]">
      <div className="text-center">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
        <p className="text-sm text-emerald-100/60">
          Loading Welfare Dashboard...
        </p>
      </div>
    </main>
  );
}

async function DashboardContent() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const normalizedRole = String(session.role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');

  const isDirector = normalizedRole === 'director';

  const isWorker = [
    'welfare_staff',
    'welfare_worker',
    'worker',
  ].includes(normalizedRole);

  const canManageDelegation = [
    'supervisor',
    'senior_supervisor',
    'senior_welfare_supervisor',
    'head_of_department',
    'head_department',
    'hod',
    'department_head',
    'director',
  ].includes(normalizedRole) ||
    normalizedRole.includes('senior_supervisor') ||
    normalizedRole.includes('director') ||
    normalizedRole.includes('head_of_department');

  const canViewJobCardApprovals =
    hasPermission(session.role, PERMISSIONS.VERIFY_JOB_CARDS) ||
    hasPermission(session.role, PERMISSIONS.SENIOR_APPROVE_JOB_CARDS) ||
    hasPermission(session.role, PERMISSIONS.APPROVE_JOB_CARDS);

  const canViewReports =
    hasPermission(session.role, PERMISSIONS.VIEW_REPORTS) ||
    hasPermission(session.role, PERMISSIONS.VIEW_DEPARTMENT_REPORTS);

  const visibleModules = modules.filter((module) => {
    if (isDirector) {
      return [
        'Work Scheduling',
        'Out of Office / Delegate Approval',
        'Reports',
      ].includes(module.title);
    }

    if (isWorker) {
      return (
        module.title === 'Job Cards' ||
        module.title === 'Safety & Defects'
      );
    }

    if (module.title === 'Job Cards') {
      return false;
    }

    if (module.title === 'Job Card Approvals') {
      return canViewJobCardApprovals;
    }

    if (module.title === 'Out of Office / Delegate Approval') {
      return canManageDelegation;
    }

    if (module.title === 'Reports') {
      return canViewReports;
    }

    return true;
  });

  const totalModules = visibleModules.length;

  const liveModules = visibleModules.filter(
    (module) => module.status === 'Core module',
  ).length;

  const plannedModules = visibleModules.filter(
    (module) => module.status === 'Planned',
  ).length;

  const formattedRole = session.role.replaceAll('_', ' ');
  const initial = session.username?.[0]?.toUpperCase() ?? 'U';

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

      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#071b14]/75 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4 lg:px-8">

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-emerald-300 shadow-lg shadow-black/20 backdrop-blur-xl">
              <HeartHandshake size={23} />
            </div>

            <div>
              <h1 className="text-sm font-bold tracking-wide text-white sm:text-base">
                Kentalya Welfare
              </h1>
              <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-emerald-200/50">
                Management System
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 backdrop-blur-xl">
              <LanguageSwitcher />
            </div>

            <div className="hidden items-center gap-3 rounded-full border border-white/10 bg-white/[0.07] py-1.5 pl-1.5 pr-4 backdrop-blur-xl sm:flex">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-700 text-xs font-bold text-white shadow-lg">
                {initial}
              </div>

              <div className="leading-tight">
                <p className="text-xs font-semibold text-white">
                  {session.username}
                </p>
                <p className="text-[10px] capitalize text-emerald-100/50">
                  {formattedRole}
                </p>
              </div>
            </div>

            <form action={logoutAction}>
              <button
                type="submit"
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.07] px-3.5 py-2.5 text-sm font-semibold text-white/80 backdrop-blur-xl transition hover:border-rose-300/30 hover:bg-rose-500/10 hover:text-rose-200"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-7xl px-5 py-8 lg:px-8">

        {/* Hero */}
        <section className="relative mb-8 overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-br from-white/[0.13] via-white/[0.07] to-white/[0.03] p-7 shadow-2xl shadow-black/20 backdrop-blur-2xl sm:p-10">

          <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-emerald-400/20 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-teal-400/10 blur-[90px]" />

          <div className="relative flex flex-col justify-between gap-9 lg:flex-row lg:items-center">

            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-100 backdrop-blur-xl">
                <Sparkles size={13} />
                Welfare Management Portal
              </span>

              <p className="mt-7 text-xs font-semibold uppercase tracking-[0.28em] text-emerald-200/60">
                Your central operations workspace
              </p>

              <h2 className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">
                Welcome back,
                <span className="mt-1 block font-serif font-normal italic text-emerald-300">
                  {session.username}
                </span>
              </h2>

              <p className="mt-5 max-w-xl text-sm leading-7 text-emerald-50/65 sm:text-base">
                Manage employee welfare activities, daily work reports,
                equipment and workplace support from one central system.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-4 py-2 text-xs font-medium text-emerald-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
                  System operational
                </div>

                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-white/60">
                  <ShieldCheck size={14} />
                  Secure workspace
                </div>
              </div>
            </div>

            {/* Hero information panels */}
            <div className="grid grid-cols-2 gap-3 lg:min-w-[290px]">
              <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-xl">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/50">
                  Signed in as
                </p>
                <p className="mt-2 text-sm font-bold capitalize text-white">
                  {formattedRole}
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-xl">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/50">
                  Account ID
                </p>
                <p className="mt-2 truncate text-sm font-bold text-white">
                  {session.userId}
                </p>
              </div>

              <div className="col-span-2 rounded-2xl border border-emerald-300/20 bg-emerald-400/[0.08] p-4 backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-200/50">
                      Platform status
                    </p>
                    <p className="mt-2 text-sm font-semibold text-emerald-50">
                      All systems operational
                    </p>
                  </div>

                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-300/10 text-emerald-300">
                    <Activity size={21} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Statistics */}
        <section className="mb-12 grid gap-4 sm:grid-cols-3">

          <div className="group rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-xl shadow-black/10 backdrop-blur-2xl transition hover:-translate-y-1 hover:bg-white/[0.09]">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/10 text-white/80">
                <LayoutGrid size={20} />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-white/30">
                Overview
              </span>
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight text-white">
              {totalModules}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-100/50">
              Total accessible modules
            </p>
          </div>

          <div className="group rounded-2xl border border-emerald-300/15 bg-emerald-400/[0.07] p-5 shadow-xl shadow-black/10 backdrop-blur-2xl transition hover:-translate-y-1 hover:bg-emerald-400/[0.11]">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-300/10 text-emerald-300">
                <Activity size={20} />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-emerald-200/40">
                Active
              </span>
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight text-white">
              {liveModules}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-100/50">
              Live system modules
            </p>
          </div>

          <div className="group rounded-2xl border border-amber-300/15 bg-amber-400/[0.05] p-5 shadow-xl shadow-black/10 backdrop-blur-2xl transition hover:-translate-y-1 hover:bg-amber-400/[0.09]">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-300/10 text-amber-300">
                <Clock3 size={20} />
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-amber-200/40">
                Planning
              </span>
            </div>
            <p className="mt-5 text-3xl font-bold tracking-tight text-white">
              {plannedModules}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-100/50">
              Modules in planning
            </p>
          </div>
        </section>

        {/* Modules heading */}
        <section className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-emerald-300/60">
              Explore your workspace
            </p>

            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
              System <span className="font-serif font-normal italic text-emerald-300">Modules</span>
            </h2>

            <p className="mt-2 text-sm text-emerald-50/45">
              Access the different areas of the Welfare Management System.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-full border border-white/10 bg-white/[0.06] px-4 py-2 text-xs text-white/50 backdrop-blur-xl sm:self-auto">
            <Clock3 size={13} />
            Welfare operations portal
          </div>
        </section>

        {/* Module cards */}
        <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleModules.map((module) => {
            const Icon = module.icon;

            return (
              <Link
                key={module.title}
                href={module.href}
                className="group relative overflow-hidden rounded-[1.6rem] border border-white/10 bg-white/[0.055] p-6 shadow-xl shadow-black/10 backdrop-blur-2xl transition-all duration-300 hover:-translate-y-1.5 hover:border-emerald-300/30 hover:bg-white/[0.09] hover:shadow-2xl hover:shadow-emerald-950/30"
              >
                <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-emerald-400/0 blur-3xl transition-all duration-500 group-hover:bg-emerald-400/15" />

                <div className="relative flex items-start justify-between gap-3">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${module.gradient} text-white shadow-lg shadow-black/20 transition-transform duration-300 group-hover:scale-110`}
                  >
                    <Icon size={22} />
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wider ${getStatusStyle(module.status)}`}
                    >
                      {module.status}
                    </span>

                    <ArrowUpRight
                      size={17}
                      className="text-white/30 transition-all duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-emerald-300"
                    />
                  </div>
                </div>

                <h3 className="relative mt-6 text-lg font-semibold tracking-tight text-white">
                  {module.title}
                </h3>

                <p className="relative mt-2 min-h-12 text-sm leading-6 text-emerald-50/45 transition-colors group-hover:text-emerald-50/65">
                  {module.description}
                </p>

                <div className="relative mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 size={14} />
                    Open module
                  </div>

                  <span className="text-[10px] font-medium uppercase tracking-widest text-white/20 transition-colors group-hover:text-emerald-200/60">
                    Explore
                  </span>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Footer */}
        <footer className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-white/10 py-7 text-xs sm:flex-row">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.08] text-emerald-300">
              <HeartHandshake size={15} />
            </div>

            <div>
              <p className="font-semibold tracking-wide text-white/65">
                Kentalya PLC
              </p>
              <p className="text-[10px] text-white/30">
                Welfare Management System
              </p>
            </div>
          </div>

          <span className="text-white/30">
            © {new Date().getFullYear()} All rights reserved.
          </span>
        </footer>
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
