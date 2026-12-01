(() => {
  'use strict';
  const APP_URL = 'inspect-app/';
  const launch = () => window.open(APP_URL, '_blank', 'noopener');
  const addNav = () => {
    const nav = document.getElementById('nav');
    if (!nav || nav.querySelector('[data-inspectai-launch]')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.inspectaiLaunch = '1';
    b.innerHTML = '<b>⚡</b> &nbsp;InspectAI';
    b.addEventListener('click', launch);
    const inspection = nav.querySelector('[data-page="inspections"]');
    inspection ? inspection.replaceWith(b) : nav.appendChild(b);
  };
  const addDashboardCard = () => {
    const page = document.getElementById('today');
    if (!page || document.getElementById('inspectaiLaunchCard')) return;
    const card = document.createElement('div');
    card.id = 'inspectaiLaunchCard';
    card.className = 'card';
    card.style.cssText = 'margin-bottom:16px;background:linear-gradient(145deg,#102238,#07111d);color:#fff;border:1px solid #2bbcff55;box-shadow:0 12px 30px #0005,0 0 24px #18aaff22';
    card.innerHTML = '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><img src="inspect-app/icon-192.png" alt="InspectAI" style="width:72px;height:72px;border-radius:20px;box-shadow:0 0 22px #20baff66"><div style="flex:1;min-width:220px"><div style="font-size:12px;letter-spacing:.14em;color:#82d8ff;font-weight:900">FIELD INSPECTION SYSTEM</div><h2 style="margin:3px 0;color:#fff">InspectAI</h2><div style="color:#b9c9d8">Launch the live room-by-room inspection app for desktop or iPhone.</div></div><button id="launchInspectAI" class="btn primary" style="background:linear-gradient(145deg,#32baff,#0a6fb6);min-height:50px">Launch InspectAI →</button></div>';
    const head = page.querySelector('.head');
    head ? head.insertAdjacentElement('afterend', card) : page.prepend(card);
    card.querySelector('#launchInspectAI').addEventListener('click', launch);
  };
  const init = () => { addNav(); addDashboardCard(); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
  new MutationObserver(init).observe(document.documentElement,{childList:true,subtree:true});
})();
