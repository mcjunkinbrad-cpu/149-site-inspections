/* APAI Front Office field-mapping hotfix v1.0
   Loads after front-office-data-pipeline.js.
   Corrects exact field identity without replacing the verified Supabase connection logic.
*/
(() => {
  'use strict';
  if (window.__APAI_FRONT_FIELD_MAP_FIX_V1__) return;
  window.__APAI_FRONT_FIELD_MAP_FIX_V1__ = true;

  const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const controls = () => [...document.querySelectorAll('input, select, textarea')]
    .filter((el) => !el.closest('#apai-property-details'));

  function ownLabelText(el) {
    const candidates = [];
    if (el.id) {
      try {
        const linked = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (linked) candidates.push(linked);
      } catch (_) {}
    }
    const enclosing = el.closest('label');
    if (enclosing) candidates.push(enclosing);
    const field = el.closest('.field,.form-field,.form-group,.input-group');
    if (field) candidates.push(field);

    for (const node of candidates) {
      const clone = node.cloneNode(true);
      clone.querySelectorAll('input,select,textarea,button').forEach((child) => child.remove());
      const value = norm(clone.textContent);
      if (value) return value;
    }
    return norm(`${el.getAttribute('aria-label') || ''} ${el.placeholder || ''}`);
  }

  function exactField(matchers, typeTest) {
    return controls().find((el) => {
      if (typeTest && !typeTest(el)) return false;
      const label = ownLabelText(el);
      return matchers.some((matcher) => matcher.test(label));
    }) || null;
  }

  function identify() {
    const all = controls();
    const byName = (names) => all.find((el) => names.includes(norm(el.name)) || names.includes(norm(el.id))) || null;

    return {
      name: byName(['customer_name','customer-name','full_name','full-name']) ||
        exactField([/^name\b/, /^full name\b/, /^customer name\b/, /^your name\b/], (el) => el.tagName === 'INPUT' && !['email','tel','date','time','number'].includes(el.type)),
      phone: byName(['phone','telephone']) ||
        exactField([/^phone\b/, /^telephone\b/], (el) => el.tagName === 'INPUT'),
      email: byName(['email']) ||
        all.find((el) => el.tagName === 'INPUT' && el.type === 'email') ||
        exactField([/^email\b/, /^e-mail\b/]),
      address: byName(['property_address','property-address','inspection_address','inspection-address']) ||
        exactField([/^property address\b/, /^inspection address\b/, /^address\b/]),
      service: byName(['service','inspection_type','inspection-type']) ||
        exactField([/^inspection type\b/, /^service type\b/], (el) => el.tagName === 'SELECT'),
      date: byName(['scheduled_date','scheduled-date','preferred_date','preferred-date']) ||
        all.find((el) => el.tagName === 'INPUT' && el.type === 'date') ||
        exactField([/^preferred date\b/, /^scheduled date\b/]),
      time: byName(['scheduled_time','scheduled-time','preferred_time','preferred-time']) ||
        all.find((el) => (el.tagName === 'INPUT' && el.type === 'time')) ||
        exactField([/^preferred time\b/, /^scheduled time\b/]),
      details: byName(['customer_concerns','customer-concerns','additional_details','additional-details']) ||
        exactField([/^additional details\b/, /^customer concerns\b/, /^concerns\b/], (el) => el.tagName === 'TEXTAREA')
    };
  }

  function isolateForLegacyMapper(el, key) {
    if (!el) return;
    const fieldContainer = el.closest('label,.field,.form-field,.form-group,.input-group') || el.parentElement;
    if (!fieldContainer || fieldContainer.dataset.apaiMapIsolated === 'true') return;
    const parent = fieldContainer.parentElement;
    if (!parent || parent.id === 'apai-property-details') return;

    const wrapper = document.createElement('div');
    wrapper.dataset.apaiMapIsolated = 'true';
    wrapper.dataset.apaiField = key;
    wrapper.style.display = 'contents';
    parent.insertBefore(wrapper, fieldContainer);
    wrapper.appendChild(fieldContainer);
  }

  function apply() {
    const fields = identify();
    const stable = {
      name: ['customer_name', 'apai-customer-name'],
      phone: ['phone', 'apai-phone'],
      email: ['email', 'apai-email'],
      address: ['property_address', 'apai-property-address'],
      service: ['service', 'apai-service'],
      date: ['scheduled_date', 'apai-scheduled-date'],
      time: ['scheduled_time', 'apai-scheduled-time'],
      details: ['customer_concerns', 'apai-customer-concerns']
    };

    Object.entries(stable).forEach(([key, [name, id]]) => {
      const el = fields[key];
      if (!el) return;
      el.name = name;
      el.id = id;
      el.dataset.apaiField = key;
      isolateForLegacyMapper(el, key);
    });

    // Ensure the date control stays a real ISO date input. Its displayed value may be localized,
    // but el.value will remain YYYY-MM-DD for PostgreSQL.
    if (fields.date && fields.date.tagName === 'INPUT') fields.date.type = 'date';

    const missing = Object.entries(fields).filter(([, el]) => !el).map(([key]) => key);
    if (missing.length) console.warn('APAI field-map hotfix could not identify:', missing.join(', '));
    else console.info('APAI field-map hotfix ready:', Object.fromEntries(Object.entries(fields).map(([k, el]) => [k, el.name])));
  }

  function init() {
    // The main pipeline injects Property Details and moves the submit button first.
    // Run after it has completed its synchronous initialization.
    setTimeout(apply, 0);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
