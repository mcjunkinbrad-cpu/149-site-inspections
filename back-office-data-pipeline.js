/* APAI Back Office Data Pipeline v1.2 - connected + freeze-safe
   Front Office -> Back Office -> Inspection App
   Designed for the current APAI back-office.html globals.
*/
(() => {
  'use strict';

  if (window.__APAI_BACKOFFICE_PIPELINE_V12__) return;
  window.__APAI_BACKOFFICE_PIPELINE_V12__ = true;

  const PIPELINE_TABLE = 'apai_jobs';
  const HANDOFF_KEY = 'apai_office_inspection_handoffs_v1';
  const FETCH_TIMEOUT_MS = 12000;
  let loading = false;
  let intakeJobs = [];
  let selectedIntake = null;

  const html = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);

  const getGlobal = name => window[name];
  const getToken = () => getGlobal('token') || sessionStorage.getItem('apai_supabase_token') || '';
  const getSupabaseUrl = () => getGlobal('SUPABASE_URL') || 'https://vldwvrwyhltfawmmzgfx.supabase.co';
  const getSupabaseKey = () => getGlobal('SUPABASE_KEY') || 'sb_publishable_bhmmYzNxdhEXk8AbFmIwsQ_H5Y_hQoF';

  function withTimeout(ms = FETCH_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    return { controller, clear: () => clearTimeout(timer) };
  }

  async function api(path, options = {}) {
    const token = getToken();
    if (!token) throw new Error('Sign in to the Back Office before loading Front Office requests.');
    const key = getSupabaseKey();
    if (!key) throw new Error('Supabase connection is not configured.');
    const timeout = withTimeout();
    try {
      const response = await fetch(getSupabaseUrl() + path, {
        ...options,
        signal: timeout.controller.signal,
        headers: {
          apikey: key,
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
          Prefer: options.prefer || 'return=representation',
          ...(options.headers || {})
        }
      });
      const text = await response.text();
      let body = null;
      try { body = text ? JSON.parse(text) : null; } catch { body = text; }
      if (!response.ok) {
        const message = body?.message || body?.error_description || body?.hint || `Request failed (${response.status})`;
        throw new Error(message);
      }
      return body;
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('The request timed out. Try Refresh again.');
      throw error;
    } finally {
      timeout.clear();
    }
  }

  function ensureStyles() {
    if (document.getElementById('apaiPipelineStyles')) return;
    const style = document.createElement('style');
    style.id = 'apaiPipelineStyles';
    style.textContent = `
      .apai-pipeline-wrap{margin-bottom:16px}
      .apai-pipeline-head{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
      .apai-pipeline-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
      .apai-intake-card{border:1px solid #35b5ff44;border-radius:15px;padding:14px;background:#081521;box-shadow:inset 1px 1px #ffffff0b}
      .apai-intake-card h3{margin:0 0 5px}.apai-intake-meta{color:#9bb0c5;font-size:13px;margin:3px 0}
      .apai-intake-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
      .apai-intake-badge{display:inline-block;padding:4px 8px;border-radius:99px;background:#17324b;color:#65c8ff;font-size:11px;font-weight:900}
      .apai-pipeline-status{margin-top:10px;color:#b9e5ff}.apai-pipeline-error{color:#ff9aa5}
      .apai-review-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.apai-review-grid .full{grid-column:1/-1}
      @media(max-width:700px){.apai-pipeline-grid,.apai-review-grid{grid-template-columns:1fr}.apai-review-grid .full{grid-column:auto}}
    `;
    document.head.appendChild(style);
  }

  function ensurePipelinePanel() {
    const leadsPage = document.getElementById('leads');
    if (!leadsPage) return null;
    let wrap = document.getElementById('apaiFrontOfficePipeline');
    if (wrap) return wrap;
    wrap = document.createElement('section');
    wrap.id = 'apaiFrontOfficePipeline';
    wrap.className = 'card apai-pipeline-wrap';
    wrap.innerHTML = `
      <div class="apai-pipeline-head">
        <div>
          <div class="label">Unified Intake</div>
          <h2 style="margin:4px 0">Front Office Pipeline</h2>
          <div class="muted">Review customer requests, verify property details, and create the field inspection handoff.</div>
        </div>
        <button type="button" class="btn" id="apaiPipelineRefresh">Refresh Requests</button>
      </div>
      <div id="apaiPipelineStatus" class="apai-pipeline-status">Open Lead Inbox or select Refresh Requests.</div>
      <div id="apaiPipelineGrid" class="apai-pipeline-grid"></div>`;
    const head = leadsPage.querySelector('.head');
    if (head) head.insertAdjacentElement('afterend', wrap); else leadsPage.prepend(wrap);
    wrap.querySelector('#apaiPipelineRefresh').addEventListener('click', () => loadPipeline(true));
    return wrap;
  }

  function renderPipeline(message = '') {
    const wrap = ensurePipelinePanel();
    if (!wrap) return;
    const status = wrap.querySelector('#apaiPipelineStatus');
    const grid = wrap.querySelector('#apaiPipelineGrid');
    if (message) status.textContent = message;
    const open = intakeJobs.filter(j => !['Inspection Created', 'Cancelled'].includes(j.status));
    if (!open.length) {
      grid.innerHTML = '<div class="muted">No Front Office requests are waiting for review.</div>';
      return;
    }
    grid.innerHTML = open.map(j => {
      const p = j.property_data || {};
      return `<article class="apai-intake-card">
        <span class="apai-intake-badge">${html(j.status || 'New Lead')}</span>
        <h3>${html(j.customer_name || 'Customer')}</h3>
        <div class="apai-intake-meta">${html(j.phone || '')}${j.email ? ' · ' + html(j.email) : ''}</div>
        <div><b>${html(j.service || 'Inspection Request')}</b></div>
        <div class="apai-intake-meta">${html(j.property_address || 'Address pending')}</div>
        <div class="apai-intake-meta">${html([p.bedrooms && p.bedrooms + ' bed', p.bathrooms && p.bathrooms + ' bath', p.stories && p.stories + ' stories'].filter(Boolean).join(' · '))}</div>
        <div class="apai-intake-actions">
          <button type="button" class="btn primary" data-review-intake="${html(j.id)}">Review / Create Job</button>
        </div>
      </article>`;
    }).join('');
  }

  async function loadPipeline(force = false) {
    if (loading) return;
    const wrap = ensurePipelinePanel();
    if (!wrap) return;
    const status = wrap.querySelector('#apaiPipelineStatus');
    if (!getToken()) {
      status.textContent = 'Sign in to load Front Office requests.';
      return;
    }
    if (!force && intakeJobs.length) { renderPipeline(`${intakeJobs.length} request(s) loaded.`); return; }
    loading = true;
    status.classList.remove('apai-pipeline-error');
    status.textContent = 'Loading Front Office requests...';
    try {
      intakeJobs = await api(`/rest/v1/${PIPELINE_TABLE}?select=*&order=created_at.desc`);
      renderPipeline(`${intakeJobs.length} request(s) loaded.`);
    } catch (error) {
      status.classList.add('apai-pipeline-error');
      status.textContent = `Pipeline unavailable: ${error.message}`;
    } finally {
      loading = false;
    }
  }

  function ensureReviewModal() {
    let modal = document.getElementById('apaiPipelineReviewModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'apaiPipelineReviewModal';
    modal.className = 'modal';
    modal.innerHTML = `<div class="dialog">
      <div class="dialogtop"><div><div class="label">Front Office Pipeline</div><h2 style="margin:4px 0">Review & Create Job</h2></div><button type="button" class="close" id="apaiPipelineClose">×</button></div>
      <form id="apaiPipelineReviewForm" class="apai-review-grid">
        <div class="field"><label>Customer</label><input name="name" required></div>
        <div class="field"><label>Phone</label><input name="phone" required></div>
        <div class="field"><label>Email</label><input name="email" type="email" required></div>
        <div class="field"><label>Service</label><input name="type" required></div>
        <div class="field full"><label>Property Address</label><input name="address" required></div>
        <div class="field"><label>Date</label><input name="date" type="date"></div>
        <div class="field"><label>Time</label><input name="time" type="time"></div>
        <div class="field"><label>Price</label><input name="price" type="number" min="0" step="0.01"></div>
        <div class="field"><label>Assigned Inspector</label><input name="inspector"></div>
        <div class="field"><label>Bedrooms</label><input name="bedrooms"></div>
        <div class="field"><label>Bathrooms</label><input name="bathrooms"></div>
        <div class="field"><label>Stories</label><input name="stories"></div>
        <div class="field"><label>Approx. Square Footage</label><input name="squareFootage"></div>
        <div class="field"><label>Year Built</label><input name="yearBuilt"></div>
        <div class="field"><label>Garage / Carport</label><input name="garage"></div>
        <div class="field"><label>Attic</label><input name="attic"></div>
        <div class="field"><label>Crawlspace</label><input name="crawlspace"></div>
        <div class="field"><label>Basement</label><input name="basement"></div>
        <div class="field"><label>Occupancy</label><input name="occupancy"></div>
        <div class="field"><label>Utilities</label><input name="utilities"></div>
        <div class="field full"><label>Customer Concerns</label><textarea name="concerns" rows="3"></textarea></div>
        <div class="field full"><label>Office Notes</label><textarea name="notes" rows="3"></textarea></div>
        <div id="apaiPipelineReviewStatus" class="full muted"></div>
        <div class="actions full"><button type="button" class="btn" id="apaiPipelineCancel">Cancel</button><button type="submit" class="btn primary">Create Job & Inspection Handoff</button></div>
      </form>
    </div>`;
    document.body.appendChild(modal);
    modal.querySelector('#apaiPipelineClose').addEventListener('click', closeReview);
    modal.querySelector('#apaiPipelineCancel').addEventListener('click', closeReview);
    modal.querySelector('#apaiPipelineReviewForm').addEventListener('submit', createVerifiedJob);
    return modal;
  }

  function openReview(id) {
    selectedIntake = intakeJobs.find(j => String(j.id) === String(id));
    if (!selectedIntake) return;
    const modal = ensureReviewModal();
    const form = modal.querySelector('form');
    const p = selectedIntake.property_data || {};
    const values = {
      name: selectedIntake.customer_name, phone: selectedIntake.phone, email: selectedIntake.email,
      type: selectedIntake.service, address: selectedIntake.property_address,
      date: selectedIntake.scheduled_date, time: selectedIntake.scheduled_time,
      price: selectedIntake.price, inspector: p.assigned_inspector,
      bedrooms: p.bedrooms, bathrooms: p.bathrooms, stories: p.stories,
      squareFootage: p.square_footage || p.squareFootage, yearBuilt: p.year_built || p.yearBuilt,
      garage: p.garage, attic: p.attic, crawlspace: p.crawlspace, basement: p.basement,
      occupancy: p.occupancy, utilities: p.utilities,
      concerns: selectedIntake.customer_concerns, notes: selectedIntake.office_notes
    };
    Object.entries(values).forEach(([name, value]) => { if (form.elements[name]) form.elements[name].value = value ?? ''; });
    modal.querySelector('#apaiPipelineReviewStatus').textContent = `Office Job ID: ${selectedIntake.office_job_id}`;
    modal.classList.add('open');
  }

  function closeReview() {
    document.getElementById('apaiPipelineReviewModal')?.classList.remove('open');
    selectedIntake = null;
  }

  function saveHandoff(job) {
    const list = JSON.parse(localStorage.getItem(HANDOFF_KEY) || '[]');
    const handoff = {
      officeJobId: job.office_job_id,
      createdAt: new Date().toISOString(),
      customer: { name: job.customer_name, phone: job.phone, email: job.email },
      property: { address: job.property_address, ...(job.property_data || {}) },
      inspection: {
        type: job.service, date: job.scheduled_date, time: job.scheduled_time,
        price: job.price, status: 'Scheduled', officeNotes: job.office_notes,
        customerConcerns: job.customer_concerns
      }
    };
    const next = list.filter(x => x.officeJobId !== handoff.officeJobId);
    next.push(handoff);
    localStorage.setItem(HANDOFF_KEY, JSON.stringify(next));
  }

  async function createVerifiedJob(event) {
    event.preventDefault();
    if (!selectedIntake) return;
    const form = event.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    const statusEl = document.getElementById('apaiPipelineReviewStatus');
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    statusEl.textContent = 'Creating verified job and inspection handoff...';
    const propertyData = {
      bedrooms: f.bedrooms || '', bathrooms: f.bathrooms || '', stories: f.stories || '',
      square_footage: f.squareFootage || '', year_built: f.yearBuilt || '', garage: f.garage || '',
      attic: f.attic || '', crawlspace: f.crawlspace || '', basement: f.basement || '',
      occupancy: f.occupancy || '', utilities: f.utilities || '', assigned_inspector: f.inspector || '',
      source: 'Office Verified', verified_at: new Date().toISOString()
    };
    const cloudPatch = {
      customer_name: f.name, phone: f.phone, email: f.email, property_address: f.address,
      service: f.type, scheduled_date: f.date || null, scheduled_time: f.time || null,
      price: f.price ? Number(f.price) : null, status: 'Inspection Created',
      office_notes: f.notes || '', customer_concerns: f.concerns || '',
      property_data: propertyData, updated_at: new Date().toISOString()
    };
    try {
      const updated = await api(`/rest/v1/${PIPELINE_TABLE}?id=eq.${encodeURIComponent(selectedIntake.id)}`, {
        method: 'PATCH', body: JSON.stringify(cloudPatch)
      });
      const finalJob = { ...selectedIntake, ...cloudPatch, ...(Array.isArray(updated) && updated[0] ? updated[0] : {}) };
      saveHandoff(finalJob);

      // Add to the existing Back Office local job system once, without overriding its handlers.
      const backOfficeData = getGlobal('data');
      if (backOfficeData?.jobs && !backOfficeData.jobs.some(j => j.officeJobId === finalJob.office_job_id)) {
        backOfficeData.jobs.push({
          id: (getGlobal('uid')?.() || Date.now().toString(36)), officeJobId: finalJob.office_job_id,
          name: f.name, phone: f.phone, email: f.email, type: f.type, address: f.address,
          date: f.date || '', time: f.time || '', price: f.price || '', status: 'Scheduled',
          notes: [f.concerns && `Customer concerns: ${f.concerns}`, f.notes].filter(Boolean).join('\n'),
          propertyData, created: new Date().toISOString(), source: 'Front Office Pipeline'
        });
        if (typeof getGlobal('save') === 'function') getGlobal('save')();
      }
      intakeJobs = intakeJobs.map(j => j.id === selectedIntake.id ? finalJob : j);
      statusEl.textContent = 'Job created and inspection handoff is ready.';
      setTimeout(() => { closeReview(); renderPipeline(`${intakeJobs.length} request(s) loaded.`); }, 700);
    } catch (error) {
      statusEl.textContent = `Could not create job: ${error.message}`;
    } finally {
      submit.disabled = false;
    }
  }

  function init() {
    ensureStyles();
    ensurePipelinePanel();
    ensureReviewModal();

    document.addEventListener('click', event => {
      const review = event.target.closest('[data-review-intake]');
      if (review) { event.preventDefault(); openReview(review.dataset.reviewIntake); return; }
      const nav = event.target.closest('.navbtn[data-page="leads"]');
      if (nav) setTimeout(() => loadPipeline(false), 0);
    });

    // Load only after a real authenticated session is present. No polling, observer, or render loop.
    if (getToken()) setTimeout(() => loadPipeline(false), 250);
    window.APAIPipeline = { refresh: () => loadPipeline(true) };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
