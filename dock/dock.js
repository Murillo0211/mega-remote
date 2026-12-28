// ==UserScript==
// @name         Mega Dock for PokeCatch Tools
// @namespace    Murillo0211.mega-remote
// @version      0.2.0
// @description  Dock SeaL773’s panel and show local leveling, candy, tier and shiny recommendations.
// @match        https://pokecatch-online.app/*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(() => {
  'use strict';
  // Keep the original controls, listeners, state and open/close behavior.
  // INSERT PLANNER
  function mount() {
    if (document.getElementById('mega-dock')) return true;
    const app = document.getElementById('app');
    const button = document.getElementById('cc-btn');
    const panel = document.getElementById('cc-panel');
    if (!app || button?.parentElement !== app || panel?.parentElement !== app ||
        !panel.querySelector('.cc-head') || !panel.querySelector('.cc-body')) return false;

    const style = document.createElement('style');
    style.textContent = `
      #mega-dock {
        grid-column: 1 / -1;
        box-sizing: border-box;
        min-width: 0;
        width: 100%;
        max-width: 640px;
        margin: 0 auto;
        padding: 8px 0;
        isolation: isolate;
      }
      /* Override saved floating coordinates, including the phone sheet's !important insets. */
      #mega-dock > :is(#cc-panel,#cc-btn) {
        position: relative !important;
        inset: auto !important;
        box-sizing: border-box;
        width: 100% !important;
        max-width: 100%;
        z-index: auto !important;
        translate: none !important;
        transition: none !important;
      }
      #mega-dock > #cc-btn {
        display: flex;
        gap: 8px;
        justify-content: center;
        align-items: center;
        height: 44px;
        color: var(--text,#eef1f8);
        font: 600 15px system-ui,sans-serif;
        touch-action: manipulation;
        cursor: pointer;
      }
      #mega-dock > #cc-btn.cc-on::after { top: 8px; right: 10px; }
      #mega-dock[data-open] > #cc-btn { display: none; }
      #mega-dock > #cc-panel {
        height: clamp(360px,58vh,620px) !important;
        height: clamp(360px,58dvh,620px) !important;
        max-height: none !important;
        overflow-y: auto;
        box-shadow: 0 0 0 2px var(--line2);
      }
      #mega-dock #cc-panel :is(.cc-grab,.cc-resize) { display: none; }
      #mega-dock #cc-panel .cc-head { cursor: default; touch-action: pan-y; }
      #mega-dock #cc-panel .cc-body { overscroll-behavior-y: auto; min-height: 120px; }
      #mega-dock #cc-panel .cc-tabs { overflow-x: auto; flex-shrink: 0; }
      @media (max-width:640px) {
        #mega-dock #cc-panel .cc-tabs button { min-width: 36px; }
        #mega-dock #cc-panel .cc-pop { max-width: calc(100% - 16px); }
      }
      @media (min-width:1200px) {
        body[data-mega-space] {
          --mega-column: clamp(384px,30vw,456px);
          margin-right: var(--mega-column) !important;
        }
        body[data-mega-space="closed"] { --mega-column: 68px; }
        body[data-mega-space] #mega-dock {
          position: fixed;
          inset: 0 0 auto auto;
          width: var(--mega-column);
          padding: 10px;
          margin: 0;
          z-index: 39;
        }
        #mega-dock > #cc-panel {
          height: calc(100vh - 20px) !important;
          height: calc(100dvh - 20px) !important;
        }
        #mega-dock > #cc-btn span { display: none; }
      }
    `;
    document.head.append(style);
    // Fail closed if styles are unavailable. Leave SeaL in its original place.
    if (!style.sheet) { style.remove(); return true; }
    const dock = document.createElement('div');
    dock.id = 'mega-dock';
    dock.setAttribute('role','region');
    dock.setAttribute('aria-label','PokeCatch Tools');
    const label = document.createElement('span');
    label.textContent = 'PokeCatch Tools';
    button.append(label);
    app.prepend(dock);
    dock.append(button, panel);
    const closeMega = installPlanner(panel);
    const update = () => {
      const open = panel.classList.contains('cc-open');
      if (!open) closeMega();
      dock.toggleAttribute('data-open', open);
      document.body.dataset.megaSpace = open ? 'open' : 'closed';
    };
    update();
    const state = new MutationObserver(update);
    state.observe(panel, { attributes: true, attributeFilter: ['class'] });
    // Ignore drag starts without interfering with click, keyboard or panel controls.
    dock.addEventListener('pointerdown', e => {
      if (button.contains(e.target) ||
          (e.target.closest('.cc-head') && !e.target.closest('button'))) e.stopPropagation();
    }, true);
    const cleanup = new MutationObserver(() => {
      if (dock.isConnected && dock.contains(button) && dock.contains(panel)) return;
      closeMega();
      cleanup.disconnect();
      state.disconnect();
      delete document.body.dataset.megaSpace;
      label.remove();
      style.remove();
      if (dock.isConnected) dock.replaceWith(...dock.children);
    });
    for (const node of [dock,app,app.parentElement]) cleanup.observe(node,{childList:true});
    return true;
  }
  if (!mount()) {
    const pending = new MutationObserver(() => { if (mount()) pending.disconnect(); });
    pending.observe(document.body,{childList:true,subtree:true});
    setTimeout(() => pending.disconnect(),60000);
  }
})();
