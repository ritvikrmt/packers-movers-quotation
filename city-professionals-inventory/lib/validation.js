/**
 * Server-side validation and normalization for City Professionals Packers & Movers
 * inventory submissions.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_ALLOWED_REGEX = /^[+\d\s\-()]{10,20}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const YES_NO_VALUES = new Set(['Yes', 'No', '']);

function cleanString(value, maxLength = 250) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function formatDateDDMMYYYY(isoDate) {
  if (!ISO_DATE_REGEX.test(isoDate)) return '';
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

function getEarliestAllowedDateISO() {
  // Allow a 12-hour grace window behind UTC to account for all client timezones
  // when a user selects their local "today".
  const graceDate = new Date(Date.now() - 12 * 60 * 60 * 1000);
  return graceDate.toISOString().slice(0, 10);
}

function normalizeLocation(rawLocation = {}) {
  const lift = cleanString(rawLocation.liftAvailable, 10);
  const parking = cleanString(rawLocation.truckParkingAvailable, 10);

  return {
    address: cleanString(rawLocation.address, 500),
    floor: cleanString(rawLocation.floor, 40),
    liftAvailable: YES_NO_VALUES.has(lift) ? lift : '',
    truckParkingAvailable: YES_NO_VALUES.has(parking) ? parking : ''
  };
}

/**
 * Validates and sanitizes an incoming inventory submission payload.
 * @param {unknown} payload
 * @returns {{ valid: boolean, errors: Record<string, string>, data?: object }}
 */
export function validateSubmission(payload) {
  const errors = {};

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { _form: 'Invalid request body. Expected a JSON object.' }
    };
  }

  const rawCustomer = payload.customer && typeof payload.customer === 'object' ? payload.customer : {};
  const name = cleanString(rawCustomer.name, 120);
  const mobile = cleanString(rawCustomer.mobile, 25);
  const email = cleanString(rawCustomer.email, 160);

  if (!name || name.length < 2) {
    errors['customer.name'] = 'Customer name is required (minimum 2 characters).';
  }

  const mobileDigits = mobile.replace(/\D/g, '');
  if (!mobile) {
    errors['customer.mobile'] = 'Mobile number is required.';
  } else if (!MOBILE_ALLOWED_REGEX.test(mobile) || mobileDigits.length < 10 || mobileDigits.length > 15) {
    errors['customer.mobile'] = 'Please enter a valid mobile number (10 to 15 digits).';
  }

  if (email && !EMAIL_REGEX.test(email)) {
    errors['customer.email'] = 'Please enter a valid email address.';
  }

  const rawShifting = payload.shifting && typeof payload.shifting === 'object' ? payload.shifting : {};
  const shiftingDate = cleanString(rawShifting.date, 20);
  if (shiftingDate) {
    if (!ISO_DATE_REGEX.test(shiftingDate)) {
      errors['shifting.date'] = 'Invalid shifting date format.';
    } else if (shiftingDate < getEarliestAllowedDateISO()) {
      errors['shifting.date'] = 'Shifting date cannot be in the past.';
    }
  }

  const shifting = {
    date: shiftingDate,
    dateFormatted: shiftingDate ? formatDateDDMMYYYY(shiftingDate) : '',
    shiftingType: cleanString(rawShifting.shiftingType, 100),
    propertyType: cleanString(rawShifting.propertyType, 100)
  };

  const pickup = normalizeLocation(payload.pickup);
  const delivery = normalizeLocation(payload.delivery);

  const rawRooms = Array.isArray(payload.inventory) ? payload.inventory : [];
  const sanitizedRooms = [];
  let totalInventoryQuantity = 0;

  for (let rIdx = 0; rIdx < rawRooms.length; rIdx++) {
    const room = rawRooms[rIdx];
    if (!room || typeof room !== 'object') continue;

    const roomName = cleanString(room.name, 80) || `Room ${rIdx + 1}`;
    const roomId = cleanString(room.id, 60) || `room-${rIdx + 1}`;
    const rawItems = Array.isArray(room.items) ? room.items : [];
    const items = [];
    let roomTotal = 0;

    for (let iIdx = 0; iIdx < rawItems.length; iIdx++) {
      const item = rawItems[iIdx];
      if (!item || typeof item !== 'object') continue;

      const itemName = cleanString(item.name, 120);
      if (!itemName) continue;

      const rawQty = item.quantity;
      if (rawQty === '' || rawQty === null || rawQty === undefined) continue;

      const qty = Number(rawQty);
      if (!Number.isInteger(qty) || qty < 0 || qty > 9999) {
        errors[`inventory.${roomId}.${iIdx}`] = `Invalid quantity for "${itemName}" in ${roomName}.`;
        continue;
      }

      if (qty > 0) {
        items.push({
          name: itemName,
          quantity: qty,
          isCustom: Boolean(item.isCustom)
        });
        roomTotal += qty;
      }
    }

    if (items.length > 0) {
      sanitizedRooms.push({
        id: roomId,
        name: roomName,
        totalQuantity: roomTotal,
        items
      });
      totalInventoryQuantity += roomTotal;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const clientRequestId = cleanString(payload.clientRequestId, 100);

  return {
    valid: true,
    errors: {},
    data: {
      clientRequestId,
      customer: { name, mobile, email },
      shifting,
      pickup,
      delivery,
      inventory: sanitizedRooms,
      totalInventoryQuantity
    }
  };
}
