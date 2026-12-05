/* APAI Inspect v18.1 - APAI Intelligence live-backend bridge */
(() => {
  'use strict';

  const DEFAULT_SERVICE = 'https://apai-ffsx.onrender.com';
  const SERVICE_KEY = 'apai_ai_service_url';
  const CALLSIGN_KEY = 'apai_agent_callsign';
  const WAKE_KEY = 'apai_agent_wake_enabled';
  const VOICE_KEY = 'apai_agent_voice_enabled';
  const originalFetch = window.fetch.bind(window);

  const state = {
    serviceUrl: normalize(localStorage.getItem(SERVICE_KEY) || DEFAULT_SERVICE),
    connected: false,
    connecting: false,
    lastError: '',
    launcher: null,
    panel: null,
    recognition: null,
    callSign: localStorage.getItem(CALLSIGN_KEY) || 'Watson'
  };

  function normalize(value) {
    return String(value || '').trim().replace(/\/+$/, '');
  }

  function apiUrl(path) {
    return `${state.serviceUrl}${path.startsWith('/') ? path : '/' + path}`;
  }

  // Route every existing relative /api/* request in APAI Inspect to the secure Render service.
  window.fetch = function(input, init) {
    try {
      if (typeof input === 'string' && input.startsWith('/api/')) {
        return originalFetch(apiUrl(input), init);
      }
      if (input instanceof Request) {
        const u = new URL(input.url, location.href);
        if (u.origin === location.origin && u.pathname.startsWith('/api/')) {
          return originalFetch(new Request(apiUrl(u.pathname + u.search), input), init);
        }
      }
    } catch (_) {}
    return originalFetch(input, init);
  };

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  function getCallSign() {
    const fromDb = window.db?.settings?.agentCallSign;
    state.callSign = String(fromDb || localStorage.getItem(CALLSIGN_KEY) || state.callSign || 'Watson').trim() || 'Watson';
    return state.callSign;
  }

  function currentContext() {
    let job = null, room = null;
    try { job = typeof window.cur === 'function' ? window.cur() : null; } catch (_) {}
    try { room = job?.rooms?.find(r => r.id === window.activeRoom) || null; } catch (_) {}
    const readinessItems = (() => {
      try { return job && typeof window.readiness === 'function' ? window.readiness(job) : []; } catch (_) { return []; }
    })();
    return {
      app: 'APAI Inspect',
      page: document.querySelector('.panel.on')?.id || 'unknown',
      project: job ? {
        id: job.id, address: job.address, client: job.client, type: job.type, date: job.date,
        status: job.status, areaCount: job.rooms?.length || 0, findingCount: job.findings?.length || 0,
        mediaCount: job.media?.length || 0,
        findings: (job.findings || []).slice(-30).map(f => ({room:f.room, component:f.component, level:f.level, title:f.title, location:f.location, narrative:f.narrative, recommendation:f.recommendation})),
        readiness: readinessItems.slice(0, 80)
      } : null,
      currentArea: room ? {id:room.id, name:room.name, type:room.type, notes:room.notes, items:room.items} : null
    };
  }

  async function healthCheck({silent=false} = {}) {
      if (localStorage.getItem('apai_watson_remote_enabled') === '0') { state.connected=false; setStatus('Local mode ready', 'offline'); refreshLauncher(); return false; }
    if (state.connecting) return state.connected;
    state.connecting = true;
    setStatus('Connecting…', 'connecting');
    try {
      const res = await originalFetch(apiUrl('/health'), {method:'GET', cache:'no-store'});
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      state.connected = true;
      state.lastError = '';
      setStatus('Full Intelligence connected', 'connected');
      refreshLauncher();
      return true;
    } catch (err) {
      state.connected = false;
      state.lastError = err?.message || 'Connection failed';
      setStatus('Local mode ready', 'offline');
      refreshLauncher();
      if (!silent) addMessage(`${getCallSign()} could not reach APAI Intelligence. Inspection work remains available locally.`, 'agent');
      return false;
    } finally {
      state.connecting = false;
    }
  }

  function localAnswer(text) {
    const q = String(text || '').toLowerCase();
    const ctx = currentContext();
    const job = ctx.project;
    if (/what.*missing|incomplete|left to do|not complete/.test(q)) {
      if (!job) return 'Open an inspection first and I can review what is incomplete.';
      const items = job.readiness || [];
      return items.length ? `I found ${items.length} item${items.length === 1 ? '' : 's'} needing attention. ${items.slice(0,6).join(' • ')}${items.length > 6 ? ' • Open Nothing Gets Missed for the rest.' : ''}` : 'I do not see any current readiness issues in this inspection.';
    }
    if (/summar/.test(q) && job) return `${job.address || 'Current inspection'} has ${job.areaCount} area${job.areaCount===1?'':'s'}, ${job.findingCount} finding${job.findingCount===1?'':'s'}, and ${job.mediaCount} media item${job.mediaCount===1?'':'s'}.`;
    if (/why.*complete|can.?t.*complete/.test(q) && ctx.currentArea) {
      const list = (job?.readiness || []).filter(x => String(x).startsWith(ctx.currentArea.name + ':'));
      return list.length ? list.slice(0,8).join(' • ') : 'I do not see a recorded readiness reason for this area. Review its checklist statuses and linked required issues.';
    }
    if (/open.*setting|go.*setting/.test(q)) { try { window.go?.('settings'); } catch (_) {} return 'Opening Settings.'; }
    if (/open.*report|report preview/.test(q)) { try { window.previewReport?.(); } catch (_) {} return 'Opening the report preview.'; }
    if (/add.*bedroom/.test(q)) return 'I can help add a bedroom once Full Intelligence is connected. You can also use + I Just Walked Into… and choose Bedroom.';
    return 'I am in Local Mode. I can review completion/readiness, summarize the current inspection, and help with basic app navigation. Reconnect Full Intelligence for deeper questions, photo analysis, and assisted field actions.';
  }

  async function askAgent(text) {
    const message = String(text || '').trim();
    if (!message) return;
    addMessage(message, 'user');
    const input = document.getElementById('apai-agent-input'); if (input) input.value = '';
    if (!state.connected) await healthCheck({silent:true});
    if (!state.connected) { addMessage(localAnswer(message), 'agent'); return; }
    setStatus(`${getCallSign()} is thinking…`, 'connecting');
    try {
      const res = await originalFetch(apiUrl('/api/agent'), {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({message, callSign:getCallSign(), context:currentContext()})
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      const answer = data.answer || data.message || data.text || data.output_text || data.response || 'I received the request, but the service returned no readable answer.';
      addMessage(answer, 'agent');
      setStatus('Full Intelligence connected', 'connected');
    } catch (err) {
      state.connected = false;
      setStatus('Local mode ready', 'offline');
      addMessage(`The live intelligence service did not answer. ${localAnswer(message)}`, 'agent');
    }
  }

  function setStatus(text, mode) {
    document.querySelectorAll('[data-apai-agent-status]').forEach(el => {
      el.textContent = text;
      el.dataset.mode = mode || '';
    });
    const settingsStatus = document.getElementById('apai-ai-connection-status');
    if (settingsStatus) settingsStatus.textContent = text;
  }

  function addMessage(text, who='agent') {
    const log = document.getElementById('apai-agent-log');
    if (!log) return;
    const row = document.createElement('div');
    row.className = `apai-agent-msg ${who}`;
    row.innerHTML = who === 'agent' ? `<b>${esc(getCallSign())}</b><div>${esc(text)}</div>` : `<b>You</b><div>${esc(text)}</div>`;
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function ensureStyles() {
    if (document.getElementById('apai-agent-live-style')) return;
    const style = document.createElement('style');
    style.id = 'apai-agent-live-style';
    style.textContent = `
      #apaiAgentLauncher{position:fixed;right:max(14px,env(safe-area-inset-right));bottom:calc(18px + env(safe-area-inset-bottom));z-index:2147483000;border:1px solid #6ad4ff;color:#fff;background:linear-gradient(145deg,#1aa8f2,#0b4778);border-radius:999px;padding:12px 17px;min-height:50px;font-weight:900;box-shadow:inset 1px 1px 0 #ffffff55,0 0 24px #21a5ff77,0 10px 26px #000a;cursor:pointer;touch-action:manipulation}
      #apaiAgentLauncher.connected{border-color:#6ff2bd;box-shadow:inset 1px 1px 0 #ffffff55,0 0 22px #34d39966,0 10px 26px #000a}
      #apaiAgentPanel{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:calc(78px + env(safe-area-inset-bottom));width:min(420px,calc(100vw - 24px));max-height:min(72vh,640px);z-index:2147483001;display:none;flex-direction:column;overflow:hidden;border:1px solid #54c8ff55;border-radius:22px;background:linear-gradient(180deg,#101b29,#070c13);color:#eef7ff;box-shadow:0 24px 70px #000d,0 0 30px #149cff22}
      #apaiAgentPanel.open{display:flex}.apai-agent-head{display:flex;gap:9px;align-items:center;padding:13px 14px;border-bottom:1px solid #ffffff12}.apai-agent-head .grow{flex:1}.apai-agent-status{font-size:11px;color:#8fc8e8}.apai-agent-status[data-mode="connected"]{color:#78efbc}.apai-agent-log{padding:12px;overflow:auto;min-height:150px;max-height:360px}.apai-agent-msg{margin:8px 0;padding:9px 11px;border-radius:14px;background:#142436}.apai-agent-msg.user{margin-left:36px;background:#123c5a}.apai-agent-msg.agent{margin-right:24px}.apai-agent-msg b{font-size:11px;color:#64ceff}.apai-agent-msg div{margin-top:3px;line-height:1.35}.apai-agent-compose{padding:10px;border-top:1px solid #ffffff12;display:grid;grid-template-columns:auto 1fr auto;gap:7px}.apai-agent-compose input{min-width:0;background:#09121d;color:#fff;border:1px solid #35516c;border-radius:13px;padding:10px}.apai-agent-mini{border:1px solid #31526f;border-radius:12px;background:#132438;color:#dff5ff;padding:8px 10px;font-weight:800}.apai-agent-setup{padding:8px 12px 12px;display:flex;gap:7px}.apai-agent-setup button{flex:1}.apai-live-settings{margin-top:12px;border:1px solid #3a566f;border-radius:16px;padding:12px;background:#0d1723}.apai-live-settings input{width:100%;padding:10px;border-radius:12px;border:1px solid #35516c;background:#09121d;color:#fff;margin:5px 0 9px}
      @media(max-width:600px){#apaiAgentPanel{left:8px;right:8px;width:auto;bottom:calc(76px + env(safe-area-inset-bottom));max-height:70vh}#apaiAgentLauncher{right:12px;bottom:calc(14px + env(safe-area-inset-bottom))}}
    `;
    document.head.appendChild(style);
  }

  function ensurePanel() {
    ensureStyles();
    let panel = document.getElementById('apaiAgentPanel');
    if (!panel) {
      panel = document.createElement('section'); panel.id = 'apaiAgentPanel';
      panel.innerHTML = `
        <div class="apai-agent-head"><div class="grow"><b id="apai-agent-name">${esc(getCallSign())}</b><div class="apai-agent-status" data-apai-agent-status>Checking intelligence…</div></div><button class="apai-agent-mini" id="apai-agent-close">Close</button></div>
        <div class="apai-agent-log" id="apai-agent-log"><div class="apai-agent-msg agent"><b>${esc(getCallSign())}</b><div>Ready to help with this inspection.</div></div></div>
        <div class="apai-agent-compose"><button class="apai-agent-mini" id="apai-agent-talk">Talk</button><input id="apai-agent-input" placeholder="Ask ${esc(getCallSign())}…" autocomplete="off"><button class="apai-agent-mini" id="apai-agent-send">Send</button></div>
        <div class="apai-agent-setup"><button class="apai-agent-mini" id="apai-agent-reconnect">Reconnect Intelligence</button><button class="apai-agent-mini" id="apai-agent-settings">Settings</button></div>`;
      document.body.appendChild(panel);
      panel.querySelector('#apai-agent-close').onclick = () => panel.classList.remove('open');
      panel.querySelector('#apai-agent-send').onclick = () => askAgent(panel.querySelector('#apai-agent-input').value);
      panel.querySelector('#apai-agent-input').addEventListener('keydown', e => { if (e.key === 'Enter') askAgent(e.target.value); });
      panel.querySelector('#apai-agent-reconnect').onclick = async () => { const ok = await healthCheck(); addMessage(ok ? 'Full APAI Intelligence is connected.' : 'I could not reach the configured intelligence service.', 'agent'); };
      panel.querySelector('#apai-agent-settings').onclick = () => { try { window.go?.('settings'); } catch (_) {} panel.classList.remove('open'); };
      panel.querySelector('#apai-agent-talk').onclick = startTalk;
    }
    state.panel = panel;
    return panel;
  }

  function openPanel() {
    const panel = ensurePanel();
    document.getElementById('apai-agent-name').textContent = getCallSign();
    document.getElementById('apai-agent-input').placeholder = `Ask ${getCallSign()}…`;
    panel.classList.add('open');
    setTimeout(() => document.getElementById('apai-agent-input')?.focus(), 60);
    healthCheck({silent:true});
  }

  function ensureLauncher() {
    ensureStyles();
    let launcher = document.getElementById('apaiAgentLauncher');
    if (!launcher) {
      launcher = document.createElement('button');
      launcher.id = 'apaiAgentLauncher';
      launcher.type = 'button';
      document.body.appendChild(launcher);
    }
    launcher.textContent = `Ask ${getCallSign()}`;
    launcher.classList.toggle('connected', state.connected);
    launcher.onclick = openPanel;
    launcher.ontouchend = e => { e.preventDefault(); openPanel(); };
    launcher.setAttribute('aria-label', `Ask ${getCallSign()}`);
    state.launcher = launcher;
    return launcher;
  }

  function refreshLauncher() { if (state.launcher) { state.launcher.textContent = `Ask ${getCallSign()}`; state.launcher.classList.toggle('connected', state.connected); } }

  function startTalk() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { addMessage('Voice recognition is not available in this browser. Use the keyboard microphone or type your question.', 'agent'); return; }
    try { state.recognition?.abort(); } catch (_) {}
    const rec = new SR(); state.recognition = rec; rec.lang = 'en-US'; rec.interimResults = false; rec.continuous = false;
    const btn = document.getElementById('apai-agent-talk'); if (btn) btn.textContent = 'Listening…';
    rec.onresult = e => { const text = e.results?.[0]?.[0]?.transcript || ''; document.getElementById('apai-agent-input').value = text; askAgent(text); };
    rec.onerror = e => { if (!['aborted','no-speech'].includes(e.error)) addMessage(`Microphone issue: ${e.error}. You can type your request instead.`, 'agent'); };
    rec.onend = () => { if (btn) btn.textContent = 'Talk'; if (state.recognition === rec) state.recognition = null; };
    try { rec.start(); } catch (_) { if (btn) btn.textContent = 'Talk'; }
  }

  function injectSettings() {
    const settings = document.getElementById('settings'); if (!settings || document.getElementById('apai-live-settings')) return;
    const box = document.createElement('div'); box.id = 'apai-live-settings'; box.className = 'apai-live-settings';
    box.innerHTML = `<h2>APAI Intelligence</h2><div class="card"><div class="field"><label>Agent call sign</label><input id="apai-agent-callsign" value="${esc(getCallSign())}"></div><div class="field"><label>AI Service URL</label><input id="apai-ai-service-url" value="${esc(state.serviceUrl)}"></div><div id="apai-ai-connection-status" class="small muted">Checking connection…</div><div class="row" style="margin-top:9px"><button class="btn soft" id="apai-save-ai-settings">Save</button><button class="btn" id="apai-test-ai-connection">Test AI Connection</button><button class="btn dark" id="apai-grant-mic">Grant Microphone Access</button></div></div>`;
    settings.appendChild(box);
    box.querySelector('#apai-save-ai-settings').onclick = () => {
      state.serviceUrl = normalize(box.querySelector('#apai-ai-service-url').value || DEFAULT_SERVICE); localStorage.setItem(SERVICE_KEY, state.serviceUrl);
      state.callSign = box.querySelector('#apai-agent-callsign').value.trim() || 'Watson'; localStorage.setItem(CALLSIGN_KEY, state.callSign);
      if (window.db?.settings) { window.db.settings.agentCallSign = state.callSign; try { window.save?.(); } catch (_) {} }
      refreshLauncher(); ensurePanel(); document.getElementById('apai-agent-name').textContent = getCallSign(); healthCheck();
    };
    box.querySelector('#apai-test-ai-connection').onclick = () => healthCheck();
    box.querySelector('#apai-grant-mic').onclick = async () => {
      try { const stream = await navigator.mediaDevices.getUserMedia({audio:true}); stream.getTracks().forEach(t => t.stop()); addMessage('Microphone access is granted.', 'agent'); alert('Microphone access granted.'); }
      catch (e) { alert('Microphone access was not granted. Check Safari/browser site permissions for this website.'); }
    };
  }

  // Public compatibility API used by existing APAI Inspect code.
  window.InspectAI = Object.assign(window.InspectAI || {}, {
    serviceUrl: () => state.serviceUrl,
    setServiceUrl(value) { state.serviceUrl = normalize(value || DEFAULT_SERVICE); localStorage.setItem(SERVICE_KEY, state.serviceUrl); return healthCheck(); },
    healthCheck,
    reconnectIntelligence: () => healthCheck(),
    openAgent: openPanel,
    ask: askAgent,
    retryQueue() { try { window.queueAllPendingAI?.(); } catch (_) {} }
  });

  function boot() {
    ensureLauncher(); ensurePanel(); injectSettings(); healthCheck({silent:true});
    // Recreate app-shell controls if a legacy renderer removes them.
    const observer = new MutationObserver(() => { if (!document.getElementById('apaiAgentLauncher')) ensureLauncher(); if (!document.getElementById('apaiAgentPanel')) ensurePanel(); injectSettings(); });
    observer.observe(document.documentElement, {childList:true, subtree:true});
    window.addEventListener('online', () => healthCheck({silent:true}));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once:true}); else boot();
})();
