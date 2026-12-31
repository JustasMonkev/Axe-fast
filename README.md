# fast-axe-core

[axe-core](https://github.com/dequelabs/axe-core) 4.14.1, made faster and with reported bugs fixed. Same rules and same API. The results differ only where a bug is fixed.

This is a modified copy of axe-core. It is not made or supported by Deque.

## Use it

```sh
npm install @justasmonkev/fast-axe-core
```

```js
const axe = require('@justasmonkev/fast-axe-core');
```

Use it like axe-core. The files have the same names: `axe.js`, `axe.min.js`, `axe.d.ts` and `locales/`.

### In a tool that uses axe-core

Tools such as `@axe-core/playwright` and `jest-axe` bring their own axe-core. Replace it with an override in `package.json`:

```json
"overrides": {
  "axe-core": "npm:@justasmonkev/fast-axe-core@4.14.2"
}
```

With pnpm, put `overrides` in `pnpm-workspace.yaml`. Then delete `node_modules` and the lock file, and install again. If you skip that, the tool can keep the old axe-core without a warning. To check, run `npm ls axe-core`: every line must say `fast-axe-core`.

The override also replaces the axe-core version the tool asked for, so its results can change more if that version was not 4.14.1.

## Speed

Time of one `axe.run()` with all WCAG rules, on saved copies of real pages (Chromium, Apple silicon Mac, middle of 7 runs):

| Page            | axe-core | fast-axe-core |
| --------------- | -------: | ------------: |
| GitHub          |  3041 ms |        652 ms |
| npm docs        |  1885 ms |        447 ms |
| Wikipedia table |   638 ms |        155 ms |
| WCAG            |   456 ms |        144 ms |
| MDN             |   242 ms |         85 ms |
| GOV.UK          |    56 ms |         30 ms |

With default settings, which also run best practices and list everything that passes, the GitHub page takes 681 ms instead of 3145 ms.

Loading the script into a page takes about 20 ms instead of 38 ms.

## What is different

- 114 open axe-core issues are fixed and 11 are partly fixed. [This list](doc/fixed-axe-issues.md) names them. Some fixes find new problems on a page, and some remove false ones.
- `aria-hidden-body` is deprecated and off, because browsers ignore `aria-hidden` on the `body` of a page.
- `aria-required-attr` passes `role="heading"` without `aria-level`, as axe-core's maintainers decided, because it counts as level 2. The W3C test example for this still expects a failure, so `test:act` skips that example.
- While a modal dialog is open, rules about the page itself, such as `html-has-lang` and `document-title`, still run. axe-core skips them on pages without frames.
- It includes fixes from axe-core through `a2d21d2`. Compared with that build, it checks visible first-line text and phonetic letters in labels, and still checks the role of a label whose control is outside the flattened tree.
- It needs Chrome 111, Firefox 115 or Safari 16.4, or newer. It needs Node.js 18 or newer.
- A form control named like a DOM property, such as `<input name="style">` or `<input name="parentNode">`, makes axe-core crash, hang or skip the content of the form. Here the form is tested like any other.
- When axe-core fails or times out in a frame, the whole run fails. Here `frame-tested` reports that frame as `incomplete`, unless that rule is off or `debug` is on. `heading-order` passes the first heading after a frame without results, also with `iframes: false`.
- A frame is reported as not tested, although axe in it could answer, when its `src` has another origin, it ends up on the origin of the page through a redirect or its own navigation, and that document sends a `Document-Isolation-Policy` header. axe-core tests it.
- When a stylesheet answers with an error status, `css-orientation-lock` is `incomplete` instead of `passes`. A lock found in another stylesheet is still a violation.
- Transparent text with a visible `-webkit-text-stroke`, or with a background clipped to the text, counts as visible, and text in an SVG is visible when its `fill` or `stroke` is. axe-core looks only at the text color and the shadow.
- When autoplay media cannot load, `axe.run()` stops waiting for it one second after the last error, not after 10 seconds. If the page loads other media later than that, without an `onerror` or an earlier attempt during the wait, `no-autoplay-audio` and `css-orientation-lock` are `incomplete` where axe-core can still test them.
- `runOnly: '<all>'` runs every rule.
- `axe.runVirtualRule()` works for rules that search the whole page, such as `landmark-no-duplicate-main`.
- In a table with about 6,500 to 10,000 rows, `th-has-data-cells` can give a result where axe-core runs out of stack and reports the table as `incomplete`. Larger tables are still `incomplete`.
- In jsdom, `object-alt` gives a result instead of an error.
- When an element throws while axe-core reads the page, the error names that element.
- `axe.run()` finishes when fake timers are installed after the script is loaded.
- In WebKit, color contrast results for large pages with overlapping elements change from run to run in axe-core. They still do here, but not always in the same way.
- The check data of `duplicate-id`, `duplicate-id-active` and `duplicate-id-aria` is an object, not a string. Its `id` holds the id.
- In the output of `axe.runPartial()`, only the first element with an id has related nodes in these three checks. The report of `axe.finishRun()` lists only that element. It lists the others too, without related nodes, when the rule throws an error in another frame, or when only the top page has a custom `after` for these checks. The same goes for `axe.run()` on a page with frames.
- Classes exported by axe-core, such as `axe.AbstractVirtualNode`, are native classes. Code compiled to ES5 can't extend them.
- `sri-history.json` is not included, because its hashes are for the axe-core files.

The version is the axe-core version it is built from.

## Work on it

Needs [Bun](https://bun.sh) 1.5.0. Node.js is not needed.

```sh
bun install
bun run build
bun run playwright-core install --only-shell chromium firefox webkit
bun run test:parity   # compares both bundles on fixed and changing pages
bun run fuzz          # compares two builds on random pages, see AGENTS.md
bun run test:unit     # the axe-core tests
```

Every pull request runs [the parity checks](doc/parity.md) in Chromium, Firefox and WebKit against published axe-core 4.14.1. The fixed pages also run against the pinned canary. A speed change must pass without adding exceptions. Keep the before-and-after fuzz comparison in [AGENTS.md](AGENTS.md) as well.

`test:unit` needs Chrome, in a version close to that of `chromedriver` in `devDependencies`.

To move to a new axe-core release, merge its tag:

```sh
git remote add upstream https://github.com/dequelabs/axe-core.git
git fetch upstream --tags
git merge v4.14.1
```

Leave out the files that are deleted here, such as the workflows of axe-core. Update `axe-core-stable`, the release assertion in `test/parity/parity.test.mjs`, the pinned `axe-core` comparison and the docs together. Review the expected differences and run the tests again.

## License

[MPL-2.0](LICENSE), like axe-core. [LICENSE-3RD-PARTY.txt](LICENSE-3RD-PARTY.txt) covers the libraries inside the built files.
