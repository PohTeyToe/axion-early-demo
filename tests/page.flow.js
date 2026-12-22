// Browser checks. Serve the folder on port 6100, then:
//   playwright-cli open about:blank && playwright-cli run-code --filename=tests/page.flow.js
// Prints one line per check. Any line starting FAIL is a fault.
async page => {
  const browser = page.context().browser(), U = 'http://127.0.0.1:6100/', log = [];
  const ok = (name, pass, extra = '') => log.push(`${pass ? 'ok  ' : 'FAIL'} ${name}${pass ? '' : ' ' + extra}`);
  let slot = 0;
  const run = async (name, opts, fn) => {
    await new Promise(r => setTimeout(r, 900 * slot++));
    const c = await browser.newContext(opts), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    try { await p.goto(U); await p.waitForSelector('#acts button'); await fn(p); } catch (e) { errs.push(String(e).slice(0, 300)); }
    ok(`${name}: no errors`, !errs.length, errs.join(' | ')); await c.close();
  };
  const head = p => p.textContent('#head'), focus = p => p.evaluate(() => document.activeElement.textContent.slice(0, 30)), side = p => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  const done = p => p.waitForFunction(() => !document.querySelector('#form button').disabled, null, { timeout: 25000 });
  const ask = async (p, maker, word, date) => { await p.fill('[name=maker]', maker); await p.fill('[name=word]', word); if (date) await p.fill('[name=date]', date); await p.click('#form button');
    if (!await p.evaluate(() => document.querySelector('#form').checkValidity())) return 'blocked'; await done(p); return p.textContent('#result'); };
  await Promise.all([
    run('keyboard, reduced motion, 390', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }, async p => {
      const key = async (...ks) => { for (const k of ks) await p.keyboard.press(k); };
      await key('Tab', 'Tab', 'Enter'); ok('keyboard raises the alarm', (await head(p)).startsWith('Of your 67'), await head(p));
      ok('reduced motion runs nothing', await p.evaluate(() => document.getAnimations().length) === 0);
      await key('Tab', 'Tab', 'Enter'); ok('focus moves into the card', await focus(p) === 'Close', await focus(p));
      await key('Tab', 'Tab', 'Tab'); ok('Tab stays in the card', await focus(p) === 'Close', await focus(p));
      await key('Escape'); ok('focus returns to the note', (await focus(p)).startsWith('Damaged foam'), await focus(p));
      const small = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.offsetHeight < 44).map(b => b.textContent)); ok('tap targets are 44 px', !small.length, small.join());
      const text = await p.evaluate(() => { const k = document.getElementById('stand').getBoundingClientRect().width / 1000; return ['.tag', '#day', '#year'].map(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize) * k); }); ok('drawing text is at least 11 px', text.every(x => x >= 11), text.join());
      await p.click('#acts button'); ok('ending', (await head(p)).startsWith('Two 2020 service'), await head(p)); ok('no sideways scroll', !await side(p)); }),
    run('first screen and rows', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, async p => {
      const n = await p.evaluate(() => { const r = document.querySelector('.room').innerText.split(/\s+/).filter(x => /\w/.test(x)); return r.length - document.getElementById('months').innerText.split(/\s+/).filter(Boolean).length; }); ok('first screen is about 60 words', n <= 64, n);
      ok('the first screen keeps the twist', !/2023|4 of 67/.test(await p.evaluate(() => document.querySelector('main').innerText)));
      await p.click('#acts button'); await p.locator('.row').nth(2).click(); await done(p); const r = await p.textContent('#result'); ok('a row runs live', /^About 10[34] of 111/.test(r) && await p.inputValue('[name=maker]') === 'Smith & Nephew', r.slice(0, 80)); }),
    run('motion', { viewport: { width: 1440, height: 900 } }, async p => {
      await p.click('#acts button:nth-child(1)'); await p.waitForTimeout(300); await p.click('#pause'); const a = await p.textContent('#year') + await p.textContent('#day'); await p.waitForTimeout(500);
      ok('pause freezes the bell and the airflow', await p.evaluate(() => document.getAnimations().filter(a => a.animationName && /ring|air/.test(a.animationName) && a.playState === 'running').length) === 0); ok('pause holds the clock', a === await p.textContent('#year') + await p.textContent('#day')); await p.click('#pause');
      await p.waitForFunction(() => document.getElementById('head').textContent.startsWith('Of your 67'), null, { timeout: 9000 }); ok('the clock and the text agree', await p.textContent('#year') === '2023' && !await p.$('.room input'));
      await p.waitForTimeout(3500); ok('all motion ends by itself', await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0);
      await p.click('.note'); await p.click('#acts button'); ok('a new step closes the open card', !await p.isVisible('#card')); await p.keyboard.press('Tab'); ok('Tab is free after that', !await p.evaluate(() => document.getElementById('card').contains(document.activeElement)));
      await p.click('#acts button:nth-child(2)'); ok('start over closes the comparison', !await p.isVisible('#normal') && !await p.isVisible('#card')); ok('start over', (await head(p)).startsWith('67 FDA')); }),
    run('live check', { viewport: { width: 1440, height: 900 } }, async p => {
      let r = await ask(p, 'Respironics', 'foam'); ok('foam is about 4 of 67 live', r.startsWith('About 4 of 67'), r.slice(0, 90));
      r = await ask(p, 'Datascope Corp. - Fairfield', 'counterfeit', '2021-04-25'); ok('Datascope answers', r.startsWith('About '), r.slice(0, 90));
      ok('results link only to FDA data', await p.evaluate(() => [...document.querySelectorAll('#result a')].every(a => a.href.startsWith('https://api.fda.gov/'))));
      await p.fill('[name=word]', 'fan'); ok('old answer clears on a new input', await p.textContent('#result') === '');
      r = await ask(p, 'Respironics', 'arm'); ok('arm does not show harm', !/harm|alarm/.test(await p.evaluate(() => [...document.querySelectorAll('#result mark')].map(m => { const a = m.previousSibling?.textContent.slice(-1) || '', b = m.nextSibling?.textContent[0] || ''; return a + m.textContent + b; }).join('|'))), r.slice(0, 90));
      let hold; await p.route('**/api.fda.gov/**', async x => { await new Promise(res => { hold = res; setTimeout(res, 2500); }); await x.continue().catch(() => {}); });
      await p.fill('[name=word]', 'foam'); await p.click('#form button'); await p.waitForTimeout(300); await p.fill('[name=word]', 'motor'); await p.waitForTimeout(3500);
      ok('a late answer is ignored', await p.textContent('#result') === '' && await p.isEnabled('#form button'), (await p.textContent('#result')).slice(0, 80)); await p.unroute('**/api.fda.gov/**');
      for (const [m, w, d] of [['ab"c', 'foam'], ['<b>x', 'foam'], ['ResMed', 'two words'], ['   ', 'foam'], ['ResMed', 'foam', '2012-06-30'], ['ResMed', 'foam', '2026-11-15']]) ok(`refused: ${m} ${w} ${d || ''}`, await ask(p, m, w, d) === 'blocked');
      r = await ask(p, 'Dräger', 'zzzq', '2021-04-25'); ok('no match says so', r.startsWith('No reports'), r.slice(0, 90));
      await p.route('**/api.fda.gov/**', x => x.abort()); r = await ask(p, 'ResMed', 'foam'); ok('offline says so', r.startsWith("Couldn't reach"), r); }),
    ...[1440, 1024, 970, 768, 390, 320].map(w => run(`layout ${w}`, { viewport: { width: w, height: 800 }, reducedMotion: 'reduce' }, async p => {
      await p.click('#acts button'); const bad = await p.evaluate(() => { const box = e => e.getBoundingClientRect(), t = box(document.getElementById('tray')), c = box(document.getElementById('cal')), hit = (a, b) => a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top;
        const s = [...document.querySelectorAll('.slip.none')].map(box), b = box(document.getElementById('traybtn')), l = box(document.getElementById('traylabel'));
        return [s.filter(x => x.bottom > t.bottom || x.right > t.right).length, s.filter(x => hit(x, b) || hit(x, l)).length, hit(b, l) ? 1 : 0, [...document.querySelectorAll('.note')].filter(n => box(n).bottom > c.bottom).length]; });
      ok(`tray and notes fit at ${w}`, bad.every(x => !x), bad.join()); await p.click('#acts button'); ok(`leads sit on the line of first texts at ${w}`, await p.evaluate(() => { const c = [...document.querySelectorAll('.slip')].map(e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, e.classList.contains('lead')]; }).sort((x, y) => x[0] - y[0]); return c.every((x, i) => !x[2] || Math.abs(x[1] - (c[i - 1][1] + c[i + 1][1]) / 2) < 6); })); ok(`chart labels do not collide at ${w}`, await p.evaluate(() => { const t = [...document.querySelectorAll('#chart text')].map(e => e.getBoundingClientRect()); return !t.some((a, i) => t.some((b, j) => j > i && a.right > b.left && b.right > a.left && a.bottom - 3 > b.top && b.bottom - 3 > a.top)); })); ok(`chart fits at ${w}`, await p.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(); return [...document.querySelectorAll('#chart text')].every(t => { const r = t.getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top; }); })); ok(`no sideways scroll at ${w}`, !await side(p)); })),
  ]);
  return log.join('\n');
}
