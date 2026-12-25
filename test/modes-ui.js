'use strict';

const fs = require('fs');
let puppeteer;
try { puppeteer = require('puppeteer-core'); }
catch (e) { puppeteer = require('/workspace/dst-map/node_modules/puppeteer-core'); }

const shotDir = process.env.SOLVER_SHOT_DIR || '/tmp/solver-shots';
fs.mkdirSync(shotDir, { recursive: true });

const PRESETS = [
  { id: 'purrdle', answers: '100,000' },
  { id: 'burgerdle-types', answers: '384,640' },
  { id: 'burgerdle-colors', answers: '384,640' },
  { id: 'peaks', answers: '2,315' },
  { id: 'primel', answers: '8,363' },
  { id: 'nerdle', answers: '17,723' },
  { id: 'fibble', answers: '2,315' }
];

async function openPage(browser, viewport, mobile) {
  const page = await browser.newPage();
  const errs = [];
  page.on('console', function (m) {
    if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ' ' + m.text());
  });
  page.on('pageerror', function (e) { errs.push('pageerror ' + e.message); });
  if (mobile) {
    await page.emulate({
      viewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
      userAgent: 'Mozilla/5.0 (iPhone)'
    });
  } else {
    await page.setViewport(viewport);
  }
  return { page: page, errs: errs };
}

(async function () {
  const browser = await puppeteer.launch({
    executablePath: '/usr/local/bin/google-chrome',
    args: ['--no-sandbox'],
    headless: 'new'
  });
  const base = process.argv[2] || 'http://127.0.0.1:18432/';
  const desktop = await openPage(browser, { width: 1300, height: 1000 }, false);
  await desktop.page.goto(base, { waitUntil: 'networkidle0', timeout: 60000 });
  await desktop.page.waitForFunction(function () {
    return /WordleBot|answers/.test(document.getElementById('packSummary').textContent);
  }, { timeout: 60000 });
  const defaultName = await desktop.page.$eval('#packSel', function (el) { return el.options[el.selectedIndex].textContent; });
  if (defaultName.indexOf('WordleBot') < 0 && defaultName.indexOf('NYT') < 0) {
    throw new Error('Default pack is not NYT WordleBot: ' + defaultName);
  }

  for (const preset of PRESETS) {
    await desktop.page.select('#packSel', preset.id);
    await desktop.page.waitForFunction(function (need) {
      var summary = document.getElementById('packSummary').textContent;
      var status = document.getElementById('scoreStatus').textContent;
      var rem = document.getElementById('remCount').textContent;
      return summary.indexOf(need) >= 0 && rem.indexOf(need) >= 0 && /^Scored/.test(status) && status.indexOf(need) >= 0;
    }, { timeout: 180000 }, preset.answers);
    const info = await desktop.page.evaluate(function () {
      return {
        summary: document.getElementById('packSummary').textContent,
        status: document.getElementById('scoreStatus').textContent,
        rem: document.getElementById('remCount').textContent,
        help: document.getElementById('clueHelp').textContent
      };
    });
    if (info.summary.indexOf(preset.answers) < 0) {
      throw new Error(preset.id + ' summary missing ' + preset.answers + ': ' + info.summary);
    }
    await desktop.page.screenshot({ path: shotDir + '/mode-' + preset.id + '-desktop.png', fullPage: false });
    console.log('desktop', preset.id, info.summary, info.status);
  }

  const mobile = await openPage(browser, null, true);
  await mobile.page.goto(base, { waitUntil: 'networkidle0', timeout: 60000 });
  for (const preset of PRESETS) {
    await mobile.page.select('#packSel', preset.id);
    await mobile.page.waitForFunction(function (need) {
      var summary = document.getElementById('packSummary').textContent;
      var status = document.getElementById('scoreStatus').textContent;
      return summary.indexOf(need) >= 0 && /^Scored/.test(status) && status.indexOf(need) >= 0;
    }, { timeout: 180000 }, preset.answers);
    await mobile.page.screenshot({ path: shotDir + '/mode-' + preset.id + '-mobile.png', fullPage: false });
    console.log('mobile', preset.id);
  }

  const errs = desktop.errs.concat(mobile.errs).filter(function (e) {
    return e.indexOf('favicon') < 0 && e.indexOf('404') < 0;
  });
  console.log('errs', errs);
  if (errs.length) throw new Error('console/page errors: ' + errs.join(' | '));
  await browser.close();
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
