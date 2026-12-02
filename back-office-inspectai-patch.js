(() => {
  'use strict';

  const APP_PATH = './inspect-app/';
  const STYLE_ID = 'inspectai-backoffice-integration-styles';

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .inspectai-launch-card {
        position: relative; overflow: hidden; border: 1px solid rgba(48,164,255,.62);
        border-radius: 22px; padding: 22px; margin: 18px 0;
        color: #f7fbff; background:
          radial-gradient(circle at 85% 15%, rgba(35,137,255,.25), transparent 34%),
          linear-gradient(145deg, #17263b 0%, #09121f 62%, #050a12 100%);
        box-shadow: inset 0 1px 0 rgba(255,255,255,.1), 0 18px 42px rgba(0,0,0,.4),
                    0 0 24px rgba(21,132,255,.18);
      }
      .inspectai-launch-card::before {
        content: ''; position: absolute; inset: 0; pointer-events: none;
        background: linear-gradient(115deg, rgba(255,255,255,.08), transparent 35%);
      }
      .inspectai-launch-grid { position: relative; display: grid; grid-template-columns: auto 1fr auto;
        gap: 16px; align-items: center; }
      .inspectai-launch-mark { width: 70px; height: 70px; display: grid; place-items: center;
        border-radius: 18px; font: 900 25px/1 system-ui, sans-serif; letter-spacing: -1px;
        color: #fff; background: linear-gradient(145deg,#132a46,#050b13);
        border: 1px solid #2899ff; box-shadow: inset 0 1px 0 rgba(255,255,255,.18),
        0 0 22px rgba(40,153,255,.45); }
      .inspectai-launch-mark span { color: #43b7ff; }
      .inspectai-launch-copy h2 { margin: 0 0 5px; font: 800 24px/1.1 system-ui, sans-serif; }
      .inspectai-launch-copy p { margin: 0; color: #b7c8dc; font: 500 14px/1.45 system-ui, sans-serif; }
      .inspectai-open-button { appearance: none; border: 1px solid #59bdff; border-radius: 15px;
        padding: 13px 18px; min-height: 48px; color: #fff; cursor: pointer;
        font: 800 14px/1 system-ui, sans-serif; background: linear-gradient(180deg,#168fff,#0861bd);
        box-shadow: inset 0 1px 0 rgba(255,255,255,.3), 0 10px 24px rgba(0,103,206,.34),
        0 0 18px rgba(44,159,255,.25); transition: filter .16s ease, box-shadow .16s ease;
      }
      .inspectai-open-button:hover, .inspectai-open-button:focus-visible { filter: brightness(1.16);
        box-shadow: inset 0 1px 0 rgba(255,255,255,.35), 0 12px 28px rgba(0,103,206,.42),
        0 0 26px rgba(44,159,255,.55); outline: 2px solid rgba(126,210,255,.8); outline-offset: 3px; }
      .inspectai-open-button:active { filter: brightness(.95); box-shadow: inset 0 3px 8px rgba(0,0,0,.35),
        0 0 16px rgba(44,159,255,.5); }
      .inspectai-nav-link { display: flex !important; align-items: center; gap: 9px; }
      .inspectai-nav-link::before { content: 'IA'; display: inline-grid; place-items: center;
        width: 25px; height: 25px; border-radius: 8px; color: #fff; font: 900 10px/1 system-ui;
        background: #0a70cf; border: 1px solid #4bb3ff; box-shadow: 0 0 12px rgba(38,151,255,.4); }
      @media (max-width: 720px) {
        .inspectai-launch-grid { grid-template-columns: auto 1fr; }
        .inspectai-open-button { grid-column: 1 / -1; width: 100%; }
        .inspectai-launch-mark { width: 58px; height: 58px; font-size: 21px; }
      }
    `;
    document.head.appendChild(style);
  }

  function openInspectAI() {
    window.location.assign(APP_PATH);
  }

  function makeCard() {
    const card = document.createElement('section');
    card.className = 'inspectai-launch-card';
    card.id = 'inspectai-launch-card';
    card.setAttribute('aria-label', 'InspectAI field inspection system');
    card.innerHTML = `
      <div class="inspectai-launch-grid">
        <div class="inspectai-launch-mark" aria-hidden="true">Inspect<span>AI</span></div>
        <div class="inspectai-launch-copy">
          <h2>InspectAI</h2>
          <p>Launch the staff-only field inspection system for projects, areas, issues, photos, GPS location, offline work, and report preview.</p>
        </div>
        <button class="inspectai-open-button" type="button">Launch InspectAI</button>
      </div>`;
    card.querySelector('button').addEventListener('click', openInspectAI);
    return card;
  }

  function findDashboardHost() {
    const selectors = [
      '[data-page="today"]', '#today', '#dashboard', '.dashboard', 'main', '[role="main"]'
    ];
    for (const selector of selectors) {
      const node = document.querySelector(selector);
      if (node) return node;
    }
    return document.body;
  }

  function addDashboardCard() {
    if (document.getElementById('inspectai-launch-card')) return;
    const host = findDashboardHost();
    const card = makeCard();
    const firstHeading = host.querySelector('h1, h2');
    if (firstHeading && firstHeading.parentNode === host) {
      firstHeading.insertAdjacentElement('afterend', card);
    } else {
      host.insertAdjacentElement('afterbegin', card);
    }
  }

  function addOrUpgradeNav() {
    if (document.querySelector('.inspectai-nav-link')) return;
    const nav = document.querySelector('nav, .sidebar, [role="navigation"]');
    if (!nav) return;

    const candidates = [...nav.querySelectorAll('a, button')];
    const oldInspections = candidates.find(el => /inspection workspace|inspections/i.test(el.textContent || ''));
    const link = document.createElement('a');
    link.className = 'inspectai-nav-link';
    link.href = APP_PATH;
    link.textContent = 'InspectAI';
    link.setAttribute('aria-label', 'Launch InspectAI field inspection system');

    if (oldInspections) oldInspections.replaceWith(link);
    else nav.appendChild(link);
  }

  function initialize() {
    addStyles();
    addDashboardCard();
    addOrUpgradeNav();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();

  // Back-office screens may render sections dynamically. Re-apply only when needed.
  const observer = new MutationObserver(() => {
    if (!document.getElementById('inspectai-launch-card') || !document.querySelector('.inspectai-nav-link')) {
      initialize();
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
