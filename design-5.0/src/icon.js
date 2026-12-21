const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  for (const n of [192, 512]) { await p.setViewportSize({ width: n, height: n });
    await p.setContent(`<body style="margin:0;background:#0f1218"><svg width="${n}" height="${n}" viewBox="0 0 24 24"><rect width="24" height="24" fill="#0f1218"/><rect x="3" y="3" width="8" height="8" rx="2" fill="#58c4f0"/><rect x="13" y="3" width="8" height="8" rx="2" fill="#2a3142"/><rect x="3" y="13" width="8" height="8" rx="2" fill="#2a3142"/><rect x="13" y="13" width="8" height="8" rx="2" fill="#f6c744"/></svg></body>`);
    await p.screenshot({ path: `/home/claude/d5/helper5/icon-${n}.png` }); }
  await b.close(); })();
