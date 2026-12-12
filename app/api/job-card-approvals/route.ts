
import { NextRequest, NextResponse } from 'next/server';
import {
  and,
  desc,
  eq,
  inArray,
  lte,
  gte,
  isNull,
  or,
  asc,
} from 'drizzle-orm';

import { db } from '@/db';

import {
  appUsers,
  employees,
  welfareJobCards,
  jobCardEquipment,
  approvalDelegations,
  jobCardLocationSupervisors,
  jobCardApprovalHistory,
} from '@/db/schema';

import { getSession } from '@/lib/auth';

import {
  hasPermission,
  PERMISSIONS,
} from '@/lib/permissions';

// ============================================================
// TYPES AND CONSTANTS
// ============================================================

const WORK_STATUSES = [
  'completed',
  'in_progress',
  'on_hold',
  'not_completed',
] as const;

type SupervisorWorkStatus = (typeof WORK_STATUSES)[number];

type ApprovalStage =
  | 'supervisor'
  | 'senior_supervisor'
  | 'hod';

type ReviewAction =
  | 'approve'
  | 'return'
  | 'reject';

// ============================================================
// HELPERS
// ============================================================

async function getActiveReviewer(userId: number) {
  const [account] = await db
    .select({
      id: appUsers.id,
      employeeId: appUsers.employeeId,
      username: appUsers.username,
      role: appUsers.role,
      isActive: appUsers.isActive,
    })
    .from(appUsers)
    .where(eq(appUsers.id, userId))
    .limit(1);

  if (!account || account.isActive !== 'yes') {
    return null;
  }

  return account;
}

async function getApproverNames(userIds: number[]) {
  const uniqueIds = [
    ...new Set(userIds.filter((id) => id > 0)),
  ];

  if (uniqueIds.length === 0) {
    return new Map<number, string>();
  }

  const accounts = await db
    .select({
      id: appUsers.id,
      username: appUsers.username,
      fullName: employees.fullName,
    })
    .from(appUsers)
    .leftJoin(
      employees,
      eq(appUsers.employeeId, employees.id),
    )
    .where(inArray(appUsers.id, uniqueIds));

  return new Map(
    accounts.map((account) => [
      account.id,
      account.fullName?.trim() || account.username,
    ]),
  );
}

function getKenyaDate(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

async function getActiveDelegations(delegateUserId: number) {
  const today = getKenyaDate();

  return db
    .select({
      id: approvalDelegations.id,
      delegatorUserId: approvalDelegations.delegatorUserId,
      delegatorRole: approvalDelegations.delegatorRole,
      startDate: approvalDelegations.startDate,
      endDate: approvalDelegations.endDate,
    })
    .from(approvalDelegations)
    .where(
      and(
        eq(approvalDelegations.delegateUserId, delegateUserId),
        eq(approvalDelegations.status, 'active'),
        lte(approvalDelegations.startDate, today),
        gte(approvalDelegations.endDate, today),
      ),
    );
}

function getDelegatedPermissions(
  delegations: Awaited<ReturnType<typeof getActiveDelegations>>,
) {
  return {
    canVerify: delegations.some((delegation) =>
      hasPermission(
        delegation.delegatorRole,
        PERMISSIONS.VERIFY_JOB_CARDS,
      ),
    ),

    canApprove: delegations.some((delegation) =>
      hasPermission(
        delegation.delegatorRole,
        PERMISSIONS.APPROVE_JOB_CARDS,
      ),
    ),

    canSeniorApprove: delegations.some(
      (delegation) =>
        delegation.delegatorRole === 'senior_supervisor',
    ),

    canSupervisorReview: delegations.some(
      (delegation) =>
        delegation.delegatorRole === 'supervisor',
    ),
  };
}

async function getDelegatorName(delegatorUserId: number) {
  const [delegator] = await db
    .select({
      username: appUsers.username,
      fullName: employees.fullName,
    })
    .from(appUsers)
    .leftJoin(
      employees,
      eq(appUsers.employeeId, employees.id),
    )
    .where(eq(appUsers.id, delegatorUserId))
    .limit(1);

  return (
    delegator?.fullName?.trim() ||
    delegator?.username ||
    `Account ${delegatorUserId}`
  );
}

function delegationAuditComment(
  existingComments: string,
  delegatorName: string,
  delegationId: number,
) {
  const audit =
    `[Delegated authority: performed by the logged-in delegate on behalf of ${delegatorName}; delegation reference #${delegationId}.]`;

  return existingComments
    ? `${existingComments}\n\n${audit}`
    : audit;
}

// ============================================================
// LOCATION SUPERVISOR AUTHORIZATION
// ============================================================

async function isAssignedLocationSupervisor(
  employeeId: number | null,
  section: string | null,
  specificArea: string | null,
) {
  if (!employeeId || !section) {
    return false;
  }

  const assignments = await db
    .select({
      id: jobCardLocationSupervisors.id,
      section: jobCardLocationSupervisors.section,
      specificArea: jobCardLocationSupervisors.specificArea,
    })
    .from(jobCardLocationSupervisors)
    .where(
      and(
        eq(
          jobCardLocationSupervisors.supervisorEmployeeId,
          employeeId,
        ),
        eq(jobCardLocationSupervisors.isActive, 'yes'),
        eq(jobCardLocationSupervisors.section, section),
        or(
          isNull(jobCardLocationSupervisors.specificArea),
          eq(
            jobCardLocationSupervisors.specificArea,
            specificArea || '',
          ),
        ),
      ),
    );

  return assignments.length > 0;
}

// ============================================================
// REVIEW AUTHORITY
// ============================================================

function getReviewAuthority(
  account: {
    role: string;
    employeeId: number | null;
  },
  delegations: Awaited<ReturnType<typeof getActiveDelegations>>,
) {
  const directCanVerify = hasPermission(
    account.role,
    PERMISSIONS.VERIFY_JOB_CARDS,
  );

  const directCanApprove = hasPermission(
    account.role,
    PERMISSIONS.APPROVE_JOB_CARDS,
  );

  const delegated = getDelegatedPermissions(delegations);

  const isSystemAdmin = account.role === 'system_admin';

  const canSupervisorReview =
    isSystemAdmin ||
    (
      account.role === 'supervisor' &&
      directCanVerify
    ) ||
    delegated.canSupervisorReview;

  const canSeniorApprove =
    isSystemAdmin ||
    account.role === 'senior_supervisor' ||
    delegated.canSeniorApprove;

  const canHodApprove =
    isSystemAdmin ||
    directCanApprove ||
    delegated.canApprove;

  return {
    isSystemAdmin,
    directCanVerify,
    directCanApprove,
    canSupervisorReview,
    canSeniorApprove,
    canHodApprove,
    delegated,
  };
}

// ============================================================
// APPROVAL HISTORY HELPER
// ============================================================

async function recordApprovalHistory(
  transaction: Parameters<
    Parameters<typeof db.transaction>[0]
  >[0],
  values: {
    jobCardId: number;
    action:
      | 'submitted'
      | 'returned_for_correction'
      | 'resubmitted'
      | 'supervisor_approved'
      | 'senior_supervisor_approved'
      | 'hod_approved'
      | 'rejected';
    approvalStage: 'worker' | ApprovalStage;
    actorUserId: number;
    comments: string | null;
    previousStatus: string;
    newStatus: string;
  },
) {
  await transaction
    .insert(jobCardApprovalHistory)
    .values(values);
}

// ============================================================
// GET /api/job-card-approvals
// LOAD APPROVAL INBOX WITH COMPLETE APPROVAL HISTORY
// ============================================================

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: 'Please log in to continue.',
        },
        { status: 401 },
      );
    }

    const account = await getActiveReviewer(
      Number(session.userId),
    );

    if (!account) {
      return NextResponse.json(
        {
          success: false,
          message: 'Your account is inactive or unavailable.',
        },
        { status: 403 },
      );
    }

    const activeDelegations = await getActiveDelegations(
      account.id,
    );

    const authority = getReviewAuthority(
      account,
      activeDelegations,
    );

    if (
      !authority.canSupervisorReview &&
      !authority.canSeniorApprove &&
      !authority.canHodApprove
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'You are not authorised to review Job Cards.',
        },
        { status: 403 },
      );
    }

    // Load all cards currently waiting for approval.
    const cards = await db
      .select({
        id: welfareJobCards.id,
        jobCardNumber: welfareJobCards.jobCardNumber,
        employeeId: welfareJobCards.employeeId,
        employeeName: welfareJobCards.employeeName,
        employeeNumber: welfareJobCards.employeeNumber,
        designation: welfareJobCards.designation,
        jobDate: welfareJobCards.jobDate,
        jobDescription: welfareJobCards.jobDescription,
        afterLunchWork: welfareJobCards.afterLunchWork,
        section: welfareJobCards.section,
        specificArea: welfareJobCards.specificArea,
        defectsEncountered: welfareJobCards.defectsEncountered,
        status: welfareJobCards.status,
        submittedAt: welfareJobCards.submittedAt,

        supervisorApprovedBy: welfareJobCards.supervisorApprovedBy,
        supervisorApprovedAt: welfareJobCards.supervisorApprovedAt,
        supervisorComments: welfareJobCards.supervisorComments,

        supervisorWorkStatus: welfareJobCards.supervisorWorkStatus,

        supervisorWorkAssessmentComments:
          welfareJobCards.supervisorWorkAssessmentComments,

        supervisorAssessedBy: welfareJobCards.supervisorAssessedBy,
        supervisorAssessedAt: welfareJobCards.supervisorAssessedAt,

        seniorSupervisorApprovedBy:
          welfareJobCards.seniorSupervisorApprovedBy,

        seniorSupervisorApprovedAt:
          welfareJobCards.seniorSupervisorApprovedAt,

        seniorSupervisorComments:
          welfareJobCards.seniorSupervisorComments,

        hodApprovedBy: welfareJobCards.hodApprovedBy,
        hodApprovedAt: welfareJobCards.hodApprovedAt,
        hodComments: welfareJobCards.hodComments,

        correctionReturnStage:
          welfareJobCards.correctionReturnStage,

        returnReason: welfareJobCards.returnReason,
        returnedBy: welfareJobCards.returnedBy,
        returnedAt: welfareJobCards.returnedAt,

        resubmittedAt: welfareJobCards.resubmittedAt,
        resubmissionCount: welfareJobCards.resubmissionCount,

        createdAt: welfareJobCards.createdAt,
        department: employees.department,
      })
      .from(welfareJobCards)
      .innerJoin(
        employees,
        eq(welfareJobCards.employeeId, employees.id),
      )
      .where(
        and(
          inArray(welfareJobCards.status, [
            'submitted',
            'supervisor_approved',
            'senior_supervisor_approved',
          ]),
          eq(employees.department, 'Welfare'),
          eq(employees.status, 'active'),
        ),
      )
      .orderBy(desc(welfareJobCards.submittedAt));

    // Apply stage-specific authorization.
    const visibleCards = [];

    for (const card of cards) {
      if (authority.isSystemAdmin) {
        visibleCards.push(card);
        continue;
      }

      if (card.status === 'submitted') {
        if (!authority.canSupervisorReview) {
          continue;
        }

        const locationAssigned = await isAssignedLocationSupervisor(
          account.employeeId,
          card.section,
          card.specificArea,
        );

        if (locationAssigned) {
          visibleCards.push(card);
        }

        continue;
      }

      if (
        card.status === 'supervisor_approved' &&
        authority.canSeniorApprove
      ) {
        visibleCards.push(card);
        continue;
      }

      if (
        card.status === 'senior_supervisor_approved' &&
        authority.canHodApprove
      ) {
        visibleCards.push(card);
      }
    }

    const cardIds = visibleCards.map((card) => card.id);

    // Load equipment for all visible Job Cards.
    const equipmentRecords =
      cardIds.length > 0
        ? await db
            .select({
              id: jobCardEquipment.id,
              jobCardId: jobCardEquipment.jobCardId,
              equipmentName: jobCardEquipment.equipmentName,
              quantity: jobCardEquipment.quantity,
              remarks: jobCardEquipment.remarks,
              conditionOnIssue: jobCardEquipment.conditionOnIssue,
              conditionOnReturn: jobCardEquipment.conditionOnReturn,
            })
            .from(jobCardEquipment)
            .where(
              inArray(jobCardEquipment.jobCardId, cardIds),
            )
        : [];

    // ----------------------------------------------------------
    // LOAD COMPLETE APPROVAL HISTORY
    // ----------------------------------------------------------

    const historyRecords =
      cardIds.length > 0
        ? await db
            .select({
              id: jobCardApprovalHistory.id,
              jobCardId: jobCardApprovalHistory.jobCardId,
              action: jobCardApprovalHistory.action,
              approvalStage: jobCardApprovalHistory.approvalStage,
              actorUserId: jobCardApprovalHistory.actorUserId,
              comments: jobCardApprovalHistory.comments,
              previousStatus: jobCardApprovalHistory.previousStatus,
              newStatus: jobCardApprovalHistory.newStatus,
              createdAt: jobCardApprovalHistory.createdAt,
            })
            .from(jobCardApprovalHistory)
            .where(
              inArray(jobCardApprovalHistory.jobCardId, cardIds),
            )
            .orderBy(
              asc(jobCardApprovalHistory.createdAt),
              asc(jobCardApprovalHistory.id),
            )
        : [];

    // Include historical actors when resolving names.
    const historyActorIds = historyRecords.map(
      (record) => record.actorUserId,
    );

    const approverIds = [
      ...visibleCards.flatMap((card) => [
        card.supervisorApprovedBy,
        card.supervisorAssessedBy,
        card.seniorSupervisorApprovedBy,
        card.hodApprovedBy,
        card.returnedBy,
      ]),
      ...historyActorIds,
    ].filter(
      (id): id is number =>
        typeof id === 'number' && id > 0,
    );

    const approverNames = await getApproverNames(approverIds);

    // Attach equipment, approval names and history to each card.
    const jobCards = visibleCards.map((card) => {
      const cardHistory = historyRecords
        .filter((record) => record.jobCardId === card.id)
        .map((record) => ({
          ...record,
          actorName: record.actorUserId !== null
            ? approverNames.get(record.actorUserId) ||
              `Account ${record.actorUserId}`
            : 'Unknown account',
        }));

      return {
        ...card,

        supervisorApprovedByName: card.supervisorApprovedBy
          ? approverNames.get(card.supervisorApprovedBy) || null
          : null,

        supervisorAssessedByName: card.supervisorAssessedBy
          ? approverNames.get(card.supervisorAssessedBy) || null
          : null,

        seniorSupervisorApprovedByName:
          card.seniorSupervisorApprovedBy
            ? approverNames.get(
                card.seniorSupervisorApprovedBy,
              ) || null
            : null,

        hodApprovedByName: card.hodApprovedBy
          ? approverNames.get(card.hodApprovedBy) || null
          : null,

        returnedByName: card.returnedBy
          ? approverNames.get(card.returnedBy) || null
          : null,

        equipment: equipmentRecords.filter(
          (item) => item.jobCardId === card.id,
        ),

        history: cardHistory,
      };
    });

    return NextResponse.json({
      success: true,
      jobCards,
      total: jobCards.length,

      approvalAuthority: {
        directCanVerify: authority.directCanVerify,
        directCanApprove: authority.directCanApprove,

        canSupervisorReview: authority.canSupervisorReview,
        canSeniorApprove: authority.canSeniorApprove,
        canHodApprove: authority.canHodApprove,

        delegatedCanVerify: authority.delegated.canVerify,
        delegatedCanApprove: authority.delegated.canApprove,

        activeDelegations: activeDelegations.map(
          (delegation) => ({
            id: delegation.id,
            delegatorUserId: delegation.delegatorUserId,
            delegatorRole: delegation.delegatorRole,
            startDate: delegation.startDate,
            endDate: delegation.endDate,
          }),
        ),
      },
    });
  } catch (error) {
    console.error(
      '[GET /api/job-card-approvals] error:',
      error,
    );

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve Job Card approvals.',
      },
      { status: 500 },
    );
  }
}

// ============================================================
// PATCH /api/job-card-approvals
//
// ACTIONS:
// approve
// return
// reject
//
// WORKFLOW:
// submitted
//   -> supervisor_approved
//   -> senior_supervisor_approved
//   -> hod_approved
//
// A return sends the card back to the worker while recording
// the stage that must resume after resubmission.
// ============================================================

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: 'Please log in to continue.',
        },
        { status: 401 },
      );
    }

    const account = await getActiveReviewer(
      Number(session.userId),
    );

    if (!account) {
      return NextResponse.json(
        {
          success: false,
          message: 'Your account is inactive or unavailable.',
        },
        { status: 403 },
      );
    }

    const body = await request.json();

    const jobCardId = Number(body.jobCardId);

    const action = String(
      body.action || '',
    ).trim() as ReviewAction;

    const comments = String(
      body.comments || '',
    ).trim();

    const workStatus = String(
      body.workStatus || '',
    ).trim();

    const workAssessmentComments = String(
      body.workAssessmentComments || '',
    ).trim();

    if (
      !Number.isInteger(jobCardId) ||
      jobCardId <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'A valid Job Card ID is required.',
        },
        { status: 400 },
      );
    }

    if (
      !['approve', 'return', 'reject'].includes(action)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'Invalid review action.',
        },
        { status: 400 },
      );
    }

    if (
      (action === 'return' || action === 'reject') &&
      !comments
    ) {
      return NextResponse.json(
        {
          success: false,
          message: action === 'return'
            ? 'Please explain what the worker must correct.'
            : 'Please provide a reason for rejection.',
        },
        { status: 400 },
      );
    }

    const [jobCard] = await db
      .select({
        id: welfareJobCards.id,
        status: welfareJobCards.status,
        section: welfareJobCards.section,
        specificArea: welfareJobCards.specificArea,
      })
      .from(welfareJobCards)
      .innerJoin(
        employees,
        eq(welfareJobCards.employeeId, employees.id),
      )
      .where(
        and(
          eq(welfareJobCards.id, jobCardId),
          eq(employees.department, 'Welfare'),
          eq(employees.status, 'active'),
        ),
      )
      .limit(1);

    if (!jobCard) {
      return NextResponse.json(
        {
          success: false,
          message: 'Job Card not found.',
        },
        { status: 404 },
      );
    }

    const activeDelegations = await getActiveDelegations(
      account.id,
    );

    const authority = getReviewAuthority(
      account,
      activeDelegations,
    );

    // ----------------------------------------------------------
    // DETERMINE CURRENT APPROVAL STAGE
    // ----------------------------------------------------------

    let approvalStage: ApprovalStage;

    let nextStatus:
      | 'supervisor_approved'
      | 'senior_supervisor_approved'
      | 'hod_approved'
      | 'returned_for_correction'
      | 'rejected';

    let historyAction:
      | 'supervisor_approved'
      | 'senior_supervisor_approved'
      | 'hod_approved'
      | 'returned_for_correction'
      | 'rejected';

    let matchingDelegation:
      | (typeof activeDelegations)[number]
      | undefined;

    if (jobCard.status === 'submitted') {
      approvalStage = 'supervisor';

      if (!authority.canSupervisorReview) {
        return NextResponse.json(
          {
            success: false,
            message: 'You are not authorised to review this Job Card as its Supervisor.',
          },
          { status: 403 },
        );
      }

      if (!authority.isSystemAdmin) {
        const locationAssigned = await isAssignedLocationSupervisor(
          account.employeeId,
          jobCard.section,
          jobCard.specificArea,
        );

        if (!locationAssigned) {
          return NextResponse.json(
            {
              success: false,
              message: 'You are not assigned as a Supervisor for this Job Card location.',
            },
            { status: 403 },
          );
        }
      }

      matchingDelegation = activeDelegations.find(
        (delegation) =>
          delegation.delegatorRole === 'supervisor',
      );

      nextStatus = 'supervisor_approved';
      historyAction = 'supervisor_approved';
    } else if (
      jobCard.status === 'supervisor_approved'
    ) {
      approvalStage = 'senior_supervisor';

      if (!authority.canSeniorApprove) {
        return NextResponse.json(
          {
            success: false,
            message: 'Only an authorised Senior Supervisor may review this Job Card at this stage.',
          },
          { status: 403 },
        );
      }

      matchingDelegation = activeDelegations.find(
        (delegation) =>
          delegation.delegatorRole === 'senior_supervisor',
      );

      nextStatus = 'senior_supervisor_approved';
      historyAction = 'senior_supervisor_approved';
    } else if (
      jobCard.status === 'senior_supervisor_approved'
    ) {
      approvalStage = 'hod';

      if (!authority.canHodApprove) {
        return NextResponse.json(
          {
            success: false,
            message: 'You are not authorised to give final HOD approval.',
          },
          { status: 403 },
        );
      }

      matchingDelegation = activeDelegations.find(
        (delegation) =>
          hasPermission(
            delegation.delegatorRole,
            PERMISSIONS.APPROVE_JOB_CARDS,
          ),
      );

      nextStatus = 'hod_approved';
      historyAction = 'hod_approved';
    } else {
      return NextResponse.json(
        {
          success: false,
          message: 'This Job Card is not currently awaiting approval.',
        },
        { status: 409 },
      );
    }

    // ----------------------------------------------------------
    // VALIDATE SUPERVISOR WORK ASSESSMENT
    // ----------------------------------------------------------

    if (
      action === 'approve' &&
      approvalStage === 'supervisor' &&
      !WORK_STATUSES.includes(
        workStatus as SupervisorWorkStatus,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: 'Please select the work completion status before approving this Job Card.',
        },
        { status: 400 },
      );
    }

    // ----------------------------------------------------------
    // DELEGATION AUDIT
    // ----------------------------------------------------------

    let auditComments: string | null = comments || null;

    if (matchingDelegation) {
      const delegatorName = await getDelegatorName(
        matchingDelegation.delegatorUserId,
      );

      auditComments = delegationAuditComment(
        comments,
        delegatorName,
        matchingDelegation.id,
      );
    }

    const now = new Date();

    // ----------------------------------------------------------
    // PREPARE DATABASE UPDATE
    // ----------------------------------------------------------

    let updateValues: Record<string, unknown>;

    let finalStatus: string;

    if (action === 'return') {
      finalStatus = 'returned_for_correction';

      updateValues = {
        status: 'returned_for_correction',
        correctionReturnStage: approvalStage,
        returnReason: auditComments || comments,
        returnedBy: account.id,
        returnedAt: now,
      };

      historyAction = 'returned_for_correction';
    } else if (action === 'reject') {
      finalStatus = 'rejected';

      updateValues = {
        status: 'rejected',
        rejectedBy: account.id,
        rejectedAt: now,
        rejectionReason: auditComments || comments,
      };

      historyAction = 'rejected';
    } else {
      finalStatus = nextStatus;

      if (approvalStage === 'supervisor') {
        updateValues = {
          status: 'supervisor_approved',
          supervisorApprovedBy: account.id,
          supervisorApprovedAt: now,
          supervisorComments: auditComments,

          supervisorWorkStatus:
            workStatus as SupervisorWorkStatus,

          supervisorWorkAssessmentComments:
            workAssessmentComments || null,

          supervisorAssessedBy: account.id,
          supervisorAssessedAt: now,
        };
      } else if (
        approvalStage === 'senior_supervisor'
      ) {
        updateValues = {
          status: 'senior_supervisor_approved',
          seniorSupervisorApprovedBy: account.id,
          seniorSupervisorApprovedAt: now,
          seniorSupervisorComments: auditComments,
        };
      } else {
        updateValues = {
          status: 'hod_approved',
          hodApprovedBy: account.id,
          hodApprovedAt: now,
          hodComments: auditComments,
        };
      }
    }

    // ----------------------------------------------------------
    // SAVE UPDATE AND HISTORY TOGETHER
    // ----------------------------------------------------------

    const result = await db.transaction(async (transaction) => {
      const updateResult = await transaction
        .update(welfareJobCards)
        .set(updateValues)
        .where(
          and(
            eq(welfareJobCards.id, jobCardId),
            eq(welfareJobCards.status, jobCard.status),
          ),
        );

      if (updateResult[0].affectedRows === 0) {
        return false;
      }

      await recordApprovalHistory(transaction, {
        jobCardId,
        action: historyAction,
        approvalStage,
        actorUserId: account.id,
        comments:
          action === 'approve'
            ? auditComments
            : auditComments || comments,
        previousStatus: jobCard.status,
        newStatus: finalStatus,
      });

      return true;
    });

    if (!result) {
      return NextResponse.json(
        {
          success: false,
          message: 'This Job Card has already been reviewed. Please refresh your inbox.',
        },
        { status: 409 },
      );
    }

    // ----------------------------------------------------------
    // SUCCESS RESPONSE
    // ----------------------------------------------------------

    let message: string;

    if (action === 'return') {
      message =
        'Job Card returned to the worker for correction. The approval stage has been recorded.';
    } else if (action === 'reject') {
      message = 'Job Card rejected.';
    } else if (approvalStage === 'supervisor') {
      message =
        'Supervisor assessment completed. Job Card forwarded to the Senior Supervisor.';
    } else if (
      approvalStage === 'senior_supervisor'
    ) {
      message =
        'Senior Supervisor approval completed. Job Card forwarded to the Head of Department.';
    } else {
      message =
        'Job Card has received final Head of Department approval.';
    }

    return NextResponse.json({
      success: true,
      message,
      status: finalStatus,
      approvalStage,
      performedBy: account.username,
      delegated: Boolean(matchingDelegation),
      workStatus:
        action === 'approve' &&
        approvalStage === 'supervisor'
          ? workStatus
          : null,
    });
  } catch (error) {
    console.error(
      '[PATCH /api/job-card-approvals] error:',
      error,
    );

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to process Job Card review.',
      },
      { status: 500 },
    );
  }
}

