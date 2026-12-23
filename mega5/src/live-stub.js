/* stand-in for the bench until the real live-view.js is here: never shipped */
window.LiveView = { mount(box, api) { window.__lv = { box, api, stub: true }; const v = document.createElement('div'); v.className = 'lsv'; v.textContent = 'stand-in'; box.appendChild(v); }, unmount() { if (window.__lv) window.__lv.off = 1; document.querySelector('.lsv')?.remove(); } };
