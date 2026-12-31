/* global window, document */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { chromium, firefox, webkit } from 'playwright-core';
import { mutatePage, mutationCases } from './mutations.mjs';

const require = createRequire(import.meta.url);
const stock = require('axe-core-stable');
const canary = require('axe-core');
const seed = Number(process.env.AXE_PARITY_SEED ?? 1);
const categories = ['violations', 'incomplete', 'passes', 'inapplicable'];
assert.ok(Number.isSafeInteger(seed), 'AXE_PARITY_SEED must be an integer');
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
const fixedIssues = readFileSync(
  new URL('../../doc/fixed-axe-issues.md', import.meta.url),
  'utf8'
);
const fixedInThisPackage = documentedDifferences(
  readFileSync(new URL('../../doc/parity.md', import.meta.url), 'utf8')
);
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

function documentedDifferences(markdown) {
  const expected = Object.fromEntries(
    Object.keys(documents).map(name => [name, []])
  );
  const rows = markdown.split(/\r?\n/).filter(line => line.startsWith('|'));
  for (const row of rows.slice(2)) {
    const cells = row
      .split('|')
      .slice(1, -1)
      .map(cell => cell.trim());
    const [page, run, rule, target, original, fork, issue] = cells;
    assert.ok(
      cells.length === 7 &&
        Object.hasOwn(documents, page) &&
        original !== fork &&
        /^\d+$/.test(issue) &&
        fixedIssues.includes(
          `https://github.com/dequelabs/axe-core/issues/${issue})`
        ),
      row
    );
    for (const [sign, type] of [
      ['-', original],
      ['+', fork]
    ]) {
      if (type !== 'omitted') {
        const node =
          type === 'inapplicable' ? '' : ' ' + JSON.stringify([target]);
        expected[page].push(`run ${run} ${sign} ${rule} ${type}${node}`);
      }
    }
  }
  return expected;
}

async function scan(browser, content, source, mutations) {
  const page = await browser.newPage();
  try {
    await page.route(/^https?:/, route => route.abort());
    await page.addInitScript(() => {
      window.setInterval = () => 0;
    });
    await (content instanceof URL
      ? page.goto(content.href, { waitUntil: 'networkidle' })
      : page.setContent(content));
    if (content === overlappingPage) {
      await page.locator('svg text.description').evaluateAll(labels => {
        labels[0].id = 'low';
        labels[1].id = 'high';
      });
    }
    for (const frame of page.frames()) {
      await frame.evaluate(source);
    }
    if (mutations) {
      const run = () =>
        page.evaluate(() =>
          window.axe.run(document, {
            rules: { 'aria-hidden-body': { enabled: false } },
            xpath: true,
            ancestry: true
          })
        );
      const before = await run();
      await page.evaluate(mutatePage, mutations);
      return [before, await run()].map(withoutTimestamp);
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
    return results.map(withoutTimestamp);
  } finally {
    await page.close();
  }
}

function withoutTimestamp(result) {
  return { ...result, timestamp: undefined };
}

const changedRuleText = {
  'aria-required-children': {
    description:
      'Ensure elements with an ARIA role that require child roles contain them and no disallowed children',
    help: 'Certain ARIA roles must contain particular children and no disallowed children'
  },
  'frame-title-unique': {
    description:
      'Ensure <iframe> and <frame> elements with different content have a unique accessible name',
    help: 'Frames with different content must have a unique accessible name'
  },
  'label-title-only': {
    description:
      'Ensure that every form element has a visible label and is not solely labeled using hidden labels or the title attribute'
  }
};

function expectedMutationReport(result) {
  result.testEngine.version = require('../../package.json').version;
  for (const rule of categories.flatMap(type => result[type])) {
    Object.assign(rule, changedRuleText[rule.id]);
    if (rule.id === 'duplicate-id-aria') {
      for (const node of rule.nodes) {
        for (const check of node.any) {
          if (check.id === rule.id) {
            check.data = { id: check.data };
          }
        }
      }
    }
  }
  return result;
}

function getOutcomes(result) {
  return categories.flatMap(type =>
    result[type].flatMap(({ id, nodes }) =>
      nodes.length
        ? nodes.map(({ target }) => `${id} ${type} ${JSON.stringify(target)}`)
        : `${id} ${type}`
    )
  );
}

function getDifferences(actualRuns, expectedRuns) {
  assert.equal(actualRuns.length, expectedRuns.length);
  return actualRuns.flatMap((actualRun, run) => {
    const actual = getOutcomes(actualRun);
    const expected = getOutcomes(expectedRuns[run]);
    const differences = [];
    for (const outcome of actual) {
      const index = expected.indexOf(outcome);
      if (index === -1) {
        differences.push(`run ${run} + ${outcome}`);
      } else {
        expected.splice(index, 1);
      }
    }
    return differences.concat(
      expected.map(outcome => `run ${run} - ${outcome}`)
    );
  });
}

test('preserves stock help when only a rule description changed', () => {
  const report = expectedMutationReport({
    testEngine: {},
    passes: [{ id: 'label-title-only', help: 'stock help' }],
    violations: [],
    incomplete: [],
    inapplicable: []
  });
  assert.equal(report.passes[0].help, 'stock help');
});

test('rejects differences without a listed upstream fix', () => {
  const row =
    '| layered | 1 | button-name | #save | passes | violations | 99999999 |';
  assert.throws(
    () => documentedDifferences(`| header |\n| --- |\n${row}`),
    /99999999/
  );
});

test('compares with the published upstream release', () => {
  assert.equal(stock.version, '4.14.1');
  assert.equal(require('axe-core-stable/package.json').version, '4.14.1');
});

test('detects a repeated target even when it also appears in stock', () => {
  const node = { target: ['#save'] };
  const result = nodes => ({
    violations: [{ id: 'button-name', nodes }],
    passes: [],
    incomplete: [],
    inapplicable: []
  });
  assert.deepEqual(getDifferences([result([node, node])], [result([node])]), [
    'run 0 + button-name violations ["#save"]'
  ]);
});

test('has the package version, on the minor version and with the rules of axe-core', () => {
  const { version } = require('../../package.json');
  const getMinor = fullVersion => fullVersion.split('.', 2).join('.');
  assert.equal(getMinor(version), getMinor(stock.version));
  assert.deepEqual(
    canary.getRules().map(({ ruleId }) => ruleId),
    stock.getRules().map(({ ruleId }) => ruleId)
  );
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
          const [full, minified] = [
            await scan(browser, content, builds[0].source),
            await scan(browser, content, builds[1].source)
          ];
          assert.deepEqual(minified, full);
          for (const upstream of [stock, canary]) {
            const expected = await scan(browser, content, upstream.source);
            assert.notEqual(expected[0].violations.length, 0);
            assert.deepEqual(
              getDifferences(full, expected).sort(),
              fixedInThisPackage[name].toSorted(),
              `${name} against ${upstream === stock ? 'stable' : 'canary'}`
            );
          }
        }
      } finally {
        await browser.close();
      }
    });
    test(`matches stock before and after mutations in ${browserType.name()}, seed ${seed}`, async () => {
      const browser = await browserType.launch();
      try {
        for (const [index, { html, mutations }] of mutationCases(
          seed,
          8
        ).entries()) {
          const expected = (
            await scan(browser, html, stock.source, mutations)
          ).map(expectedMutationReport);
          for (const [bundle, build] of builds.entries()) {
            const actual = await scan(browser, html, build.source, mutations);
            assert.deepEqual(
              actual,
              expected,
              `AXE_PARITY_SEED=${seed} bun run test:parity; case ${index}, ${bundle ? 'axe.min.js' : 'axe.js'}`
            );
          }
        }
      } finally {
        await browser.close();
      }
    });
  }
});
