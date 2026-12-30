/* global window, document */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { chromium, firefox, webkit } from 'playwright-core';

const require = createRequire(import.meta.url);
const stock = require('axe-core');
const builds = ['../../axe.js', '../../axe.min.js'].map(require);

const layeredPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Layers</title><style>
  .layer { position: absolute; left: 8px; width: 160px; height: 40px }
  .scroll { overflow: auto; width: 120px; height: 40px }
  .shadow { color: oklch(70% 0.1 200); text-shadow: 0 0 2px #000 }
</style></head><body>
<div style="position: relative; height: 120px; background: #fff">
  <p class="layer" style="background: rgb(0 0 0 / .4); opacity: .8; z-index: 2; color: #777">Over</p>
  <p class="layer" style="top: 10px; background: linear-gradient(red, blue); color: hsl(0 0% 60%)">Gradient</p>
  <p class="layer" style="top: 60px; mix-blend-mode: multiply; color: #999; background: #eee">Blend</p>
</div>
<div class="scroll"><p class="shadow">Text that is long enough to need scrolling in both of the directions</p></div>
<p>Read <a href="#a" style="color: #345; text-decoration: none">this</a>, <a href="#b">that</a><br><a href="#c">more</a></p>
<form><label for="name">Name</label><input id="name"><input id="city"><input name="attributes" type="image"></form>
<div><template shadowrootmode="open"></template><input type="image" id="unslotted"></div><span role="menuitemradio" aria-labelledby="unslotted">and Submit</span>
<ul role="list"><li role="presentation">One</li></ul><div role="button" tabindex="0" aria-hidden="true">Hidden</div>
<table><tr><th>A</th><th scope="col">B</th></tr><tr><td colspan="2">1</td></tr></table>
<details><summary>More</summary><button></button></details><svg role="img"><path d="M0 0h9v9z"/></svg>
<div id="host"><template shadowrootmode="open"><slot></slot><button style="width: 9px; height: 9px"></button></template><img src="x.png"></div>
<iframe title="frame" srcdoc="<!doctype html><html><body><img src='y.png'><p style='color:#aaa'>Low</p></body></html>"></iframe>
</body></html>`;
const dialogPage =
  '<!doctype html><html lang="en"><title>Dialog</title><body><button></button><img src="x.png"><dialog>Open later <button></button></dialog></body></html>';
const overlappingPage = new URL(
  'content/patterns/slider/examples/slider-rating.html',
  pathToFileURL(require.resolve('aria-practices/package.json'))
);
const documents = {
  dialog: dialogPage,
  layered: layeredPage,
  overlapping: overlappingPage
};
const fixedInThisPackage = {
  dialog:
    / (aria-hidden-body|landmark-one-main|page-has-heading-one) |^run 2 . (css-orientation-lock|document-title|html-has-lang|html-lang-valid) /,
  layered: / aria-hidden-body /,
  overlapping:
    / (aria-hidden-body|color-contrast(-enhanced)? \w+ \["(\.description|text\[))/
};
const allRules = Object.fromEntries(
  stock.getRules().map(({ ruleId }) => [ruleId, { enabled: true }])
);
const runOptions = [
  { xpath: true, ancestry: true, rules: allRules },
  {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'],
    resultTypes: ['violations', 'incomplete']
  }
];

async function scan(browser, content, source) {
  const page = await browser.newPage();
  await page.route(/^https?:/, route => route.abort());
  await page.addInitScript(() => {
    window.setInterval = () => 0;
  });
  await (content instanceof URL
    ? page.goto(content.href, { waitUntil: 'networkidle' })
    : page.setContent(content));
  for (const frame of page.frames()) {
    await frame.evaluate(source);
  }
  const results = await page.evaluate(async options => {
    const runs = [];
    for (const runOption of options) {
      runs.push(await window.axe.run(document, runOption));
    }
    document.querySelector('a')?.setAttribute('style', 'display: none');
    document.querySelector('input')?.setAttribute('aria-label', 'Changed');
    document.body.style.background = '#777';
    document.querySelector('dialog')?.showModal();
    runs.push(await window.axe.run(document, options[0]));
    return runs;
  }, runOptions);
  await page.close();
  return results.map(result => ({ ...result, timestamp: undefined }));
}

function getOutcomes(result) {
  return ['violations', 'incomplete', 'passes', 'inapplicable'].flatMap(type =>
    result[type].flatMap(({ id, nodes }) =>
      nodes.length
        ? nodes.map(({ target }) => `${id} ${type} ${JSON.stringify(target)}`)
        : `${id} ${type}`
    )
  );
}

function getDifferences(actualRuns, expectedRuns) {
  return actualRuns.flatMap((actualRun, run) => {
    const actual = getOutcomes(actualRun);
    const expected = getOutcomes(expectedRuns[run]);
    return [
      ...actual
        .filter(outcome => !expected.includes(outcome))
        .map(outcome => `run ${run} + ${outcome}`),
      ...expected
        .filter(outcome => !actual.includes(outcome))
        .map(outcome => `run ${run} - ${outcome}`)
    ];
  });
}

test('has the package version, on the minor version and with the rules of axe-core', () => {
  const { version } = require('../../package.json');
  const getMinor = fullVersion => fullVersion.split('.', 2).join('.');
  assert.equal(getMinor(version), getMinor(stock.version));
  for (const build of builds) {
    assert.equal(build.version, version);
    assert.deepEqual(
      build.getRules().map(({ ruleId }) => ruleId),
      stock.getRules().map(({ ruleId }) => ruleId)
    );
  }
});

test('loads where a window has events but no document', () => {
  for (const build of builds) {
    const module = { exports: {} };
    const window = { addEventListener() {} };
    vm.runInNewContext(build.source, { window, module });
    assert.equal(module.exports.version, build.version);
  }
});

describe('same results', { concurrency: true }, () => {
  for (const browserType of [chromium, firefox, webkit]) {
    test(`returns the outcomes of axe-core apart from the fixed bugs in ${browserType.name()}, also after the page changes`, async () => {
      const browser = await browserType.launch();
      try {
        for (const [name, content] of Object.entries(documents)) {
          const expected = await scan(browser, content, stock.source);
          assert.notEqual(expected[0].violations.length, 0);
          const [full, minified] = [
            await scan(browser, content, builds[0].source),
            await scan(browser, content, builds[1].source)
          ];
          assert.deepEqual(minified, full);
          assert.deepEqual(
            getDifferences(full, expected).filter(
              difference => !fixedInThisPackage[name].test(difference)
            ),
            []
          );
        }
      } finally {
        await browser.close();
      }
    });
  }
});
