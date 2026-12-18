/**
 * Vercel Serverless API Endpoint: POST /api/submit
 * Validates inventory submissions, prevents duplicates, persists to Supabase,
 * and dispatches email notifications via Resend.
 */

import crypto from 'node:crypto';
import { validateSubmission } from '../lib/validation.js';
import {
  findSubmissionByClientRequestId,
  saveSubmission
} from '../lib/database.js';
import { sendSubmissionEmails } from '../lib/email.js';

function generateSubmissionId() {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CPPM-${datePart}-${randomPart}`;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({
      success: false,
      message: 'Method not allowed. Use POST.'
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({
        success: false,
        message: 'Malformed JSON in request body.'
      });
    }
  }

  const validation = validateSubmission(body);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      message: 'Please review the highlighted validation errors.',
      errors: validation.errors
    });
  }

  const cleanData = validation.data;

  try {
    // Prevent duplicate submissions if the same clientRequestId is retried
    if (cleanData.clientRequestId) {
      const existing = await findSubmissionByClientRequestId(cleanData.clientRequestId);
      if (existing) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          submissionId: existing.submission_id,
          submittedAt: existing.submitted_at,
          totalInventoryQuantity: existing.total_inventory_quantity,
          customerEmailSent: Boolean(cleanData.customer.email),
          message: 'Your inventory submission was already received.'
        });
      }
    }

    const submissionId = generateSubmissionId();
    const submittedAt = new Date().toISOString();

    const record = {
      submissionId,
      clientRequestId: cleanData.clientRequestId,
      submittedAt,
      customer: cleanData.customer,
      shifting: cleanData.shifting,
      pickup: cleanData.pickup,
      delivery: cleanData.delivery,
      inventory: cleanData.inventory,
      totalInventoryQuantity: cleanData.totalInventoryQuantity,
      status: 'submitted'
    };

    // 1. Persist to database in a single write
    await saveSubmission(record);

    // 2. Deliver notification to company (optional; never fail an already-saved submission)
    let emailNotificationSent = false;
    let customerEmailSent = false;
    try {
      const emailResult = await sendSubmissionEmails(record);
      emailNotificationSent = !emailResult.skipped;
      customerEmailSent = emailResult.customerEmailSent;
    } catch (emailErr) {
      console.error('Email notification error (submission was saved):', emailErr.message);
    }

    return res.status(201).json({
      success: true,
      duplicate: false,
      submissionId,
      submittedAt,
      totalInventoryQuantity: record.totalInventoryQuantity,
      emailNotificationSent,
      customerEmailSent,
      message: 'Inventory submitted successfully.'
    });
  } catch (error) {
    console.error('Submission processing error:', error);
    return res.status(500).json({
      success: false,
      message:
        'We could not complete your submission right now. Please try again or contact City Professionals Packers & Movers directly.'
    });
  }
}
