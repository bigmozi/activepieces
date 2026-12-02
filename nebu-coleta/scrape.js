const { chromium } = require('playwright');
const fs = require('fs');
const [city, uf] = [process.argv[2], process.argv[3]];
const max = parseInt(process.argv[4] || '60');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ locale: 'pt-BR' });
  const out = [];
  const seen = new Set();
  for (const kind of ['pousada', 'hotel']) {
    const p = await ctx.newPage();
    await p.goto(`https://www.google.com/maps/search/${encodeURIComponent(kind+' em '+city+' '+uf)}?hl=pt-BR`, { timeout: 45000 });
    await p.waitForTimeout(4000);
    let last = 0, same = 0;
    for (let i = 0; i < 40 && same < 3; i++) {
      const n = await p.$$eval('a.hfpxzc', a => a.length);
      await p.evaluate(() => { const f = document.querySelector('div[role="feed"]'); if (f) f.scrollBy(0, 4000); });
      await p.waitForTimeout(1500);
      if (await p.$('text=Você chegou ao final da lista')) break;
      same = n === last ? same + 1 : 0; last = n;
    }
    const cards = await p.$$eval('a.hfpxzc', as => as.map(a => ({ name: a.getAttribute('aria-label'), href: a.href })));
    for (const c of cards) {
      if (seen.has(c.href) || out.length >= max) continue;
      seen.add(c.href);
      const q = await ctx.newPage();
      try {
        await q.goto(c.href, { timeout: 30000 });
        await q.waitForSelector('h1', { timeout: 10000 });
        await q.waitForTimeout(1500);
        const d = await q.evaluate((cn) => {
          const m = [...document.querySelectorAll('div[role="main"]')].find(x => x.getAttribute('aria-label') === cn);
          if (!m) return { h1: '', nomatch: true };
          const t = s => { const e = m.querySelector(s); return e ? (e.getAttribute('aria-label') || e.innerText) : ''; };
          const web = m.querySelector('a[data-item-id="authority"]');
          const f = m.querySelector('div.F7nice');
          const ratingEl = f ? f.querySelector('span[aria-hidden="true"]') : null;
          const countEl = f ? f.querySelector('span[aria-label*="coment"], span[aria-label*="avalia"]') : null;
          const mm = [ratingEl ? ratingEl.innerText : '', countEl ? (countEl.getAttribute('aria-label').match(/[\d.]+/) || [''])[0] : ''];
          return { h1: m.getAttribute('aria-label'), addr: t('button[data-item-id="address"]'), phone: t('button[data-item-id^="phone"]'), web: web ? web.href : '', rating: mm[0], reviews: mm[1] };
        }, c.name);
        out.push({ cardName: c.name, kind, ...d });
      } catch (e) { out.push({ cardName: c.name, kind, err: e.message.slice(0, 80) }); }
      await q.close();
    }
    await p.close();
  }
  fs.writeFileSync(`raw_${city.replace(/\W/g, '_')}.json`, JSON.stringify(out, null, 1));
  console.log(city, out.length, 'perfis; erros', out.filter(x => x.err).length);
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
