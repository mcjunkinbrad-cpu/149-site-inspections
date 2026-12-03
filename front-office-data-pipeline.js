/* APAI Front Office direct intake pipeline v2.4 - verified cloud connection
   Replaces legacy mailto submission with local/cloud intake and adds property fields.
*/
(() => {
  'use strict';

  const STORAGE_KEY = 'apai_front_office_intake_v1';
  const STATUS_ID = 'apai-request-status';

  const text = (el) => (el?.textContent || '').trim().toLowerCase();
  const normalize = (s) => String(s || '').trim();
  const uid = () => `APAI-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  function findRequestForm() {
    const buttons = [...document.querySelectorAll('button,input[type="submit"]')];
    const submit = buttons.find((b) => /submit inspection request/i.test(b.value || b.textContent || ''));
    if (!submit) return null;
    return submit.closest('form') || submit.closest('section') || submit.parentElement;
  }

  function directFieldText(el, root) {
    const values = [
      el.id || '',
      el.name || '',
      el.placeholder || '',
      el.getAttribute('aria-label') || '',
      el.getAttribute('autocomplete') || ''
    ];
    if (el.id) {
      try { values.push(root.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent || ''); } catch (_) {}
    }
    values.push(el.closest('label')?.textContent || '');
    return values.join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function findDirect(root, tests, filter = () => true) {
    const controls = [...root.querySelectorAll('input,select,textarea')]
      .filter(el => !el.closest('#apai-property-details'))
      .filter(filter);
    return controls.find(el => tests.some(re => re.test(directFieldText(el, root)))) || null;
  }
  function findExistingFields(root) {
    const controls = [...root.querySelectorAll('input,select,textarea')]
      .filter(el => !el.closest('#apai-property-details'));
    const textControls = controls.filter(el => !['date','time','submit','button','hidden'].includes((el.type || '').toLowerCase()));
    const byExactName = names => controls.find(el => names.includes(String(el.name || '').toLowerCase()) || names.includes(String(el.id || '').toLowerCase())) || null;
    const dateInput = controls.find(el => (el.type || '').toLowerCase() === 'date') || null;
    const timeInput = controls.find(el => (el.type || '').toLowerCase() === 'time') || null;
    return {
      name: byExactName(['customer_name','fullname','full_name','name']) || findDirect(root, [/full\s*name/, /customer\s*name/, /your\s*name/, /^name$/]),
      phone: byExactName(['phone','telephone','tel']) || findDirect(root, [/phone/, /telephone/]),
      email: byExactName(['email','e-mail']) || findDirect(root, [/email/, /e-mail/], el => (el.type || '').toLowerCase() === 'email') || controls.find(el => (el.type || '').toLowerCase() === 'email') || null,
      address: byExactName(['property_address','inspection_address','address']) || findDirect(root, [/property\s*address/, /inspection\s*address/]),
      service: byExactName(['service','inspection_type','service_type']) || findDirect(root, [/inspection\s*type/, /service\s*type/, /^service$/]),
      date: byExactName(['scheduled_date','preferred_date','date']) || dateInput,
      time: byExactName(['scheduled_time','preferred_time','time']) || timeInput,
      details: byExactName(['customer_concerns','additional_details','details','comments','notes']) || findDirect(root, [/additional\s*details/, /customer\s*concerns?/, /^concerns?$/, /^comments?$/, /^notes?$/], el => el.tagName === 'TEXTAREA') || controls.find(el => el.tagName === 'TEXTAREA') || null
    };
  }
  function makeInput(labelText, name, type = 'text', options = {}) {
    const wrap = document.createElement('label');
    wrap.className = 'apai-pipeline-field';
    wrap.innerHTML = `<span>${labelText}</span>`;
    let input;
    if (options.choices) {
      input = document.createElement('select');
      input.innerHTML = `<option value="">Select</option>${options.choices.map(v => `<option value="${v}">${v}</option>`).join('')}`;
    } else {
      input = document.createElement('input');
      input.type = type;
      if (options.min != null) input.min = String(options.min);
      if (options.max != null) input.max = String(options.max);
      if (options.step != null) input.step = String(options.step);
      if (options.placeholder) input.placeholder = options.placeholder;
    }
    input.name = name;
    input.id = `apai-${name}`;
    input.autocomplete = 'off';
    wrap.appendChild(input);
    return wrap;
  }

  function injectStyles() {
    if (document.getElementById('apai-pipeline-style')) return;
    const style = document.createElement('style');
    style.id = 'apai-pipeline-style';
    style.textContent = `
      .apai-property-card{margin:18px 0;padding:18px;border:1px solid rgba(47,186,255,.55);border-radius:18px;background:linear-gradient(145deg,rgba(8,28,47,.96),rgba(4,17,31,.96));box-shadow:0 12px 30px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.05)}
      .apai-property-card h3{margin:0 0 6px;color:#f4f8fc;letter-spacing:.04em}.apai-property-card p{margin:0 0 14px;color:#a9bdd1;font-size:.92rem}
      .apai-property-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.apai-pipeline-field{display:flex;flex-direction:column;gap:6px;color:#dfeaf4;font-weight:700;font-size:.86rem}
      .apai-pipeline-field input,.apai-pipeline-field select{width:100%;min-height:48px;padding:11px 13px;color:#f7fbff;background:#061726;border:1px solid #287fb0;border-radius:12px;outline:none;color-scheme:dark}
      .apai-pipeline-field input:focus,.apai-pipeline-field select:focus{border-color:#59c9ff;box-shadow:0 0 0 3px rgba(40,181,255,.18),0 0 18px rgba(40,181,255,.3)}
      input[type="date"]{color-scheme:dark}input[type="date"]::-webkit-calendar-picker-indicator{filter:invert(87%) sepia(54%) saturate(1127%) hue-rotate(169deg) brightness(105%);opacity:1;cursor:pointer;width:22px;height:22px}
      #${STATUS_ID}{display:none;margin:14px 0;padding:14px 16px;border-radius:14px;font-weight:800;line-height:1.45}#${STATUS_ID}.show{display:block}#${STATUS_ID}.ok{color:#dfffea;border:1px solid #37d685;background:rgba(13,100,63,.28)}#${STATUS_ID}.err{color:#ffe7e7;border:1px solid #ff6b6b;background:rgba(120,25,25,.32)}#${STATUS_ID}.busy{color:#eaf8ff;border:1px solid #42bdf5;background:rgba(21,101,145,.28)}
      @media(max-width:760px){.apai-property-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:460px){.apai-property-grid{grid-template-columns:1fr}}
    `;
    document.head.appendChild(style);
  }

  function injectPropertyFields(root) {
    let card = root.querySelector('#apai-property-details');
    const fields = findExistingFields(root);
    if (!card) {
      card = document.createElement('div');
      card.id = 'apai-property-details';
      card.className = 'apai-property-card';
      card.innerHTML = `<h3>Property Details</h3><p>Share what you know. The office can verify or complete missing information.</p>`;
      const grid = document.createElement('div');
      grid.className = 'apai-property-grid';
      [
        makeInput('Bedrooms', 'bedrooms', 'number', { min: 0, max: 20 }),
        makeInput('Bathrooms', 'bathrooms', 'number', { min: 0, max: 20, step: .5 }),
        makeInput('Stories', 'stories', 'number', { min: 1, max: 6 }),
        makeInput('Approx. Square Footage', 'square_footage', 'number', { min: 0, max: 100000 }),
        makeInput('Year Built', 'year_built', 'number', { min: 1700, max: 2100 }),
        makeInput('Garage / Carport', 'garage', 'text', { choices: ['None','Carport','1-car garage','2-car garage','3+ car garage','Detached garage','Unknown'] }),
        makeInput('Attic', 'attic', 'text', { choices: ['Present','Not present','Unknown'] }),
        makeInput('Crawlspace', 'crawlspace', 'text', { choices: ['Present','Not present','Unknown'] }),
        makeInput('Basement', 'basement', 'text', { choices: ['Present','Not present','Unknown'] }),
        makeInput('Occupancy', 'occupancy', 'text', { choices: ['Occupied','Vacant','New construction','Unknown'] }),
        makeInput('Utilities', 'utilities', 'text', { choices: ['All on','Partially on','Off','Unknown'] })
      ].forEach((el) => grid.appendChild(el));
      card.appendChild(grid);
    }

    const detailsHolder = fields.details?.closest('label,.form-field,.field,.form-group') || fields.details?.parentElement || fields.details;
    if (detailsHolder?.parentNode) detailsHolder.parentNode.insertBefore(card, detailsHolder);
    else if (!card.isConnected) root.appendChild(card);

    let statusBox = document.getElementById(STATUS_ID);
    if (!statusBox) {
      statusBox = document.createElement('div');
      statusBox.id = STATUS_ID;
      statusBox.setAttribute('role', 'status');
      statusBox.setAttribute('aria-live', 'polite');
    }
    const submit = [...root.querySelectorAll('button,input[type="submit"]')].find((b) => /submit inspection request/i.test(b.value || b.textContent || ''));
    let actions = root.querySelector('#apai-request-actions');
    if (!actions) {
      actions = document.createElement('div');
      actions.id = 'apai-request-actions';
      actions.style.cssText = 'margin-top:18px;display:flex;flex-direction:column;align-items:flex-start;gap:12px';
      root.appendChild(actions);
    }
    actions.appendChild(statusBox);
    if (submit) actions.appendChild(submit);
  }

  function status(message, kind) {
    const box = document.getElementById(STATUS_ID);
    if (!box) return;
    box.className = `show ${kind}`;
    box.textContent = message;
  }

  function valueOf(el) { return normalize(el?.value); }

  function cleanDate(value) {
    const v = normalize(value);
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  }
  function collect(root) {
    const propertyData = {};
    root.querySelectorAll('#apai-property-details input,#apai-property-details select').forEach(el => { propertyData[el.name] = normalize(el.value); });
    const f = findExistingFields(root);
    return {
      office_job_id: uid(),
      customer_name: valueOf(f.name),
      phone: valueOf(f.phone),
      email: valueOf(f.email),
      property_address: valueOf(f.address),
      service: valueOf(f.service),
      scheduled_date: cleanDate(valueOf(f.date)),
      scheduled_time: valueOf(f.time) || null,
      status: 'New Lead',
      customer_concerns: valueOf(f.details),
      office_notes: '',
      price: null,
      property_data: propertyData,
      source: 'Front Office',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
  }
  function validate(data) {
    const missing = [];
    if (!data.customer_name) missing.push('Name');
    if (!data.phone) missing.push('Phone');
    if (!data.email) missing.push('Email');
    if (!data.property_address) missing.push('Property Address');
    if (!data.service) missing.push('Inspection Type');
    return missing;
  }

  function saveLocal(data) {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    list.unshift(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
    localStorage.setItem('apai_last_front_office_request', JSON.stringify(data));
  }

  async function saveCloud(data) {
    const SUPABASE_URL = 'https://vldwvrwyhltfawmmzgfx.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bhmmYzNxdhEXk8AbFmIwsQ_H5Y_hQoF';
    const response = await fetch(`${SUPABASE_URL}/rest/v1/apai_jobs`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(data)
    });
    if (!response.ok) {
      const raw = await response.text();
      let detail = raw;
      try {
        const parsed = raw ? JSON.parse(raw) : {};
        detail = parsed.message || parsed.error_description || parsed.hint || raw;
      } catch (_) {}
      throw new Error(detail || `Request failed (${response.status})`);
    }
    return { cloud: true };
  }
  function disableLegacyMailto(root) {
    root.querySelectorAll('a[href^="mailto:"]').forEach(a => {
      if (/inspection|request|schedule/i.test(`${a.textContent} ${a.getAttribute('href')}`)) a.removeAttribute('href');
    });
  }

  async function handleSubmit(event, root) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    const data = collect(root);
    const missing = validate(data);
    if (missing.length) {
      status(`Please complete: ${missing.join(', ')}.`, 'err');
      return false;
    }
    status('Submitting your inspection request…', 'busy');
    const button = [...root.querySelectorAll('button,input[type="submit"]')].find((b) => /submit inspection request/i.test(b.value || b.textContent || ''));
    if (button) button.disabled = true;
    try {
      await saveCloud(data);
      saveLocal(data);
      window.dispatchEvent(new CustomEvent('apai:front-office-request', { detail: data }));
      status('Inspection Request Received ✓ Thank you for choosing American Property Adjusting & Inspection. Our team will review your information and contact you to confirm scheduling.', 'ok');
      if (root.tagName === 'FORM') root.reset();
    } catch (error) {
      console.error('APAI cloud intake failed:', error);
      localStorage.setItem('apai_last_failed_front_office_request', JSON.stringify(data));
      status(`We couldn't submit your request. ${error.message || 'Please try again or call APAI.'}`, 'err');
    } finally {
      if (button) button.disabled = false;
    }
    return false;
  }
  function init() {
    injectStyles();
    const root = findRequestForm();
    if (!root) return;
    injectPropertyFields(root);
    disableLegacyMailto(root);

    // Capture phase intentionally prevents the legacy mailto submit handler.
    root.addEventListener('submit', (e) => handleSubmit(e, root), true);
    const submit = [...root.querySelectorAll('button,input[type="submit"]')].find((b) => /submit inspection request/i.test(b.value || b.textContent || ''));
    if (submit) submit.addEventListener('click', (e) => {
      if (submit.form) return; // the capture submit handler will run
      handleSubmit(e, root);
    }, true);

    // Give existing controls stable pipeline names without changing the visual form.
    const f = findExistingFields(root);
    const stableNames = { name:'customer_name', phone:'phone', email:'email', address:'property_address', service:'service', date:'scheduled_date', time:'scheduled_time', details:'customer_concerns' };
    Object.entries(stableNames).forEach(([key, fieldName]) => { if (f[key] && !f[key].name) f[key].name = fieldName; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
