
import { NextRequest, NextResponse } from 'next/server';
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  lte,
  ne,
  or,
} from 'drizzle-orm';

import { db } from '@/db';
import {
  appUsers,
  employees,
  approvalDelegations,
} from '@/db/schema';
import { getSession } from '@/lib/auth';

function normalizeRole(role: string | null | undefined): string {
  return (role || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function getAllowedDelegateRoles(delegatorRole: string): string[] {
  const role = normalizeRole(delegatorRole);

  if (role === 'director') {
    return ['director'];
  }

  if (
    role === 'head_of_department' ||
    role === 'hod' ||
    role === 'department_head'
  ) {
    return ['senior_supervisor'];
  }

  if (role === 'senior_supervisor') {
    return ['supervisor'];
  }

  return [];
}

function isAllowedDelegate(
  delegatorRole: string,
  delegateRole: string,
): boolean {
  return getAllowedDelegateRoles(delegatorRole).includes(
    normalizeRole(delegateRole),
  );
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
async function getCurrentAccount() {
  const session = await getSession();

  if (!session?.userId) {
    return null;
  }

  const [account] = await db
    .select({
      id: appUsers.id,
      employeeId: appUsers.employeeId,
      username: appUsers.username,
      role: appUsers.role,
      isActive: appUsers.isActive,
    })
    .from(appUsers)
    .where(eq(appUsers.id, Number(session.userId)))
    .limit(1);

  if (!account || account.isActive !== 'yes') {
    return null;
  }

  return account;
}

// GET: Load delegations and eligible delegates.
export async function GET() {
  try {
    const account = await getCurrentAccount();

    if (!account) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized.' },
        { status: 401 },
      );
    }

    const allowedRoles = getAllowedDelegateRoles(account.role);

    const delegationRows = await db
      .select({
        id: approvalDelegations.id,
        delegatorUserId: approvalDelegations.delegatorUserId,
        delegateUserId: approvalDelegations.delegateUserId,
        delegatorRole: approvalDelegations.delegatorRole,
        startDate: approvalDelegations.startDate,
        endDate: approvalDelegations.endDate,
        reason: approvalDelegations.reason,
        status: approvalDelegations.status,
        createdAt: approvalDelegations.createdAt,
        cancelledAt: approvalDelegations.cancelledAt,
        cancelledBy: approvalDelegations.cancelledBy,
      })
      .from(approvalDelegations)
      .where(
        or(
          eq(approvalDelegations.delegatorUserId, account.id),
          eq(approvalDelegations.delegateUserId, account.id),
        ),
      )
      .orderBy(desc(approvalDelegations.createdAt));

    const relatedUserIds = [
      ...new Set(
        delegationRows.flatMap((row) => [
          row.delegatorUserId,
          row.delegateUserId,
        ]),
      ),
    ];

    const relatedUsers = relatedUserIds.length > 0
      ? await db
          .select({
            id: appUsers.id,
            username: appUsers.username,
            role: appUsers.role,
            employeeId: appUsers.employeeId,
            fullName: employees.fullName,
          })
          .from(appUsers)
          .leftJoin(employees, eq(appUsers.employeeId, employees.id))
          .where(inArray(appUsers.id, relatedUserIds))
      : [];

    const userMap = new Map(
      relatedUsers.map((user) => [user.id, user]),
    );

    const formattedDelegations = delegationRows.map((row) => {
      const delegator = userMap.get(row.delegatorUserId);
      const delegate = userMap.get(row.delegateUserId);

      return {
        id: row.id,
        delegatorUserId: row.delegatorUserId,
        delegateUserId: row.delegateUserId,
        delegatorRole: row.delegatorRole,
        startDate: row.startDate,
        endDate: row.endDate,
        reason: row.reason,
        status: row.status,
        isActive: row.status === 'active',
        createdAt: row.createdAt,
        cancelledAt: row.cancelledAt,
        cancelledBy: row.cancelledBy,
        delegator: {
          id: row.delegatorUserId,
          username: delegator?.username || '',
          role: delegator?.role || row.delegatorRole,
          fullName: delegator?.fullName || null,
        },
        delegate: {
          id: row.delegateUserId,
          username: delegate?.username || '',
          role: delegate?.role || '',
          fullName: delegate?.fullName || null,
        },
        isMyDelegation: row.delegatorUserId === account.id,
        isDelegatedToMe: row.delegateUserId === account.id,
      };
    });

    const eligibleAccounts = allowedRoles.length > 0
      ? await db
          .select({
            id: appUsers.id,
            username: appUsers.username,
            role: appUsers.role,
            employeeId: appUsers.employeeId,
            fullName: employees.fullName,
          })
          .from(appUsers)
          .leftJoin(employees, eq(appUsers.employeeId, employees.id))
          .where(
            and(
              eq(appUsers.isActive, 'yes'),
              ne(appUsers.id, account.id),
              inArray(appUsers.role, allowedRoles),
            ),
          )
      : [];

    const eligibleDelegates = eligibleAccounts.map((user) => ({
      id: user.id,
      username: user.username,
      role: user.role,
      employeeId: user.employeeId,
      fullName: user.fullName,
    }));

    return NextResponse.json({
      success: true,
      currentRole: account.role,
      delegations: formattedDelegations,
      eligibleDelegates,
      canCreateDelegation: allowedRoles.length > 0,
    });
  } catch (error) {
    console.error('GET approval delegations error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to load approval delegations.',
      },
      { status: 500 },
    );
  }
}

// POST: Create a delegation for the logged-in user's own authority.
export async function POST(request: NextRequest) {
  try {
    const account = await getCurrentAccount();

    if (!account) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized.' },
        { status: 401 },
      );
    }

    const allowedRoles = getAllowedDelegateRoles(account.role);

    if (allowedRoles.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: 'You are not authorised to delegate approval authority.',
        },
        { status: 403 },
      );
    }

    const body = await request.json();

    const delegateUserId = Number(body.delegateUserId);
    const startDate = String(body.startDate || '').trim();
    const endDate = String(body.endDate || '').trim();
    const reason = String(body.reason || '').trim();

    if (
      !Number.isInteger(delegateUserId) ||
      delegateUserId <= 0 ||
      !startDate ||
      !endDate ||
      !reason
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'Select a delegate, start date, end date, and provide a reason.',
        },
        { status: 400 },
      );
    }

    if (!validDate(startDate) || !validDate(endDate)) {
      return NextResponse.json(
        { success: false, message: 'Enter valid delegation dates.' },
        { status: 400 },
      );
    }

    if (endDate < startDate) {
      return NextResponse.json(
        {
          success: false,
          message: 'The end date cannot be before the start date.',
        },
        { status: 400 },
      );
    }

    if (delegateUserId === account.id) {
      return NextResponse.json(
        { success: false, message: 'You cannot delegate to yourself.' },
        { status: 400 },
      );
    }

    const [delegate] = await db
      .select({
        id: appUsers.id,
        username: appUsers.username,
        role: appUsers.role,
        isActive: appUsers.isActive,
      })
      .from(appUsers)
      .where(eq(appUsers.id, delegateUserId))
      .limit(1);

    if (!delegate || delegate.isActive !== 'yes') {
      return NextResponse.json(
        {
          success: false,
          message: 'The selected delegate is not active.',
        },
        { status: 400 },
      );
    }

    if (!isAllowedDelegate(account.role, delegate.role)) {
      return NextResponse.json(
        {
          success: false,
          message: 'The selected user is not eligible to receive your approval delegation.',
        },
        { status: 403 },
      );
    }

    const overlapping = await db
      .select({ id: approvalDelegations.id })
      .from(approvalDelegations)
      .where(
        and(
          eq(approvalDelegations.delegatorUserId, account.id),
          eq(approvalDelegations.status, 'active'),
          lte(approvalDelegations.startDate, endDate),
          gte(approvalDelegations.endDate, startDate),
        ),
      )
      .limit(1);

    if (overlapping.length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: 'You already have an active delegation that overlaps these dates.',
        },
        { status: 409 },
      );
    }

    await db.insert(approvalDelegations).values({
      delegatorUserId: account.id,
      delegateUserId,
      delegatorRole: account.role,
      startDate,
      endDate,
      reason,
      status: 'active',
      createdBy: account.id,
    });

    return NextResponse.json({
      success: true,
      message: 'Approval delegation created successfully.',
    });
  } catch (error) {
    console.error('POST approval delegations error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to create approval delegation.',
      },
      { status: 500 },
    );
  }
}

// PATCH: Cancel a delegation created by the logged-in user.
export async function PATCH(request: NextRequest) {
  try {
    const account = await getCurrentAccount();

    if (!account) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized.' },
        { status: 401 },
      );
    }

    const body = await request.json();
    const delegationId = Number(body.delegationId);

    if (!Number.isInteger(delegationId) || delegationId <= 0) {
      return NextResponse.json(
        { success: false, message: 'Invalid delegation ID.' },
        { status: 400 },
      );
    }

    const [delegation] = await db
      .select({
        id: approvalDelegations.id,
        delegatorUserId: approvalDelegations.delegatorUserId,
        status: approvalDelegations.status,
      })
      .from(approvalDelegations)
      .where(eq(approvalDelegations.id, delegationId))
      .limit(1);

    if (!delegation) {
      return NextResponse.json(
        { success: false, message: 'Delegation not found.' },
        { status: 404 },
      );
    }

    if (delegation.delegatorUserId !== account.id) {
      return NextResponse.json(
        {
          success: false,
          message: 'You can only cancel delegations that you created.',
        },
        { status: 403 },
      );
    }

    if (delegation.status !== 'active') {
      return NextResponse.json(
        {
          success: false,
          message: 'This delegation is already cancelled.',
        },
        { status: 400 },
      );
    }

    await db
      .update(approvalDelegations)
      .set({
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy: account.id,
      })
      .where(eq(approvalDelegations.id, delegationId));

    return NextResponse.json({
      success: true,
      message: 'Delegation cancelled successfully.',
    });
  } catch (error) {
    console.error('PATCH approval delegations error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to cancel approval delegation.',
      },
      { status: 500 },
    );
  }
}


