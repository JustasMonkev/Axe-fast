import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { JSDOM } from 'jsdom';
import { mutatePage, mutationCases } from './mutations.mjs';

test('a seed reproduces both the pages and edits even in a longer run', () => {
  const cases = mutationCases(42, 4);
  assert.equal(cases.length, 4);
  assert.deepEqual(mutationCases(42, 6).slice(0, 4), cases);
  const other = mutationCases(43, 4);
  assert.notDeepEqual(
    cases.map(c => c.html),
    other.map(c => c.html)
  );
  assert.notDeepEqual(
    cases.map(c => c.mutations),
    other.map(c => c.mutations)
  );
});

test('edits survive browser serialization and change live names, visibility and order', () => {
  for (const { html, mutations } of mutationCases(42, 4)) {
    const { document } = new JSDOM(html).window;
    const first = document.querySelector('input');
    const counts = () => [
      [...document.querySelectorAll('label')].filter(label => label.control)
        .length,
      document.querySelectorAll('button[aria-labelledby]').length,
      document.querySelectorAll('img[alt]').length,
      document.querySelectorAll('[hidden]').length
    ];
    const before = counts();
    vm.runInNewContext(`(${mutatePage})(${JSON.stringify(mutations)})`, {
      document
    });
    assert.notEqual(document.querySelector('input'), first);
    counts().forEach((value, i) => assert.notEqual(value, before[i]));
  }
});
