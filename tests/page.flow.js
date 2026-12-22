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
  const ask = async (p, maker, word) => { await p.fill('[name=maker]', maker); await p.fill('[name=word]', word); await p.click('#form button');
    if (!await p.evaluate(() => document.querySelector('#form').checkValidity())) return 'blocked'; await done(p); return p.textContent('#result'); };
  await Promise.all([
    run('keyboard, reduced motion, 390', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }, async p => {
      const key = async (...ks) => { for (const k of ks) await p.keyboard.press(k); };
      const at = () => p.evaluate(() => [document.getElementById('count').textContent, document.getElementById('year').textContent, document.querySelectorAll('.slip.none').length].join());
      await key('Tab', 'Tab', 'Tab'); await key('ArrowLeft'); ok('arrow keys turn the switch', await at() === '4 mention foam,2023,0', await at()); await key('ArrowRight'); ok('and turn it back', await at() === '67 mention foam,2026,63', await at());
      await p.keyboard.press('Shift+Tab'); await key('Enter'); ok('keyboard goes on', (await head(p)).startsWith('Two of the 4'), await head(p));
      ok('reduced motion runs nothing', await p.evaluate(() => document.getAnimations().length) === 0);
      await key('Tab', 'Tab', 'Enter'); ok('focus moves into the card', await focus(p) === 'Close', await focus(p));
      await key('Tab', 'Tab', 'Tab'); ok('Tab stays in the card', await focus(p) === 'Close', await focus(p));
      await key('Escape'); ok('focus returns to the note', (await focus(p)).startsWith('Damaged foam'), await focus(p));
      const small = await p.evaluate(() => [...document.querySelectorAll('button,#when label')].filter(b => b.offsetParent && b.offsetHeight < 44).map(b => b.textContent)); ok('tap targets are 44 px', !small.length, small.join());
      const text = await p.evaluate(() => { const k = document.getElementById('stand').getBoundingClientRect().width / 1000; return ['.tag', '#day', '#year'].map(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize) * k); }); ok('drawing text is at least 11 px', text.every(x => x >= 11), text.join());
      await p.click('#acts button'); ok('ending', (await head(p)).startsWith('A report of a damaged screen now'), await head(p)); ok('no sideways scroll', !await side(p)); }),
    run('first screen and rows', { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, async p => {
      const n = await p.evaluate(() => document.querySelector('.room').innerText.split(/\s+/).filter(x => /\w/.test(x)).length - 2 * (getComputedStyle(document.getElementById('filtertag')).display === 'none')); ok('first screen is at most 60 words, every label counted', n <= 60, n);
      const small = await p.evaluate(() => [...document.querySelectorAll('#when label')].filter(b => b.offsetHeight < 44).length); ok('the switch is 44 px tall', !small); const tiles = () => p.evaluate(() => ['.slip', '.slip.had', '.slip.none'].map(s => document.querySelectorAll(s).length).join()); ok('still version shows the finding: 4 and 63', await tiles() === '67,4,63', await tiles()); ok('still version has nothing to pause', !await p.isVisible('#pause'));
      ok('the first screen keeps the twist', !await p.isVisible('#filtertag') && !/damaged|3 of 67|mean the air/i.test(await p.evaluate(() => document.querySelector('main').innerText)));
      await p.click('#acts button'); ok('the 3 and the 4 are explained before a click', await p.isVisible('text=Foam is 3 here, not 4'));
      for (let i = 0; i < 3; i++) { const row = p.locator('.row').nth(i), n = await row.locator('b').textContent(); await row.click(); await done(p); const h = await p.textContent('#result h3'); ok(`row ${i + 1} loads its own number`, h.includes(`first text of ${n} reports`), `${n} / ${h}`); } }),
    ...[[1440, 900], [1366, 650], [1536, 730], [390, 664], [1200, 630]].map(([w, h]) => run(`one screen ${w}x${h}`, { viewport: { width: w, height: h } }, async p => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
      const low = await p.evaluate(() => Math.max(...['#head', '#acts', '#board', '#stand'].map(s => document.querySelector(s).getBoundingClientRect().bottom))); ok(`headline, scene and buttons fit ${w}x${h}`, low <= h, low);
      ok(`month labels stay apart ${w}x${h}`, await p.evaluate(() => { const t = [...document.querySelectorAll('#months span')].filter(e => e.textContent && e.offsetWidth).map(e => e.getBoundingClientRect()); return t.every((b, i) => !i || b.left > t[i - 1].right); }));
      ok(`every report sits on its card ${w}x${h}`, await p.evaluate(() => { const c = document.getElementById('cal').getBoundingClientRect(); return [...document.querySelectorAll('.slip')].every(e => { const b = e.getBoundingClientRect(); return b.top > document.getElementById('view').getBoundingClientRect().bottom && b.left >= c.left && b.right <= c.right; }); })); })),
    run('motion', { viewport: { width: 1440, height: 900 } }, async p => {
      const state = () => p.evaluate(() => [document.getElementById('year').textContent, document.getElementById('day').textContent, document.querySelectorAll('.slip.had').length, document.querySelectorAll('.slip.none').length].join());
      ok('opens on January 2023, with 4', await state() === '2023,Jan 10,4,0', await state()); await p.waitForTimeout(1500); await p.click('#pause'); const a = await state(); await p.waitForTimeout(600);
      ok('pause holds the clock and the tiles', a === await state() && !a.startsWith('2023,Jan 10,'), a); ok('pause stops everything', await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0); await p.click('#pause');
      await p.waitForFunction(() => document.querySelectorAll('.slip.none').length > 0, null, { timeout: 6000, polling: 'raf' }); ok('tiles turn only once the clock reaches today', (await state()).startsWith('2026,Dec 22,4,'), await state());
      await p.waitForFunction(() => document.getElementById('pause').hidden, null, { timeout: 6000 }); ok('opening ends on today, 4 and 63', await state() === '2026,Dec 22,4,63', await state());
      await p.click('#when .first'); ok('January 2023: tiles and count change at once', /,4,0$/.test(await state()) && await p.textContent('#count') === '4 mention foam', await state()); await p.waitForTimeout(900); ok('and the clock follows', await state() === '2023,Jan 10,4,0', await state());
      await p.click('#when .later'); await p.waitForTimeout(900); ok('Today: 67', await state() === '2026,Dec 22,4,63' && await p.textContent('#count') === '67 mention foam', await state()); await p.click('#when .first'); await p.waitForTimeout(100);
      await p.click('#acts button'); await p.waitForTimeout(1200); ok('the click shows the four', (await head(p)).startsWith('Two of the 4 name damaged foam') && await p.locator('.note').count() === 4 && await p.textContent('#year') === '2023' && !await p.isVisible('#when'));
      await p.waitForTimeout(3500); ok('all motion ends by itself', await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0);
      await p.click('.note'); await p.click('#acts button', { force: true }); ok('a new step closes the open card', !await p.isVisible('#card')); await p.keyboard.press('Tab'); ok('Tab is free after that', !await p.evaluate(() => document.getElementById('card').contains(document.activeElement)));
      const half = await p.evaluate(() => [...document.querySelectorAll('.half')].map(e => /foam/i.test(e.textContent)).join()); ok('foam is only in the copy from today', half === 'false,true', half); await p.click('summary'); ok('evidence opens', await p.isVisible('text=644 of 3,041,923'));
      await p.click('#acts button:nth-child(2)'); await p.waitForTimeout(100); ok('start over closes the comparison', !await p.isVisible('#normal') && !await p.isVisible('#pair')); ok('start over shows the finding again', (await head(p)).startsWith('67 FDA') && await state() === '2026,Dec 22,4,63', await state()); }),
    ...[[1366, 650], [1536, 730], [1440, 900]].map(([w, h]) => run(`last screen ${w}x${h}`, { viewport: { width: w, height: h }, reducedMotion: 'reduce' }, async p => { await p.click('#acts button'); await p.click('#acts button'); const low = await p.evaluate(() => Math.max(...['#acts', '#board', '#stand'].map(s => document.querySelector(s).getBoundingClientRect().bottom))); ok(`last screen fits ${w}x${h}`, low <= h, low); })),
    run('early click', { viewport: { width: 1440, height: 900 } }, async p => { await p.waitForTimeout(700); await p.click('#pause'); await p.click('#when .later'); await p.waitForTimeout(900); const s = () => p.evaluate(() => document.getElementById('year').textContent + document.querySelectorAll('.slip.none').length); ok('the switch works mid-opening, while paused', await s() === '202663' && !await p.isVisible('#pause'), await s()); await p.click('#when .first'); await p.waitForTimeout(3500); ok('and the opening does not carry on', await s() === '20230', await s()); }),
    run('live check', { viewport: { width: 1440, height: 900 } }, async p => {
      let r = await ask(p, 'Respironics', 'foam'); ok('foam is 3 of 67 live', r.startsWith('“foam” is in the first text of 3 of 67'), r.slice(0, 90));
      r = await ask(p, 'Datascope Corp. - Fairfield', 'counterfeit'); ok('Datascope: 19 of 315', r.includes('first text of 19 of 315'), r.slice(0, 90)); ok('every excerpt keeps its negation', await p.evaluate(() => { const q = [...document.querySelectorAll('.quote')]; return q.length > 1 && q.every(e => e.textContent.indexOf('does not indicate') < e.textContent.indexOf('counterfeit') && e.textContent.includes('does not indicate')); }));
      ok('results link only to FDA data', await p.evaluate(() => [...document.querySelectorAll('#result a')].every(a => a.href.startsWith('https://api.fda.gov/'))));
      await p.fill('[name=word]', 'fan'); ok('old answer clears on a new input', await p.textContent('#result') === '');
      r = await ask(p, 'Respironics', 'arm'); ok('arm does not show harm', !/harm|alarm/.test(await p.evaluate(() => [...document.querySelectorAll('#result mark')].map(m => { const a = m.previousSibling?.textContent.slice(-1) || '', b = m.nextSibling?.textContent[0] || ''; return a + m.textContent + b; }).join('|'))), r.slice(0, 90));
      const long = 'WE DID NOT FIND ' + 'ANY SIGN IN THE RETURNED PART, '.repeat(16) + 'OF A CRACK IN IT AFTER ' + 'MORE TESTS AND '.repeat(20) + 'CHECKS. OK.'; await p.route('**/api.fda.gov/**', x => x.fulfill({ json: { meta: { results: { total: 1 } }, results: [{ mdr_report_key: '1', mdr_text: [{ mdr_text_key: '5', text_type_code: 'D', text: long }] }] } }));
      r = await ask(p, 'Test', 'crack'); ok('a long sentence keeps its start and its word', r.includes('“We did not find') && r.includes('of a crack in it') && !r.includes('checks.'), r.slice(0, 200)); await p.click('text=Show the whole sentence'); ok('and opens in full', (await p.textContent('.quote')).includes('and checks.”')); await p.unroute('**/api.fda.gov/**');
      let hold; await p.route('**/api.fda.gov/**', async x => { await new Promise(res => { hold = res; setTimeout(res, 2500); }); await x.continue().catch(() => {}); });
      await p.fill('[name=word]', 'foam'); await p.click('#form button'); await p.waitForTimeout(300); await p.fill('[name=word]', 'motor'); await p.waitForTimeout(3500);
      ok('a late answer is ignored', await p.textContent('#result') === '' && await p.isEnabled('#form button'), (await p.textContent('#result')).slice(0, 80)); await p.unroute('**/api.fda.gov/**');
      for (const [m, w] of [['ab"c', 'foam'], ['<b>x', 'foam'], ['ResMed', 'two words'], ['   ', 'foam']]) ok(`refused: ${m} ${w}`, await ask(p, m, w) === 'blocked');
      r = await ask(p, 'Dräger', 'zzzq'); ok('no match says so', r.startsWith('No reports'), r.slice(0, 90));
      await p.route('**/api.fda.gov/**', x => x.abort()); r = await ask(p, 'ResMed', 'foam'); ok('offline says so', r.startsWith("Couldn't reach"), r); }),
    ...[1440, 1024, 970, 768, 390, 320].map(w => run(`layout ${w}`, { viewport: { width: w, height: 800 }, reducedMotion: 'reduce' }, async p => {
      await p.click('#acts button'); const bad = await p.evaluate(() => { const box = e => e.getBoundingClientRect(), t = box(document.getElementById('tray')), c = box(document.getElementById('cal')), hit = (a, b) => a.right > b.left && b.right > a.left && a.bottom > b.top && b.bottom > a.top;
        const s = [...document.querySelectorAll('.slip.none')].map(box), b = box(document.getElementById('traybtn')), l = box(document.getElementById('traylabel'));
        return [s.filter(x => x.bottom > t.bottom || x.right > t.right).length, s.filter(x => hit(x, b) || hit(x, l)).length, hit(b, l) ? 1 : 0, [...document.querySelectorAll('.note')].filter(n => box(n).bottom > c.bottom).length]; });
      ok(`tray and notes fit at ${w}`, bad.every(x => !x), bad.join()); await p.click('#acts button'); ok(`both copies fit at ${w}`, await p.evaluate(() => { const b = document.getElementById('board').getBoundingClientRect(), t = document.getElementById('stand').getBoundingClientRect(); return [...document.querySelectorAll('.half')].every(e => { const r = e.getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1 && r.bottom <= t.top + 30 && e.scrollWidth <= e.clientWidth; }); })); ok(`no sideways scroll at ${w}`, !await side(p)); })),
  ]);
  return log.join('\n');
}
