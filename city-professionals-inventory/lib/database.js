/**
 * Supabase REST persistence layer for City Professionals Packers & Movers.
 * Uses native fetch against the Supabase PostgREST API with the service role key.
 */

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      'Database configuration missing: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.'
    );
  }

  return { url, serviceRoleKey };
}

function buildHeaders(serviceRoleKey, extra = {}) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
    ...extra
  };
}

/**
 * Checks whether a submission with the given clientRequestId already exists.
 * Prevents duplicate submissions on retries or double-clicks.
 * @param {string} clientRequestId
 * @returns {Promise<object | null>}
 */
export async function findSubmissionByClientRequestId(clientRequestId) {
  if (!clientRequestId) return null;

  const { url, serviceRoleKey } = getSupabaseConfig();
  const endpoint = `${url}/rest/v1/inventory_submissions?client_request_id=eq.${encodeURIComponent(
    clientRequestId
  )}&select=submission_id,submitted_at,status,total_inventory_quantity&limit=1`;

  const response = await fetch(endpoint, {
    method: 'GET',
    headers: buildHeaders(serviceRoleKey)
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Database lookup failed (${response.status}): ${body}`);
  }

  const rows = await response.json();
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

/**
 * Inserts a new inventory submission record into Supabase.
 * @param {object} record
 * @returns {Promise<object>}
 */
export async function saveSubmission(record) {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const endpoint = `${url}/rest/v1/inventory_submissions`;

  const dbPayload = {
    submission_id: record.submissionId,
    client_request_id: record.clientRequestId || null,
    submitted_at: record.submittedAt,
    customer_name: record.customer.name,
    customer_mobile: record.customer.mobile,
    customer_email: record.customer.email || null,
    customer_details: record.customer,
    shifting_details: record.shifting,
    pickup_details: record.pickup,
    delivery_details: record.delivery,
    room_wise_inventory: record.inventory,
    total_inventory_quantity: record.totalInventoryQuantity,
    status: record.status || 'submitted'
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: buildHeaders(serviceRoleKey, { Prefer: 'return=representation' }),
    body: JSON.stringify(dbPayload)
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Database insert failed (${response.status}): ${body}`);
  }

  const inserted = await response.json();
  return Array.isArray(inserted) && inserted.length > 0 ? inserted[0] : dbPayload;
}

/**
 * Updates the email notification status on a saved submission.
 * @param {string} submissionId
 * @param {string} status
 */
export async function updateSubmissionStatus(submissionId, status) {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const endpoint = `${url}/rest/v1/inventory_submissions?submission_id=eq.${encodeURIComponent(
    submissionId
  )}`;

  const response = await fetch(endpoint, {
    method: 'PATCH',
    headers: buildHeaders(serviceRoleKey),
    body: JSON.stringify({ status })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Database status update failed (${response.status}): ${body}`);
  }
}
