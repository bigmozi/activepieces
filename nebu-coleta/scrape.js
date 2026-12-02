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
          const img = [...m.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).find(l => /^\d,\d estrelas\s+[\d.]+ (coment|avalia)/.test(l)) || '';
          const mm = img.match(/^(\d,\d) estrelas\s+([\d.]+)/);
          return { h1: m.getAttribute('aria-label'), addr: t('button[data-item-id="address"]'), phone: t('button[data-item-id^="phone"]'), web: web ? web.href : '', rating: mm ? mm[1] : '', reviews: mm ? mm[2] : '' };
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
