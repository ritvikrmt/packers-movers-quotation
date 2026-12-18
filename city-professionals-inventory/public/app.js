/**
 * City Professionals Packers & Movers — Digital Inventory Portal
 * Frontend application controller: multi-step wizard, room-wise inventory,
 * live summary, jsPDF export, and verified API submission.
 */

(() => {
  'use strict';

  const STEPS = [
    { number: 1, title: 'Customer', fullTitle: 'Customer Details' },
    { number: 2, title: 'Shifting', fullTitle: 'Shifting Details' },
    { number: 3, title: 'Hall', fullTitle: 'Hall Inventory' },
    { number: 4, title: 'Bedrooms', fullTitle: 'Bedroom Inventory' },
    { number: 5, title: 'Kitchen', fullTitle: 'Kitchen Inventory' },
    { number: 6, title: 'Other Rooms', fullTitle: 'Other Room-wise Inventory' },
    { number: 7, title: 'Summary', fullTitle: 'Final Summary' },
    { number: 8, title: 'Confirmed', fullTitle: 'Submit Confirmation' }
  ];

  const DEFAULT_BEDROOM_ITEMS = [
    'Double Bed / King Bed',
    'Single Bed',
    'Mattress',
    'Wardrobe / Almirah (2 Door)',
    'Wardrobe / Almirah (3+ Door)',
    'Dressing Table',
    'Bedside Table',
    'Study Table / Desk',
    'Office / Study Chair',
    'Split AC',
    'Window AC',
    'Chest of Drawers',
    'Bookshelf',
    'Wall Mirror',
    'Clothes / Carton Boxes'
  ];

  const ROOM_TEMPLATES = {
    hall: [
      {
        id: 'hall',
        category: 'hall',
        name: 'Hall / Living Room',
        removable: false,
        items: [
          'Sofa (3 Seater)',
          'Sofa (2 Seater)',
          'Sofa (1 Seater / Recliner)',
          'L-Shape / Corner Sofa',
          'Center Table / Coffee Table',
          'Side Table',
          'TV Unit / Entertainment Cabinet',
          'LED / Smart TV',
          'Dining Table',
          'Dining Chairs',
          'Shoe Rack',
          'Showcase / Crockery Cabinet',
          'Ceiling Fan',
          'Pedestal / Tower Fan',
          'Air Cooler',
          'Split AC',
          'Carpet / Rug',
          'Curtains & Rods (Set)'
        ]
      }
    ],
    bedrooms: [
      { id: 'bedroom-1', category: 'bedrooms', name: 'Bedroom 1', removable: false, items: [...DEFAULT_BEDROOM_ITEMS] },
      { id: 'bedroom-2', category: 'bedrooms', name: 'Bedroom 2', removable: false, items: [...DEFAULT_BEDROOM_ITEMS] }
    ],
    kitchen: [
      {
        id: 'kitchen',
        category: 'kitchen',
        name: 'Kitchen',
        removable: false,
        items: [
          'Refrigerator (Single Door)',
          'Refrigerator (Double Door / Side-by-Side)',
          'Microwave Oven',
          'OTG / Baking Oven',
          'Gas Stove (2 / 3 / 4 Burner)',
          'Cooking Gas Cylinder',
          'Mixer Grinder / Juicer',
          'Water Purifier (RO / UV)',
          'Induction Cooktop',
          'Dishwasher',
          'Kitchen Trolley / Rack',
          'Utensils & Cookware Cartons',
          'Pressure Cookers / Appliances',
          'Grocery / Dry Ration Boxes'
        ]
      }
    ],
    other: [
      {
        id: 'bathroom',
        category: 'other',
        name: 'Bathroom',
        removable: false,
        items: [
          'Washing Machine (Front Load)',
          'Washing Machine (Top Load / Semi-Auto)',
          'Geyser / Water Heater',
          'Buckets & Mugs (Set)',
          'Bathroom Cabinet / Mirror',
          'Laundry Basket'
        ]
      },
      {
        id: 'other-items',
        category: 'other',
        name: 'Other Items',
        removable: false,
        items: [
          'Inverter & Battery',
          'Ironing Board & Iron',
          'Vacuum Cleaner',
          'Bicycle',
          'Two-Wheeler / Scooter',
          'Potted Plants',
          'Suitcases / Trolley Bags',
          'Pooja Mandir / Temple',
          'Ladder (Folding)',
          'Packed Carton Boxes (Misc.)'
        ]
      }
    ]
  };

  function createRequestId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function buildInitialRooms() {
    const allTemplates = [
      ...ROOM_TEMPLATES.hall,
      ...ROOM_TEMPLATES.bedrooms,
      ...ROOM_TEMPLATES.kitchen,
      ...ROOM_TEMPLATES.other
    ];

    return allTemplates.map((tpl) => ({
      id: tpl.id,
      category: tpl.category,
      name: tpl.name,
      removable: tpl.removable,
      editableName: false,
      items: tpl.items.map((itemName, index) => ({
        uid: `${tpl.id}-item-${index}`,
        name: itemName,
        quantity: 0,
        isCustom: false
      }))
    }));
  }

  const state = {
    currentStep: 1,
    highestVisitedStep: 1,
    isSubmitting: false,
    clientRequestId: createRequestId(),
    confirmedSubmission: null,
    customer: {
      name: '',
      mobile: '',
      email: ''
    },
    pickup: {
      address: '',
      floor: '',
      liftAvailable: '',
      truckParkingAvailable: ''
    },
    delivery: {
      address: '',
      floor: '',
      liftAvailable: '',
      truckParkingAvailable: ''
    },
    shifting: {
      date: '',
      shiftingType: '',
      propertyType: ''
    },
    rooms: buildInitialRooms()
  };

  // DOM Elements
  const stepperList = document.getElementById('stepperList');
  const mobileStepLabel = document.getElementById('mobileStepLabel');
  const mobileStepPercent = document.getElementById('mobileStepPercent');
  const mobileProgressFill = document.getElementById('mobileProgressFill');
  const headerTotalItems = document.getElementById('headerTotalItems');
  const wizardFooter = document.getElementById('wizardFooter');
  const prevStepBtn = document.getElementById('prevStepBtn');
  const nextStepBtn = document.getElementById('nextStepBtn');
  const finalSubmitBtn = document.getElementById('finalSubmitBtn');
  const submitErrorBanner = document.getElementById('submitErrorBanner');
  const confirmModal = document.getElementById('confirmModal');
  const modalTotalCount = document.getElementById('modalTotalCount');
  const cancelConfirmModalBtn = document.getElementById('cancelConfirmModalBtn');
  const confirmSubmitActionBtn = document.getElementById('confirmSubmitActionBtn');

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getTodayLocalISO() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function formatDateDDMMYYYY(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
    const [year, month, day] = isoDate.split('-');
    return `${day}/${month}/${year}`;
  }

  function getRoomTotal(room) {
    return room.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  }

  function getGrandTotal() {
    return state.rooms.reduce((sum, room) => sum + getRoomTotal(room), 0);
  }

  function updateGlobalCounters() {
    const total = getGrandTotal();
    headerTotalItems.textContent = String(total);
  }

  // Stepper & Navigation
  function renderStepper() {
    stepperList.innerHTML = STEPS.map((step) => {
      const isActive = step.number === state.currentStep;
      const isCompleted = step.number < state.currentStep || (state.confirmedSubmission && step.number === 8);
      const canClick =
        !state.confirmedSubmission &&
        step.number < 8 &&
        step.number <= state.highestVisitedStep;

      const classes = ['stepper-item'];
      if (isActive) classes.push('active');
      if (isCompleted) classes.push('completed');

      return `
        <li class="${classes.join(' ')}">
          <button
            type="button"
            class="stepper-btn"
            data-target-step="${step.number}"
            ${canClick ? '' : 'disabled'}
            aria-current="${isActive ? 'step' : 'false'}"
          >
            <span class="stepper-circle">${isCompleted && !isActive ? '&#10003;' : step.number}</span>
            <span class="stepper-label">${escapeHtml(step.title)}</span>
          </button>
        </li>`;
    }).join('');

    const currentMeta = STEPS[state.currentStep - 1];
    const pct = Math.round((state.currentStep / STEPS.length) * 100);
    mobileStepLabel.textContent = `Step ${currentMeta.number} of ${STEPS.length}: ${currentMeta.fullTitle}`;
    mobileStepPercent.textContent = `${pct}%`;
    mobileProgressFill.style.width = `${pct}%`;
  }

  function goToStep(stepNumber) {
    if (stepNumber < 1 || stepNumber > STEPS.length) return;
    if (stepNumber > state.currentStep && !validateStep(state.currentStep)) {
      return;
    }

    state.currentStep = stepNumber;
    if (stepNumber > state.highestVisitedStep && stepNumber < 8) {
      state.highestVisitedStep = stepNumber;
    }

    document.querySelectorAll('.step-panel').forEach((panel) => {
      panel.classList.toggle('active', Number(panel.dataset.step) === stepNumber);
    });

    if (stepNumber === 7) {
      renderFinalSummary();
    }

    // Footer buttons visibility
    if (stepNumber === 8) {
      wizardFooter.classList.add('hidden');
    } else {
      wizardFooter.classList.remove('hidden');
      prevStepBtn.classList.toggle('hidden', stepNumber === 1);
      nextStepBtn.classList.toggle('hidden', stepNumber === 7);
      finalSubmitBtn.classList.toggle('hidden', stepNumber !== 7);
    }

    renderStepper();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Validation
  function setFieldError(inputId, errorId, message) {
    const inputEl = document.getElementById(inputId);
    const errorEl = document.getElementById(errorId);
    if (inputEl) {
      inputEl.classList.toggle('is-invalid', Boolean(message));
    }
    if (errorEl) {
      errorEl.textContent = message || '';
    }
  }

  function validateStep(stepNumber) {
    if (stepNumber === 1) {
      let valid = true;
      const name = state.customer.name.trim();
      const mobile = state.customer.mobile.trim();
      const email = state.customer.email.trim();

      if (!name || name.length < 2) {
        setFieldError('customerName', 'error-customerName', 'Please enter your full name (minimum 2 characters).');
        valid = false;
      } else {
        setFieldError('customerName', 'error-customerName', '');
      }

      const digits = mobile.replace(/\D/g, '');
      const mobileAllowed = /^[+\d\s\-()]{10,20}$/.test(mobile);
      if (!mobile) {
        setFieldError('customerMobile', 'error-customerMobile', 'Please enter your mobile number.');
        valid = false;
      } else if (!mobileAllowed || digits.length < 10 || digits.length > 15) {
        setFieldError('customerMobile', 'error-customerMobile', 'Enter a valid 10 to 15 digit mobile number.');
        valid = false;
      } else {
        setFieldError('customerMobile', 'error-customerMobile', '');
      }

      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setFieldError('customerEmail', 'error-customerEmail', 'Please enter a valid email address.');
        valid = false;
      } else {
        setFieldError('customerEmail', 'error-customerEmail', '');
      }

      return valid;
    }

    if (stepNumber === 2) {
      const shiftingDate = state.shifting.date;
      if (shiftingDate && shiftingDate < getTodayLocalISO()) {
        setFieldError('shiftingDate', 'error-shiftingDate', 'Shifting date cannot be in the past.');
        return false;
      }
      setFieldError('shiftingDate', 'error-shiftingDate', '');
      return true;
    }

    return true;
  }

  // Room-wise Inventory Rendering
  function renderInventoryCategory(category, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const categoryRooms = state.rooms.filter((r) => r.category === category);

    container.innerHTML = categoryRooms
      .map((room) => {
        const roomTotal = getRoomTotal(room);
        const rowsHtml = room.items
          .map((item) => {
            const qty = Number(item.quantity) || 0;
            return `
              <div class="inventory-row ${qty > 0 ? 'has-qty' : ''}" data-room-id="${escapeHtml(room.id)}" data-item-uid="${escapeHtml(item.uid)}">
                <div class="inventory-item-label">
                  <span>${escapeHtml(item.name)}</span>
                  ${item.isCustom ? '<span class="custom-tag">Custom</span>' : ''}
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <div class="qty-control">
                    <button type="button" class="qty-btn qty-dec" aria-label="Decrease ${escapeHtml(item.name)} quantity">-</button>
                    <input
                      type="number"
                      class="qty-input"
                      min="0"
                      max="9999"
                      step="1"
                      inputmode="numeric"
                      value="${qty > 0 ? qty : ''}"
                      placeholder="0"
                      aria-label="${escapeHtml(item.name)} quantity"
                    />
                    <button type="button" class="qty-btn qty-inc" aria-label="Increase ${escapeHtml(item.name)} quantity">+</button>
                  </div>
                  ${
                    item.isCustom
                      ? `<button type="button" class="remove-item-btn" title="Remove custom item" aria-label="Remove ${escapeHtml(item.name)}">
                          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
                          </svg>
                        </button>`
                      : ''
                  }
                </div>
              </div>`;
          })
          .join('');

        return `
          <div class="card room-card" data-room-id="${escapeHtml(room.id)}">
            <div class="card-header card-header-between">
              <div class="card-header-left">
                ${
                  room.editableName
                    ? `<input type="text" class="room-name-edit-input" value="${escapeHtml(room.name)}" aria-label="Room Name" style="max-width:240px;font-weight:700;" />`
                    : `<h3>${escapeHtml(room.name)}</h3>`
                }
              </div>
              <div class="room-header-actions">
                <span class="room-count-badge" data-room-badge="${escapeHtml(room.id)}">${roomTotal} ${roomTotal === 1 ? 'item' : 'items'}</span>
                ${
                  room.removable
                    ? `<button type="button" class="btn btn-danger-ghost btn-sm remove-room-btn" data-room-id="${escapeHtml(room.id)}">Remove Room</button>`
                    : ''
                }
              </div>
            </div>
            <div class="card-body">
              <div class="inventory-list">${rowsHtml}</div>
              <form class="add-custom-row" data-room-id="${escapeHtml(room.id)}">
                <input type="text" class="custom-item-name" placeholder="Add custom item in ${escapeHtml(room.name)}..." maxlength="100" />
                <input type="number" class="custom-item-qty" min="1" max="9999" value="1" placeholder="Qty" aria-label="Custom item quantity" />
                <button type="submit" class="btn btn-outline btn-sm">Add Item</button>
              </form>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderAllInventorySections() {
    renderInventoryCategory('hall', 'inventory-container-hall');
    renderInventoryCategory('bedrooms', 'inventory-container-bedrooms');
    renderInventoryCategory('kitchen', 'inventory-container-kitchen');
    renderInventoryCategory('other', 'inventory-container-other');
    updateGlobalCounters();
  }

  function updateItemQuantity(roomId, itemUid, newQty, rowEl) {
    const room = state.rooms.find((r) => r.id === roomId);
    if (!room) return;
    const item = room.items.find((i) => i.uid === itemUid);
    if (!item) return;

    const sanitized = Math.max(0, Math.min(9999, Math.floor(Number(newQty) || 0)));
    item.quantity = sanitized;

    if (rowEl) {
      rowEl.classList.toggle('has-qty', sanitized > 0);
      const input = rowEl.querySelector('.qty-input');
      if (input && document.activeElement !== input) {
        input.value = sanitized > 0 ? String(sanitized) : '';
      }
    }

    const badge = document.querySelector(`[data-room-badge="${CSS.escape(roomId)}"]`);
    if (badge) {
      const total = getRoomTotal(room);
      badge.textContent = `${total} ${total === 1 ? 'item' : 'items'}`;
    }

    updateGlobalCounters();
  }

  function attachInventoryListeners() {
    const mainEl = document.querySelector('.main-content');

    mainEl.addEventListener('click', (e) => {
      const decBtn = e.target.closest('.qty-dec');
      const incBtn = e.target.closest('.qty-inc');
      const removeItemBtn = e.target.closest('.remove-item-btn');
      const removeRoomBtn = e.target.closest('.remove-room-btn');

      if (decBtn || incBtn) {
        const row = e.target.closest('.inventory-row');
        const roomId = row.dataset.roomId;
        const itemUid = row.dataset.itemUid;
        const room = state.rooms.find((r) => r.id === roomId);
        const item = room?.items.find((i) => i.uid === itemUid);
        if (!item) return;
        const delta = incBtn ? 1 : -1;
        const nextQty = Math.max(0, (Number(item.quantity) || 0) + delta);
        updateItemQuantity(roomId, itemUid, nextQty, row);
        const input = row.querySelector('.qty-input');
        if (input) input.value = nextQty > 0 ? String(nextQty) : '';
      } else if (removeItemBtn) {
        const row = e.target.closest('.inventory-row');
        const roomId = row.dataset.roomId;
        const itemUid = row.dataset.itemUid;
        const room = state.rooms.find((r) => r.id === roomId);
        if (!room) return;
        room.items = room.items.filter((i) => i.uid !== itemUid);
        renderInventoryCategory(room.category, getContainerIdForCategory(room.category));
        updateGlobalCounters();
      } else if (removeRoomBtn) {
        const roomId = removeRoomBtn.dataset.roomId;
        const room = state.rooms.find((r) => r.id === roomId);
        if (!room) return;
        const cat = room.category;
        state.rooms = state.rooms.filter((r) => r.id !== roomId);
        renderInventoryCategory(cat, getContainerIdForCategory(cat));
        updateGlobalCounters();
      }
    });

    mainEl.addEventListener('input', (e) => {
      if (e.target.classList.contains('qty-input')) {
        const row = e.target.closest('.inventory-row');
        const raw = e.target.value.trim();
        if (raw === '') {
          updateItemQuantity(row.dataset.roomId, row.dataset.itemUid, 0, row);
          return;
        }
        const parsed = parseInt(raw, 10);
        if (Number.isNaN(parsed) || parsed < 0) {
          e.target.value = '';
          updateItemQuantity(row.dataset.roomId, row.dataset.itemUid, 0, row);
        } else {
          const clamped = Math.min(9999, parsed);
          if (clamped !== parsed) e.target.value = String(clamped);
          updateItemQuantity(row.dataset.roomId, row.dataset.itemUid, clamped, row);
        }
      } else if (e.target.classList.contains('room-name-edit-input')) {
        const card = e.target.closest('.room-card');
        const room = state.rooms.find((r) => r.id === card?.dataset.roomId);
        if (room) {
          room.name = e.target.value.trim() || 'Additional Room';
        }
      }
    });

    mainEl.addEventListener('submit', (e) => {
      if (!e.target.classList.contains('add-custom-row')) return;
      e.preventDefault();
      const form = e.target;
      const roomId = form.dataset.roomId;
      const nameInput = form.querySelector('.custom-item-name');
      const qtyInput = form.querySelector('.custom-item-qty');
      const itemName = nameInput.value.trim();
      const qty = Math.max(1, Math.min(9999, Math.floor(Number(qtyInput.value) || 1)));

      if (!itemName) {
        nameInput.focus();
        return;
      }

      const room = state.rooms.find((r) => r.id === roomId);
      if (!room) return;

      room.items.push({
        uid: `${room.id}-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: itemName,
        quantity: qty,
        isCustom: true
      });

      renderInventoryCategory(room.category, getContainerIdForCategory(room.category));
      updateGlobalCounters();
    });
  }

  function getContainerIdForCategory(category) {
    const map = {
      hall: 'inventory-container-hall',
      bedrooms: 'inventory-container-bedrooms',
      kitchen: 'inventory-container-kitchen',
      other: 'inventory-container-other'
    };
    return map[category];
  }

  // Final Summary Rendering
  function buildSummaryRowsHtml(entries) {
    const visible = entries.filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== '');
    if (visible.length === 0) {
      return '<div class="summary-dl-row"><dt>Status</dt><dd style="color:#64748b;font-style:italic;">Not specified</dd></div>';
    }
    return visible
      .map(
        ([label, val]) => `
        <div class="summary-dl-row">
          <dt>${escapeHtml(label)}</dt>
          <dd>${escapeHtml(val)}</dd>
        </div>`
      )
      .join('');
  }

  function getNonEmptyInventoryRooms() {
    return state.rooms
      .map((room) => {
        const items = room.items.filter((i) => Number(i.quantity) > 0);
        const totalQuantity = items.reduce((sum, i) => sum + Number(i.quantity), 0);
        return {
          id: room.id,
          name: room.name,
          totalQuantity,
          items: items.map((i) => ({
            name: i.name,
            quantity: Number(i.quantity),
            isCustom: i.isCustom
          }))
        };
      })
      .filter((r) => r.items.length > 0);
  }

  function renderFinalSummary() {
    const container = document.getElementById('finalSummaryContainer');
    const nonEmptyRooms = getNonEmptyInventoryRooms();
    const overallTotal = nonEmptyRooms.reduce((sum, r) => sum + r.totalQuantity, 0);
    const shiftingDateFormatted = formatDateDDMMYYYY(state.shifting.date);

    const inventorySectionHtml =
      nonEmptyRooms.length === 0
        ? `<div class="card-body"><p style="margin:0;color:#64748b;font-style:italic;">No inventory items have been added yet. Click "Edit Inventory" to add items.</p></div>`
        : `<div class="card-body">
            ${nonEmptyRooms
              .map(
                (room) => `
                <div class="summary-room-block">
                  <div class="summary-room-title">
                    <span>${escapeHtml(room.name)}</span>
                    <span>Room Total: ${room.totalQuantity}</span>
                  </div>
                  <table class="summary-table">
                    <thead>
                      <tr>
                        <th>Item Name</th>
                        <th>Quantity</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${room.items
                        .map(
                          (item) => `
                          <tr>
                            <td>
                              ${escapeHtml(item.name)}
                              ${item.isCustom ? '<span class="custom-tag" style="margin-left:6px;">Custom</span>' : ''}
                            </td>
                            <td>${item.quantity}</td>
                          </tr>`
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>`
              )
              .join('')}
            <div class="summary-grand-total">
              <span>Overall Total Inventory Quantity</span>
              <span>${overallTotal} ${overallTotal === 1 ? 'Item' : 'Items'}</span>
            </div>
          </div>`;

    container.innerHTML = `
      <div class="summary-grid-2">
        <div class="card">
          <div class="summary-card-header">
            <h3>A. Customer Information</h3>
            <button type="button" class="btn btn-secondary btn-sm no-print" data-edit-step="1">Edit Customer Details</button>
          </div>
          <dl class="summary-dl">
            ${buildSummaryRowsHtml([
              ['Customer Name', state.customer.name],
              ['Mobile Number', state.customer.mobile],
              ['Email Address', state.customer.email]
            ])}
          </dl>
        </div>

        <div class="card">
          <div class="summary-card-header">
            <h3>B. Shifting Information</h3>
            <button type="button" class="btn btn-secondary btn-sm no-print" data-edit-step="2">Edit Shifting Details</button>
          </div>
          <dl class="summary-dl">
            ${buildSummaryRowsHtml([
              ['Shifting Date', shiftingDateFormatted],
              ['Shifting Type', state.shifting.shiftingType],
              ['Property Type', state.shifting.propertyType]
            ])}
          </dl>
        </div>

        <div class="card">
          <div class="summary-card-header">
            <h3>C. Pickup Details</h3>
            <button type="button" class="btn btn-secondary btn-sm no-print" data-edit-step="2">Edit</button>
          </div>
          <dl class="summary-dl">
            ${buildSummaryRowsHtml([
              ['Full Pickup Address', state.pickup.address],
              ['Pickup Floor Number', state.pickup.floor],
              ['Pickup Lift Availability', state.pickup.liftAvailable],
              ['Pickup Truck Parking', state.pickup.truckParkingAvailable]
            ])}
          </dl>
        </div>

        <div class="card">
          <div class="summary-card-header">
            <h3>D. Delivery Details</h3>
            <button type="button" class="btn btn-secondary btn-sm no-print" data-edit-step="2">Edit</button>
          </div>
          <dl class="summary-dl">
            ${buildSummaryRowsHtml([
              ['Full Delivery Address', state.delivery.address],
              ['Delivery Floor Number', state.delivery.floor],
              ['Delivery Lift Availability', state.delivery.liftAvailable],
              ['Delivery Truck Parking', state.delivery.truckParkingAvailable]
            ])}
          </dl>
        </div>
      </div>

      <div class="card">
        <div class="summary-card-header">
          <h3>E. Room-Wise Inventory</h3>
          <button type="button" class="btn btn-secondary btn-sm no-print" data-edit-step="3">Edit Inventory</button>
        </div>
        ${inventorySectionHtml}
      </div>
    `;

    container.querySelectorAll('[data-edit-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        goToStep(Number(btn.dataset.editStep));
      });
    });
  }

  // PDF Export via jsPDF
  function downloadSummaryPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      alert('PDF library is still loading. Please try again in a moment or use Print Summary.');
      return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 40;
    const contentWidth = pageWidth - margin * 2;
    let y = 40;

    function ensureSpace(needed = 30) {
      if (y + needed > pageHeight - 40) {
        doc.addPage();
        y = 40;
      }
    }

    // Header bar
    doc.setFillColor(15, 41, 74);
    doc.rect(0, 0, pageWidth, 68, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text('CITY PROFESSIONALS PACKERS & MOVERS', margin, 30);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const refText = state.confirmedSubmission
      ? `Reference ID: ${state.confirmedSubmission.submissionId}`
      : 'Household Shifting Inventory Summary';
    doc.text(refText, margin, 48);

    y = 92;

    function drawSection(title, pairs) {
      const visible = pairs.filter(([, v]) => v && String(v).trim() !== '');
      if (visible.length === 0) return;

      ensureSpace(40);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(15, 41, 74);
      doc.text(title, margin, y);
      y += 6;
      doc.setDrawColor(203, 213, 225);
      doc.line(margin, y, margin + contentWidth, y);
      y += 14;

      doc.setFontSize(10);
      visible.forEach(([label, val]) => {
        ensureSpace(20);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(71, 85, 105);
        doc.text(`${label}:`, margin, y);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(15, 23, 42);
        const lines = doc.splitTextToSize(String(val), contentWidth - 150);
        doc.text(lines, margin + 150, y);
        y += Math.max(16, lines.length * 13);
      });

      y += 10;
    }

    drawSection('A. Customer Information', [
      ['Customer Name', state.customer.name],
      ['Mobile Number', state.customer.mobile],
      ['Email Address', state.customer.email]
    ]);

    drawSection('B. Shifting Information', [
      ['Shifting Date', formatDateDDMMYYYY(state.shifting.date)],
      ['Shifting Type', state.shifting.shiftingType],
      ['Property Type', state.shifting.propertyType]
    ]);

    drawSection('C. Pickup Details', [
      ['Pickup Address', state.pickup.address],
      ['Pickup Floor', state.pickup.floor],
      ['Pickup Lift', state.pickup.liftAvailable],
      ['Pickup Truck Parking', state.pickup.truckParkingAvailable]
    ]);

    drawSection('D. Delivery Details', [
      ['Delivery Address', state.delivery.address],
      ['Delivery Floor', state.delivery.floor],
      ['Delivery Lift', state.delivery.liftAvailable],
      ['Delivery Truck Parking', state.delivery.truckParkingAvailable]
    ]);

    const rooms = getNonEmptyInventoryRooms();
    const overallTotal = rooms.reduce((sum, r) => sum + r.totalQuantity, 0);

    ensureSpace(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(15, 41, 74);
    doc.text('E. Room-Wise Inventory', margin, y);
    y += 6;
    doc.line(margin, y, margin + contentWidth, y);
    y += 16;

    if (rooms.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text('No inventory items listed.', margin, y);
      y += 18;
    } else {
      rooms.forEach((room) => {
        ensureSpace(34);
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, y - 12, contentWidth, 20, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(15, 41, 74);
        doc.text(`${room.name} (Total: ${room.totalQuantity})`, margin + 8, y + 2);
        y += 18;

        room.items.forEach((item) => {
          ensureSpace(18);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(15, 23, 42);
          const itemLabel = item.isCustom ? `${item.name} [Custom]` : item.name;
          doc.text(itemLabel, margin + 8, y);
          doc.setFont('helvetica', 'bold');
          doc.text(String(item.quantity), margin + contentWidth - 10, y, { align: 'right' });
          y += 15;
        });

        y += 8;
      });

      ensureSpace(32);
      doc.setFillColor(15, 41, 74);
      doc.rect(margin, y, contentWidth, 24, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('Overall Total Inventory Quantity', margin + 10, y + 16);
      doc.text(String(overallTotal), margin + contentWidth - 10, y + 16, { align: 'right' });
    }

    const filePrefix = state.confirmedSubmission?.submissionId || 'CPPM-Inventory';
    doc.save(`${filePrefix}.pdf`);
  }

  // Submission Flow
  function openConfirmModal() {
    submitErrorBanner.classList.add('hidden');
    modalTotalCount.textContent = String(getGrandTotal());
    confirmModal.classList.remove('hidden');
  }

  function closeConfirmModal() {
    if (state.isSubmitting) return;
    confirmModal.classList.add('hidden');
  }

  async function submitInventoryToBackend() {
    if (state.isSubmitting) return;

    // Final safety check on customer details
    if (!validateStep(1) || !validateStep(2)) {
      closeConfirmModal();
      goToStep(1);
      return;
    }

    state.isSubmitting = true;
    const btnLabel = confirmSubmitActionBtn.querySelector('.btn-label');
    const spinner = confirmSubmitActionBtn.querySelector('.spinner');
    confirmSubmitActionBtn.disabled = true;
    cancelConfirmModalBtn.disabled = true;
    btnLabel.textContent = 'Submitting...';
    spinner.classList.remove('hidden');
    submitErrorBanner.classList.add('hidden');

    const payload = {
      clientRequestId: state.clientRequestId,
      customer: {
        name: state.customer.name.trim(),
        mobile: state.customer.mobile.trim(),
        email: state.customer.email.trim()
      },
      shifting: {
        date: state.shifting.date,
        shiftingType: state.shifting.shiftingType,
        propertyType: state.shifting.propertyType
      },
      pickup: { ...state.pickup },
      delivery: { ...state.delivery },
      inventory: getNonEmptyInventoryRooms()
    };

    try {
      const response = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || 'Unable to submit your inventory right now. Please try again.'
        );
      }

      state.confirmedSubmission = result;
      state.isSubmitting = false;
      confirmModal.classList.add('hidden');
      renderConfirmationScreen(result);
      goToStep(8);
    } catch (error) {
      state.isSubmitting = false;
      confirmModal.classList.add('hidden');
      submitErrorBanner.textContent = error.message || 'Submission failed. Please try again.';
      submitErrorBanner.classList.remove('hidden');
    } finally {
      confirmSubmitActionBtn.disabled = false;
      cancelConfirmModalBtn.disabled = false;
      btnLabel.textContent = 'Confirm & Submit';
      spinner.classList.add('hidden');
    }
  }

  function renderConfirmationScreen(result) {
    document.getElementById('confirmedSubmissionId').textContent = result.submissionId || '—';
    const ts = result.submittedAt ? new Date(result.submittedAt) : new Date();
    document.getElementById('confirmedTimestamp').textContent = `Submitted on ${ts.toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short'
    })}`;

    const emailNote = result.customerEmailSent
      ? `A confirmation copy has been sent to <strong>${escapeHtml(state.customer.email)}</strong>.`
      : `Our relocation team has received your inventory and will contact you at <strong>${escapeHtml(state.customer.mobile)}</strong>.`;

    document.getElementById('confirmedMetaDetails').innerHTML = `
      <p style="margin:0 0 6px;">Total Items Recorded: <strong>${result.totalInventoryQuantity ?? getGrandTotal()}</strong></p>
      <p style="margin:0;">${emailNote}</p>
    `;
  }

  function resetPortal() {
    state.currentStep = 1;
    state.highestVisitedStep = 1;
    state.confirmedSubmission = null;
    state.clientRequestId = createRequestId();
    state.customer = { name: '', mobile: '', email: '' };
    state.pickup = { address: '', floor: '', liftAvailable: '', truckParkingAvailable: '' };
    state.delivery = { address: '', floor: '', liftAvailable: '', truckParkingAvailable: '' };
    state.shifting = { date: '', shiftingType: '', propertyType: '' };
    state.rooms = buildInitialRooms();

    // Clear form inputs
    ['customerName', 'customerMobile', 'customerEmail', 'pickupAddress', 'pickupFloor', 'deliveryAddress', 'deliveryFloor', 'shiftingDate', 'shiftingType', 'propertyType'].forEach(
      (id) => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      }
    );
    document.querySelectorAll('input[type="radio"]').forEach((r) => {
      r.checked = false;
    });
    document.getElementById('shiftingDateFormatted').textContent = 'DD/MM/YYYY not selected';
    submitErrorBanner.classList.add('hidden');

    renderAllInventorySections();
    goToStep(1);
  }

  // Bind Form Inputs & Events
  function bindInputs() {
    const todayISO = getTodayLocalISO();
    const shiftingDateInput = document.getElementById('shiftingDate');
    const shiftingDateBadge = document.getElementById('shiftingDateFormatted');
    shiftingDateInput.min = todayISO;

    document.getElementById('customerName').addEventListener('input', (e) => {
      state.customer.name = e.target.value;
      if (state.customer.name.trim().length >= 2) {
        setFieldError('customerName', 'error-customerName', '');
      }
    });

    document.getElementById('customerMobile').addEventListener('input', (e) => {
      state.customer.mobile = e.target.value;
      setFieldError('customerMobile', 'error-customerMobile', '');
    });

    document.getElementById('customerEmail').addEventListener('input', (e) => {
      state.customer.email = e.target.value;
      setFieldError('customerEmail', 'error-customerEmail', '');
    });

    document.getElementById('pickupAddress').addEventListener('input', (e) => {
      state.pickup.address = e.target.value;
    });
    document.getElementById('pickupFloor').addEventListener('input', (e) => {
      state.pickup.floor = e.target.value;
    });
    document.querySelectorAll('input[name="pickupLift"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        state.pickup.liftAvailable = e.target.value;
      });
    });
    document.querySelectorAll('input[name="pickupParking"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        state.pickup.truckParkingAvailable = e.target.value;
      });
    });

    document.getElementById('deliveryAddress').addEventListener('input', (e) => {
      state.delivery.address = e.target.value;
    });
    document.getElementById('deliveryFloor').addEventListener('input', (e) => {
      state.delivery.floor = e.target.value;
    });
    document.querySelectorAll('input[name="deliveryLift"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        state.delivery.liftAvailable = e.target.value;
      });
    });
    document.querySelectorAll('input[name="deliveryParking"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        state.delivery.truckParkingAvailable = e.target.value;
      });
    });

    shiftingDateInput.addEventListener('change', (e) => {
      const val = e.target.value;
      state.shifting.date = val;
      if (val && val < getTodayLocalISO()) {
        setFieldError('shiftingDate', 'error-shiftingDate', 'Shifting date cannot be in the past.');
        shiftingDateBadge.textContent = 'Invalid past date';
      } else {
        setFieldError('shiftingDate', 'error-shiftingDate', '');
        shiftingDateBadge.textContent = val ? `Selected: ${formatDateDDMMYYYY(val)}` : 'DD/MM/YYYY not selected';
      }
    });

    document.getElementById('shiftingType').addEventListener('change', (e) => {
      state.shifting.shiftingType = e.target.value;
    });
    document.getElementById('propertyType').addEventListener('change', (e) => {
      state.shifting.propertyType = e.target.value;
    });

    // Add Bedroom / Additional Room
    document.getElementById('addBedroomBtn').addEventListener('click', () => {
      const existingBedrooms = state.rooms.filter((r) => r.category === 'bedrooms').length;
      const nextNum = existingBedrooms + 1;
      const newId = `bedroom-${Date.now()}`;
      state.rooms.push({
        id: newId,
        category: 'bedrooms',
        name: `Bedroom ${nextNum}`,
        removable: true,
        editableName: false,
        items: DEFAULT_BEDROOM_ITEMS.map((itemName, index) => ({
          uid: `${newId}-item-${index}`,
          name: itemName,
          quantity: 0,
          isCustom: false
        }))
      });
      renderInventoryCategory('bedrooms', 'inventory-container-bedrooms');
    });

    document.getElementById('addOtherRoomBtn').addEventListener('click', () => {
      const extraCount = state.rooms.filter((r) => r.category === 'other' && r.removable).length + 1;
      const newId = `extra-room-${Date.now()}`;
      state.rooms.push({
        id: newId,
        category: 'other',
        name: `Additional Room ${extraCount}`,
        removable: true,
        editableName: true,
        items: []
      });
      renderInventoryCategory('other', 'inventory-container-other');
    });

    // Wizard navigation
    prevStepBtn.addEventListener('click', () => goToStep(state.currentStep - 1));
    nextStepBtn.addEventListener('click', () => goToStep(state.currentStep + 1));

    stepperList.addEventListener('click', (e) => {
      const btn = e.target.closest('.stepper-btn');
      if (!btn || btn.disabled) return;
      goToStep(Number(btn.dataset.targetStep));
    });

    // Summary & Submission actions
    document.getElementById('printSummaryBtn').addEventListener('click', () => window.print());
    document.getElementById('downloadPdfBtn').addEventListener('click', downloadSummaryPdf);
    document.getElementById('confirmDownloadPdfBtn').addEventListener('click', downloadSummaryPdf);
    finalSubmitBtn.addEventListener('click', openConfirmModal);
    cancelConfirmModalBtn.addEventListener('click', closeConfirmModal);
    confirmSubmitActionBtn.addEventListener('click', submitInventoryToBackend);
    document.getElementById('startNewInventoryBtn').addEventListener('click', resetPortal);

    // Close modal on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !confirmModal.classList.contains('hidden')) {
        closeConfirmModal();
      }
    });
  }

  function init() {
    document.getElementById('currentYear').textContent = String(new Date().getFullYear());
    bindInputs();
    attachInventoryListeners();
    renderAllInventorySections();
    goToStep(1);
  }

  init();
})();
