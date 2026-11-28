
import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, inArray, like } from 'drizzle-orm';

import { db } from '@/db';
import {
  appUsers,
  employees,
  welfareJobCards,
  jobCardEquipment,
  jobCardApprovalHistory,
} from '@/db/schema';

import { getSession } from '@/lib/auth';

// ============================================================
// TYPES AND CONSTANTS
// ============================================================

const BLOCKED_JOB_CARD_ROLES = new Set([
  'supervisor',
  'senior_supervisor',
  'head_of_department',
  'hod',
]);

type ApprovalStage =
  | 'supervisor'
  | 'senior_supervisor'
  | 'hod';

type ResubmissionStatus =
  | 'submitted'
  | 'supervisor_approved'
  | 'senior_supervisor_approved';

// ============================================================
// WORKER AUTHORIZATION
// ============================================================

function isJobCardRoleAllowed(role: string | null | undefined) {
  const normalizedRole = String(role || '')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_');

  return (
    normalizedRole.length > 0 &&
    !BLOCKED_JOB_CARD_ROLES.has(normalizedRole) &&
    !normalizedRole.includes('supervisor') &&
    normalizedRole !== 'head_of_department' &&
    normalizedRole !== 'hod'
  );
}

async function getWorkerEmployee(userId: number) {
  const [account] = await db
    .select({
      employeeId: appUsers.employeeId,
      isActive: appUsers.isActive,
      role: appUsers.role,
    })
    .from(appUsers)
    .where(eq(appUsers.id, userId))
    .limit(1);

  if (!account || account.isActive !== 'yes') {
    return {
      error: 'Your account is inactive or could not be found.',
      status: 403,
    } as const;
  }

  if (!isJobCardRoleAllowed(account.role)) {
    return {
      error: 'You are not authorised to access the worker Job Cards module.',
      status: 403,
    } as const;
  }

  if (!account.employeeId) {
    return {
      error:
        'Your account is not linked to an employee record. Please contact the administrator.',
      status: 403,
    } as const;
  }

  const [employee] = await db
    .select()
    .from(employees)
    .where(eq(employees.id, account.employeeId))
    .limit(1);

  if (
    !employee ||
    employee.status !== 'active' ||
    employee.department?.trim().toLowerCase() !== 'welfare'
  ) {
    return {
      error: 'Your employee record is not an active Welfare employee.',
      status: 403,
    } as const;
  }

  return { employee } as const;
}

// ============================================================
// VALIDATION HELPERS
// ============================================================

function validateJobDate(value: unknown): Date | null {
  const dateString = String(value || '').trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return null;
  }

  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function getJobCardFields(body: Record<string, unknown>) {
  return {
    jobDate: validateJobDate(body.jobDate),
    jobDescription: String(body.jobDescription || '').trim(),
    eveningWork: String(body.afterLunchWork || '').trim(),
    toolsUsed: String(body.toolsUsed || '').trim(),
    defectsEncountered: String(body.defectsEncountered || '').trim(),
    section: String(body.section || '').trim(),
    specificArea: String(body.specificArea || '').trim(),
    language: body.language === 'sw' ? 'sw' as const : 'en' as const,
  };
}

// ============================================================
// APPROVAL HISTORY HELPER
// ============================================================

async function recordWorkerHistory(
  transaction: Parameters<
    Parameters<typeof db.transaction>[0]
  >[0],
  values: {
    jobCardId: number;
    action: 'submitted' | 'resubmitted';
    previousStatus: string;
    newStatus: string;
    actorUserId: number;
    comments: string | null;
  },
) {
  await transaction
    .insert(jobCardApprovalHistory)
    .values({
      jobCardId: values.jobCardId,
      action: values.action,
      approvalStage: 'worker',
      actorUserId: values.actorUserId,
      comments: values.comments,
      previousStatus: values.previousStatus,
      newStatus: values.newStatus,
    });
}

// ============================================================
// GET /api/job-cards
// WORKERS CAN ONLY VIEW THEIR OWN JOB CARDS
// ============================================================

export async function GET() {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: 'You are not authorised to access Job Cards.',
        },
        { status: 401 },
      );
    }

    const result = await getWorkerEmployee(Number(session.userId));

    if ('error' in result) {
      return NextResponse.json(
        { success: false, message: result.error },
        { status: result.status },
      );
    }

    const jobCards = await db
      .select()
      .from(welfareJobCards)
      .where(eq(welfareJobCards.employeeId, result.employee.id))
      .orderBy(desc(welfareJobCards.createdAt))
      .limit(100);

    // Retrieve equipment belonging to every returned Job Card.
    const jobCardIds = jobCards.map((card) => card.id);

    const allEquipment =
      jobCardIds.length > 0
        ? await db
            .select()
            .from(jobCardEquipment)
            .where(inArray(jobCardEquipment.jobCardId, jobCardIds))
        : [];

    // Attach each equipment record to its correct Job Card.
    const cardsWithEquipment = jobCards.map((card) => ({
      ...card,
      equipment: allEquipment.filter(
        (item) => item.jobCardId === card.id,
      ),
    }));

    return NextResponse.json({
      success: true,
      jobCards: cardsWithEquipment,
    });
  } catch (error) {
    console.error('[GET /api/job-cards] error:', error);

    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve your Job Cards.',
      },
      { status: 500 },
    );
  }
}

// ============================================================
// POST /api/job-cards
// CREATE AND SUBMIT A NEW WORKER JOB CARD
// ============================================================

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: 'You are not authorised to submit Job Cards.',
        },
        { status: 401 },
      );
    }

    const result = await getWorkerEmployee(Number(session.userId));

    if ('error' in result) {
      return NextResponse.json(
        { success: false, message: result.error },
        { status: result.status },
      );
    }

    const employee = result.employee;
    const body = await request.json();

    const fields = getJobCardFields(body);

    if (!fields.jobDate || !fields.jobDescription) {
      return NextResponse.json(
        {
          success: false,
          message:
            'A valid work date and morning work details are required.',
        },
        { status: 400 },
      );
    }

    // Generate the next Job Card number for the selected year.
    const jobYear = String(fields.jobDate.getFullYear());

    const existingCards = await db
      .select({
        jobCardNumber: welfareJobCards.jobCardNumber,
      })
      .from(welfareJobCards)
      .where(like(welfareJobCards.jobCardNumber, `WJC-%/${jobYear}`));

    let highestNumber = 0;

    for (const card of existingCards) {
      const match = card.jobCardNumber.match(
        new RegExp(`^WJC-(\\d+)/${jobYear}$`),
      );

      if (match) {
        highestNumber = Math.max(highestNumber, Number(match[1]));
      }
    }

    const nextNumber = String(highestNumber + 1).padStart(3, '0');
    const jobCardNumber = `WJC-${nextNumber}/${jobYear}`;

    const now = new Date();

    const insertValues = {
      jobCardNumber,

      employeeId: employee.id,
      employeeName: employee.fullName,
      employeeNumber: employee.employeeNumber,
      designation: employee.designation ?? null,

      jobDate: fields.jobDate,
      jobDescription: fields.jobDescription,
      section: fields.section || null,
      specificArea: fields.specificArea || null,

      startTime: null,
      endTime: null,
      lunchInformation: null,

      afterLunchWork: fields.eveningWork || null,
      afterLunchStartTime: null,
      afterLunchEndTime: null,

      defectsEncountered: fields.defectsEncountered || null,

      language: fields.language,

      status: 'submitted' as const,
      submittedAt: now,

      createdBy: Number(session.userId),
    };

    const created = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(welfareJobCards)
        .values(insertValues)
        .$returningId();

      const newRecord = Array.isArray(inserted)
        ? inserted[0]
        : inserted;

      if (!newRecord?.id) {
        throw new Error('Unable to obtain the new Job Card ID.');
      }

      if (fields.toolsUsed) {
        await tx.insert(jobCardEquipment).values({
          jobCardId: newRecord.id,
          equipmentName: 'Tools and equipment used',
          quantity: 1,
          remarks: fields.toolsUsed,
        });
      }

      await recordWorkerHistory(tx, {
        jobCardId: newRecord.id,
        action: 'submitted',
        previousStatus: 'draft',
        newStatus: 'submitted',
        actorUserId: Number(session.userId),
        comments: 'Job Card submitted by the worker.',
      });

      return newRecord;
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Daily work report submitted successfully.',
        jobCardId: created.id,
        jobCardNumber,
        status: 'submitted',
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('[POST /api/job-cards] error:', error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Failed to submit the daily work report.',
      },
      { status: 500 },
    );
  }
}

// ============================================================
// PATCH /api/job-cards
// EDIT AND RESUBMIT A RETURNED JOB CARD
// ============================================================

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        {
          success: false,
          message: 'You are not authorised to update Job Cards.',
        },
        { status: 401 },
      );
    }

    const result = await getWorkerEmployee(Number(session.userId));

    if ('error' in result) {
      return NextResponse.json(
        { success: false, message: result.error },
        { status: result.status },
      );
    }

    const employee = result.employee;
    const body = await request.json();

    const jobCardId = Number(body.jobCardId);

    if (!Number.isInteger(jobCardId) || jobCardId <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: 'A valid Job Card ID is required.',
        },
        { status: 400 },
      );
    }

    const fields = getJobCardFields(body);

    if (!fields.jobDate || !fields.jobDescription) {
      return NextResponse.json(
        {
          success: false,
          message:
            'A valid work date and morning work details are required.',
        },
        { status: 400 },
      );
    }

    // The card must belong to the logged-in worker.
    const [jobCard] = await db
      .select({
        id: welfareJobCards.id,
        jobCardNumber: welfareJobCards.jobCardNumber,
        employeeId: welfareJobCards.employeeId,
        status: welfareJobCards.status,
        correctionReturnStage: welfareJobCards.correctionReturnStage,
        returnReason: welfareJobCards.returnReason,
        resubmissionCount: welfareJobCards.resubmissionCount,
      })
      .from(welfareJobCards)
      .where(
        and(
          eq(welfareJobCards.id, jobCardId),
          eq(welfareJobCards.employeeId, employee.id),
        ),
      )
      .limit(1);

    if (!jobCard) {
      return NextResponse.json(
        {
          success: false,
          message: 'Job Card not found or you do not own this Job Card.',
        },
        { status: 404 },
      );
    }

    if (jobCard.status !== 'returned_for_correction') {
      return NextResponse.json(
        {
          success: false,
          message:
            'Only Job Cards returned for correction can be edited and resubmitted.',
        },
        { status: 409 },
      );
    }

    const returnStage = jobCard.correctionReturnStage as
      | ApprovalStage
      | null;

    const resumeStatuses: Record<ApprovalStage, ResubmissionStatus> = {
      supervisor: 'submitted',
      senior_supervisor: 'supervisor_approved',
      hod: 'senior_supervisor_approved',
    };

    if (!returnStage || !resumeStatuses[returnStage]) {
      return NextResponse.json(
        {
          success: false,
          message:
            'The original approval stage is missing. Please contact the administrator.',
        },
        { status: 409 },
      );
    }

    const nextStatus = resumeStatuses[returnStage];
    const now = new Date();

    const saved = await db.transaction(async (tx) => {
      // Conditional update prevents two simultaneous resubmissions.
      const updateResult = await tx
        .update(welfareJobCards)
        .set({
          jobDate: fields.jobDate!,
          jobDescription: fields.jobDescription,
          afterLunchWork: fields.eveningWork || null,
          defectsEncountered: fields.defectsEncountered || null,
          section: fields.section || null,
          specificArea: fields.specificArea || null,
          language: fields.language,

          status: nextStatus,
          submittedAt: now,
          resubmittedAt: now,
          resubmissionCount: (jobCard.resubmissionCount || 0) + 1,

          // Clear the current return information.
          correctionReturnStage: null,
          returnReason: null,
          returnedBy: null,
          returnedAt: null,
        })
        .where(
          and(
            eq(welfareJobCards.id, jobCard.id),
            eq(welfareJobCards.employeeId, employee.id),
            eq(welfareJobCards.status, 'returned_for_correction'),
          ),
        );

      if (updateResult[0].affectedRows === 0) {
        return false;
      }

      // Replace the equipment list with the worker's corrected list.
      await tx
        .delete(jobCardEquipment)
        .where(eq(jobCardEquipment.jobCardId, jobCard.id));

      if (fields.toolsUsed) {
        await tx.insert(jobCardEquipment).values({
          jobCardId: jobCard.id,
          equipmentName: 'Tools and equipment used',
          quantity: 1,
          remarks: fields.toolsUsed,
        });
      }

      // Record the resubmission without deleting previous history.
      await recordWorkerHistory(tx, {
        jobCardId: jobCard.id,
        action: 'resubmitted',
        previousStatus: 'returned_for_correction',
        newStatus: nextStatus,
        actorUserId: Number(session.userId),
        comments:
          `Worker corrected and resubmitted the Job Card. ` +
          `Approval resumes at the ${returnStage.replace(/_/g, ' ')} stage.`,
      });

      return true;
    });

    if (!saved) {
      return NextResponse.json(
        {
          success: false,
          message:
            'This Job Card has already been updated. Refresh your page and try again.',
        },
        { status: 409 },
      );
    }

    return NextResponse.json({
      success: true,
      message:
        returnStage === 'supervisor'
          ? 'Job Card corrected and resubmitted to the Supervisor.'
          : returnStage === 'senior_supervisor'
            ? 'Job Card corrected and returned to the Senior Supervisor for review.'
            : 'Job Card corrected and returned to the Head of Department for final review.',
      jobCardId: jobCard.id,
      jobCardNumber: jobCard.jobCardNumber,
      status: nextStatus,
      resumedAtStage: returnStage,
    });
  } catch (error) {
    console.error('[PATCH /api/job-cards] error:', error);

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Failed to update and resubmit the Job Card.',
      },
      { status: 500 },
    );
  }
}
