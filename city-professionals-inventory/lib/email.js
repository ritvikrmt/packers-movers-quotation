/**
 * Email notification service using Resend REST API.
 * Sends formatted inventory reports to City Professionals Packers & Movers
 * and optional confirmation emails to customers.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getEmailConfig() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const companyEmail = process.env.COMPANY_NOTIFICATION_EMAIL;

  if (!apiKey || !from || !companyEmail) {
    throw new Error(
      'Email configuration missing: RESEND_API_KEY, EMAIL_FROM, and COMPANY_NOTIFICATION_EMAIL must be set.'
    );
  }

  return { apiKey, from, companyEmail };
}

function renderKeyValueRows(rows) {
  const filtered = rows.filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== '');
  if (filtered.length === 0) {
    return '<tr><td colspan="2" style="padding:8px 12px;color:#64748b;font-style:italic;">Not specified</td></tr>';
  }
  return filtered
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:42%;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${escapeHtml(val)}</td>
        </tr>`
    )
    .join('');
}

function renderInventoryHtml(inventory, totalInventoryQuantity) {
  if (!inventory || inventory.length === 0) {
    return '<p style="color:#64748b;font-style:italic;margin:12px 0;">No inventory items were added in this submission.</p>';
  }

  const roomBlocks = inventory
    .map((room) => {
      const itemRows = room.items
        .map(
          (item) => `
          <tr>
            <td style="padding:7px 12px;border-bottom:1px solid #f1f5f9;color:#0f172a;">
              ${escapeHtml(item.name)}
              ${item.isCustom ? '<span style="font-size:11px;color:#1e40af;background:#eff6ff;padding:2px 6px;border-radius:4px;margin-left:6px;">Custom</span>' : ''}
            </td>
            <td style="padding:7px 12px;border-bottom:1px solid #f1f5f9;color:#0f172a;text-align:right;font-weight:600;">${item.quantity}</td>
          </tr>`
        )
        .join('');

      return `
        <div style="margin-bottom:16px;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;">
          <div style="background:#f8fafc;padding:10px 12px;border-bottom:1px solid #cbd5e1;font-weight:700;color:#0f294a;display:flex;justify-content:space-between;">
            <span>${escapeHtml(room.name)} (Total: ${room.totalQuantity})</span>
          </div>
          <table style="width:100%;border-collapse:collapse;font-size:14px;">
            <thead>
              <tr style="background:#f1f5f9;color:#475569;text-align:left;font-size:12px;text-transform:uppercase;">
                <th style="padding:7px 12px;">Item Name</th>
                <th style="padding:7px 12px;text-align:right;">Qty</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>
        </div>`;
    })
    .join('');

  return `
    ${roomBlocks}
    <div style="background:#0f294a;color:#ffffff;padding:12px 16px;border-radius:8px;font-weight:700;font-size:15px;">
      Overall Total Inventory Quantity: ${totalInventoryQuantity}
    </div>`;
}

function buildSubmissionEmailHtml(record, { isCustomerCopy = false } = {}) {
  const formattedTimestamp = new Date(record.submittedAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  const introText = isCustomerCopy
    ? `Dear ${escapeHtml(record.customer.name)}, thank you for submitting your shifting inventory with <strong>City Professionals Packers &amp; Movers</strong>. Below is a copy of your submitted details for your records.`
    : `A new household shifting inventory has been submitted through the online portal.`;

  return `
  <!DOCTYPE html>
  <html>
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <div style="max-width:680px;margin:0 auto;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #cbd5e1;">
      <div style="background:#0f294a;color:#ffffff;padding:24px;">
        <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#93c5fd;margin-bottom:4px;">Digital Inventory Portal</div>
        <h1 style="margin:0;font-size:20px;">CITY PROFESSIONALS PACKERS &amp; MOVERS</h1>
        <p style="margin:8px 0 0;font-size:14px;color:#e2e8f0;">Reference ID: <strong>${escapeHtml(record.submissionId)}</strong> &bull; ${escapeHtml(formattedTimestamp)}</p>
      </div>

      <div style="padding:24px;">
        <p style="margin-top:0;font-size:14px;line-height:1.6;color:#334155;">${introText}</p>

        <h2 style="font-size:15px;color:#0f294a;border-bottom:2px solid #0f294a;padding-bottom:6px;margin:20px 0 10px;">A. Customer Information</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${renderKeyValueRows([
            ['Customer Name', record.customer.name],
            ['Mobile Number', record.customer.mobile],
            ['Email Address', record.customer.email]
          ])}
        </table>

        <h2 style="font-size:15px;color:#0f294a;border-bottom:2px solid #0f294a;padding-bottom:6px;margin:20px 0 10px;">B. Shifting Information</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${renderKeyValueRows([
            ['Shifting Date', record.shifting.dateFormatted],
            ['Shifting Type', record.shifting.shiftingType],
            ['Property Type', record.shifting.propertyType]
          ])}
        </table>

        <h2 style="font-size:15px;color:#0f294a;border-bottom:2px solid #0f294a;padding-bottom:6px;margin:20px 0 10px;">C. Pickup Details</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${renderKeyValueRows([
            ['Pickup Address', record.pickup.address],
            ['Pickup Floor Number', record.pickup.floor],
            ['Pickup Lift Available', record.pickup.liftAvailable],
            ['Truck Parking at Pickup', record.pickup.truckParkingAvailable]
          ])}
        </table>

        <h2 style="font-size:15px;color:#0f294a;border-bottom:2px solid #0f294a;padding-bottom:6px;margin:20px 0 10px;">D. Delivery Details</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${renderKeyValueRows([
            ['Delivery Address', record.delivery.address],
            ['Delivery Floor Number', record.delivery.floor],
            ['Delivery Lift Available', record.delivery.liftAvailable],
            ['Truck Parking at Delivery', record.delivery.truckParkingAvailable]
          ])}
        </table>

        <h2 style="font-size:15px;color:#0f294a;border-bottom:2px solid #0f294a;padding-bottom:6px;margin:20px 0 12px;">E. Room-Wise Inventory</h2>
        ${renderInventoryHtml(record.inventory, record.totalInventoryQuantity)}
      </div>

      <div style="background:#f8fafc;padding:16px 24px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        City Professionals Packers &amp; Movers &bull; Automated Inventory Submission System
      </div>
    </div>
  </body>
  </html>`;
}

async function sendViaResend(apiKey, payload) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Email delivery failed (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Sends the company notification email (required) and customer confirmation email (when email provided).
 * @param {object} record
 * @returns {Promise<{ companyEmailId: string, customerEmailSent: boolean }>}
 */
export async function sendSubmissionEmails(record) {
  const { apiKey, from, companyEmail } = getEmailConfig();

  const companyResult = await sendViaResend(apiKey, {
    from,
    to: [companyEmail],
    reply_to: record.customer.email || undefined,
    subject: `New Inventory Submission [${record.submissionId}] - ${record.customer.name} (${record.totalInventoryQuantity} items)`,
    html: buildSubmissionEmailHtml(record, { isCustomerCopy: false })
  });

  let customerEmailSent = false;
  if (record.customer.email) {
    try {
      await sendViaResend(apiKey, {
        from,
        to: [record.customer.email],
        subject: `Inventory Confirmation [${record.submissionId}] - City Professionals Packers & Movers`,
        html: buildSubmissionEmailHtml(record, { isCustomerCopy: true })
      });
      customerEmailSent = true;
    } catch (customerEmailErr) {
      // Log customer copy failure without failing the primary company notification
      console.error('Customer confirmation email failed:', customerEmailErr.message);
    }
  }

  return {
    companyEmailId: companyResult?.id || 'accepted',
    customerEmailSent
  };
}
