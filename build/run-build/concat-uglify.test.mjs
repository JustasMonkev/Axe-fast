import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runUglify } from './concat-uglify.mjs';

test('runUglify keeps legal comments and drops the others', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'concat-uglify-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(
    path.join(root, 'axe.js'),
    `/*! axe v1.2.3 */
(function (window) {
  /*! Credit: Some Library, MIT License */
  window.a = 1;
  /** @license Other Library */
  window.b = 2;
  var escape = (() => {
    /*! Credit: Merged Away, MIT License */
    var from = /-/g;
    return s => s.replace(from, '');
  })();
  window.d = escape;
  /* plain comment */
  window.c = 3;
})(window);`
  );

  runUglify({ root }, ['']);

  for (const file of ['axe.js', 'axe.min.js']) {
    const code = fs.readFileSync(path.join(root, file), 'utf8');
    assert.equal(code.match(/! axe v1\.2\.3/g).length, 1, file);
    assert.match(code, /! Credit: Some Library, MIT License/, file);
    assert.match(code, /! Credit: Merged Away, MIT License/, file);
    assert.match(code, /@license Other Library/, file);
    assert.doesNotMatch(code, /plain comment/, file);
  }
});
