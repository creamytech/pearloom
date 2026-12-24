// One whole wedding, in a real browser: from a sentence on the first page to a
// guest's reply landing in the planner. Runs on a laptop and on a phone.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, devices, type Browser, type Page } from 'playwright';
import grounds from '../src/looks/grounds.json';
import { BASE, PASSWORD, letters, unique } from './client';

let browser: Browser;
beforeAll(async () => { browser = await chromium.launch(); });
afterAll(() => browser?.close());

for (const [name, opt] of [['laptop', { viewport: { width: 1440, height: 900 } }], ['phone', devices['iPhone 14']]] as const) describe.concurrent(name, () => {
  it('takes a wedding from one sentence to a reply', { timeout: 90_000 }, async () => {
    const ctx = await browser.newContext(opt), p: Page = await ctx.newPage(), wrong: string[] = [], host = unique('noor'), rosa = unique('rosa'); p.setDefaultTimeout(9000);
    const watch = (x: Page) => { x.on('pageerror', (e) => wrong.push(e.message)); x.on('console', (m) => { if (m.type() === 'error') wrong.push(`${m.text()} ${m.location().url}`); }); }; watch(p); if (process.env.LOUD) p.on('response', (r) => r.url().includes('/api/') && console.log(name, r.status(), r.request().method(), new URL(r.url()).pathname, r.request().postData()?.slice(0, 90)));

    // The map answers with somewhere we know, so this never leans on anyone else's server.
    await p.route('**/api/ground', (r) => r.fulfill({ json: { ...grounds.candlelit, built: true } }));
    try {
    // Say it.
    await p.goto(`${BASE}/make`); await p.fill('#say', 'Noor and Teddy are getting married on June 12 at the Glasshouse in Hudson, New York. About 40 people, $30k.');
    await p.click('text=Make the site'); const live = p.frameLocator('.live iframe'); await live.getByText('Glasshouse').first().waitFor(); await p.waitForSelector('.saved:has-text("Kept")', { state: 'attached' });
    await p.waitForSelector('text=and drew it'); await p.waitForFunction((data) => document.querySelector<HTMLIFrameElement>('.live iframe')?.contentDocument?.querySelector('#place')?.textContent?.includes(data), grounds.candlelit.data.slice(0, 80));

    // Put it online, making the account on the way.
    await p.goto(`${BASE}/plan/event`); await p.click('text=Put it online'); await p.click('.sheet .btn.big');
    await p.fill('.sheet [data-kind=email]', host); await p.fill('.sheet input[type=password]', PASSWORD); await p.click('.sheet button:has-text("Make an account")');
    await p.waitForSelector('text=You’re online'); const link = (await p.getAttribute('a.address', 'href'))!; expect(link).toContain('/wedding/noor'); expect(new URL(p.url()).searchParams.get('e')).toBeTruthy();
    await p.click('.sheet [aria-label=Close]');
    const e = new URL(p.url()).searchParams.get('e')!, to = (path: string) => p.goto(`${BASE}/plan/${path}?e=${e}`);

    // It already knew the budget and the place, and publishing ticked the third.
    await to('todo'); await p.waitForSelector('.tasks'); await p.waitForSelector('text=3 done');

    // Change something and leave in the same breath: it is still there when they come back.
    const first = p.locator('.tasks .tickit').first(), what = await first.getAttribute('aria-label'); await first.click(); await to('money'); await to('todo'); await p.waitForSelector('text=4 done');
    await p.click('text=Show 4 done'); await p.locator(`.tickit[aria-label="${what}"]`).click(); await p.waitForSelector('text=3 done'); await p.waitForSelector('.saved:has-text("Saved")', { state: 'attached' });

    // Two guests, one letter each.
    await to('guests'); await p.click('text=Paste a list'); await p.fill('.sheet textarea', `Rosa Lind +1, ${rosa}\nTheo Park`); await p.click('.sheet .btn.big'); await p.waitForSelector('.who-row:has-text("Theo Park")');
    await p.waitForSelector('.saved:has-text("Saved")', { state: 'attached' });
    // Letters wait for a confirmed address, so open the link we were sent.
    const confirm = letters(host).map((m) => m.text.match(/https?:\/\/\S*verify\S*/)?.[0]).find(Boolean)!; const other = await ctx.newPage(); await other.goto(BASE + new URL(confirm).pathname + new URL(confirm).search); await other.waitForSelector('text=Your address is confirmed'); await other.close();
    await p.click('text=Write to them'); await p.waitForSelector('.mail iframe'); await p.click('.letter .btn.big'); await p.waitForSelector('text=on the way');
    const letter = letters(rosa)[0]; expect(letter.subject).toBeTruthy(); const mine = letter.text.match(/https?:\/\/\S*(\?g=|\/g\/)\S+/)![0];

    // Rosa opens it on their own phone and says yes.
    const theirs = await browser.newContext(devices['iPhone 14']), g = await theirs.newPage(); g.setDefaultTimeout(9000); watch(g);
    await g.goto(BASE + new URL(mine).pathname + new URL(mine).search); expect(await g.inputValue('#r-name')).toBe('Rosa Lind');
    await g.click('.picks label:has(input[value=attending])'); await g.fill('#r-plus', 'Bo Lind'); await g.fill('#r-note', 'Saving you a dance.'); await g.click('.reply .send'); await g.waitForSelector('.reply .status:not(:empty)'); await theirs.close();

    // And it is in the planner, with a place at a table.
    await to('guests'); await p.waitForSelector('.who-row:has-text("and Bo Lind")'); expect(await p.locator('.crowd-bar .b strong').innerText()).toBe('1');
    await to(''); await p.waitForSelector('text=Saving you a dance.');
    await to('tables'); await p.click('text=Seat everyone for me'); await p.waitForSelector('.sat .person:has-text("Rosa L.")');
    await p.waitForTimeout(900); await to('tables'); await p.waitForSelector('.sat .person:has-text("Rosa L.")');
    expect(wrong).toEqual([]);
    } catch (err) { await p.screenshot({ path: `/tmp/journey-${name}.png` }); throw err; } finally { await ctx.close(); }
  });
});
