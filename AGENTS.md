# fast-axe-core

A copy of [axe-core](https://github.com/dequelabs/axe-core) 4.14.1 that runs faster and has reported bugs fixed. `lib/` is axe-core's code with those changes on top.

**The one promise:** `axe.run()` gives the same result as `axe-core`, except where a bug reported to axe-core is fixed. A speed change that changes a result is a bug. `README.md` ("What is different") and `doc/fixed-axe-issues.md` list the differences.

A fix needs an open axe-core issue with a clear right answer: from its maintainers, a specification or what browsers do. Leave out what the maintainers have not decided. Do not add rules. Add a test that fails without the fix, a line in `doc/fixed-axe-issues.md`, and the outcome to `fixedInThisPackage` in `parity.test.mjs` if that test meets it.

In commit messages, write "axe issue 123" and never a link or `#123`, because GitHub would post a note on that issue.

## Commands

Use Bun only. `packageManager` in `package.json` sets the version. `bunfig.toml` makes the tools run on Bun too, so Node.js is not needed.

| Command                                           | What it does                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------ |
| `bun run build`                                   | Builds `axe.js` and `axe.min.js`. All tests use these files, so build first.   |
| `bun run test:parity`                             | Compares both bundles with stock on fixed and generated pages in 3 browsers.   |
| `bun run fuzz`                                    | Compares two builds on random pages. Without builds it uses `axe-core`.        |
| `bun run test:unit`                               | axe-core's unit and rule tests. Needs Chrome.                                  |
| `bun run test:unit:commons`                       | One group. Others: `core`, `checks`, `rule-matches`, `api`, `integration`, ... |
| `bun run test:unit --files 'test/core/base/*.js'` | Some files.                                                                    |
| `bun run test:tsc`                                | Checks the types.                                                              |
| `bun run test:jsdom` / `test:node`                | Runs axe-core without a browser.                                               |
| `bun run test:locales` / `test:virtual-rules`     | Small checks that need no browser.                                             |
| `bun run test:build`                              | Tests the build scripts.                                                       |
| `bun run test:integration`                        | axe-core's full-page tests. Needs Chrome and a free port 9876.                 |
| `bun run test:act` / `test:apg`                   | Outside test pages (ACT rules, ARIA practices). Needs Chrome.                  |
| `bun run eslint` / `bun run fmt`                  | Lints the code / formats it.                                                   |

- Use `bun run test`, not `bun test`. The second one skips the script in `package.json`.
- `bun run test` runs only `test:tsc` and `test:unit`. Run the others by name.
- CI runs the build and `test:parity` on Linux and Windows, and `test:unit` on Linux. Lint and types are not checked in CI: run them yourself.
- `fixedInThisPackage` reads [doc/parity.md](doc/parity.md). Add an exact outcome only for a documented bug fix, never for speed. Replay generated pages with `AXE_PARITY_SEED=123 bun run test:parity` using the failing seed.
- `fuzz` options: `--seed=1 --cases=300 --browser=chromium --only=12,40 --workers=2`. To compare two other builds, add `stock=old.js mine=new.js`. For each kind of difference it prints a command that repeats the first case; add `stock=` and `mine=` again if you used them. Exit code 1 means a different result, 2 means the test itself broke. "Unstable" cases did not repeat and are not counted.
- On a shared Mac, run one heavy command at a time (build, test suites, `fuzz`, benchmarks), also when there are more agents: `lockf -k /tmp/axe-fast-heavy.lock bun run test:parity`. It waits for its turn, and the wait counts for the timeout of your tool. Do not use more than 2 browsers at once.
- With several open branches, push a change to Markdown together with the code. Each push to a pull request runs all tests again.

## Speed changes

1. **Measure first.** Build the unchanged checkout. Save `axe.js` and `axe.min.js` in a fresh directory under `tmp/` before rebuilding. Time `axe.run()` on a real page and find where it spends the time.
2. **State the assumption.** What will you reuse or skip? When does axe-core read it? What can change before the last caller uses it? Check other rules that use the same helper.
3. **Test the assumption before editing `lib/`.** Make a small page where the assumption is false. For example, move a button under a new parent during a check, reorder siblings between `axe.setup()` and `axe.runPartial()`, or change a label between runs. Pick the timing that matters. Verify the old result first. If the shortcut needs a guard, check that the test fails without it and passes with it.
4. **Keep the original path when uncertain.** A new parent missing from an index is not proof that there is no parent. Do not use a saved text length as an offset into a live text node that may have shrunk. Reuse axe-core's parser when the same whitespace rules apply.

Compare the affected result with published axe-core 4.14.1 and with the saved build. Check the actual nodes, order, targets, HTML and check data, not just violation counts. Preserve documented fixes. Never add a parity exception, drop a field or weaken a test to make a speed change pass. Handle any new bug fix separately.

## After a change in `lib/`

1. `bun run build`
2. `bun run test:parity`
3. `bun run fuzz --browser=all stock=old.js mine=axe.js`, replacing `old.js` with the path to the saved pre-change `axe.js`. Without `stock=`, it also reports every fixed bug.
4. The `test:unit:*` group for the folder you changed
5. `bun run eslint` and `bun run fmt`

For speed changes, run the focused case on both bundles. Fixed-page parity compares rule outcomes and targets, not every report field. Changes between scans do not test what happens during a scan. Add a case in `test/parity/` for browser-dependent behavior and run it in all three engines. Run `bun run test:jsdom` for changes to setup, teardown or DOM access outside a browser.

Time `axe.run()` on the same pages with the same options, alternating old and new builds. Report the assumption, the test that breaks it, any differences and the timings (runs, median and range) in the PR. If a result changes or the gain is smaller than the noise, revert the shortcut.

## How the code is laid out

- `lib/core/`: the engine. `base/` has rules, checks and virtual nodes. `utils/` has helpers that do not use `commons`. `public/` is the API.
- `lib/core/utils/get-selector/`: builds the unique selectors. `precompute.js` reads the page once and `generate.js` uses what it found.
- `lib/commons/`: helpers for checks and rules (`dom`, `color`, `text`, `aria`, ...).
- `lib/checks/`, `lib/rules/`: one JSON file each, plus functions in `*-evaluate.js`, `*-after.js` and `*-matches.js`.
- `lib/standards/`: ARIA and HTML data.
- `test/` mirrors `lib/`. `test/parity/` is only in this project.
- Generated by the build and not in Git: `axe.js`, `axe.min.js`, `gather-internals.js`, `lib/core/base/metadata-function-map.js`. Generated but in Git: `locales/_template.json`, `doc/rule-descriptions.md`, `doc/aria-supported.md`.

Import limits, checked by `bun run eslint`:

- Only `core/imports/` imports npm packages.
- `core/utils/` does not import `commons`, `checks`, `rules` or `core/public`, and does not use virtual nodes, apart from a few files listed in `eslint.config.js`.
- `core/public/` does not import `commons`, `checks` or `rules`. `core/reporters/` imports only utils.
- `commons/` does not import `checks` or `rules`.
- `standards/` files import nothing, apart from `index.js`.

## Easy ways to break the promise

- **Caches.** Keep page data only while axe is running. Use `memoize` or `cache` for code that runs only inside a run, and `memoizeDuringRun` for helpers that can also be called from outside. Between runs the page changes, and an old answer is a wrong answer. `axe.runPartial` keeps answers only while its rules run in one go, because the page can change before the results are read. It keeps nothing extra when it reuses the tree of `axe.setup`, because that tree can hold old sizes. XPaths are kept only inside `withKnownPaths`: do not wait for anything there.
- **Selectors after setup.** When `runPartial` reuses a tree, the tree still decides which nodes the rules see. Read attribute names and sibling positions for their selectors from the DOM. Even if the element count is unchanged, the order may differ.
- **Ids that change during a run.** `look-up-by-id.js` answers from an index only while a `MutationObserver` has seen no change to ids, `for`, `aria-owns` or the elements, and `teardown` disconnects it. After a change it searches the page again. It also searches for ids with a NUL or half a surrogate pair, where a selector does not mean the same as the attribute, and when a test has replaced `MutationObserver` with a stub. `getExplicitLabels` keeps its first answer for the whole run.
- **Tree that grows.** The grid makes virtual nodes for elements outside the flat tree, such as children of a shadow host without a slot. From then on `getNodeFromTree` finds them, so an answer that depends on the node of another element (a name, a reference) can change during a run. Use `memoizeByTree` for those, and do not move the moment when the grid is made on a page with a shadow root. `getOwners` reads all owners at the first question and keeps them for the run, so shortcuts that skip a visibility question must ask `canGridAddOwned` first.
- **Shared arrays.** A cached array must not reach code that changes it. `getExplicitLabels` returns a copy because `multiple-label-evaluate.js` adds to the array.
- **Dropped related nodes.** `drop-filtered-related-nodes.js` decides before the frames are merged what `duplicate-id-after` will keep. The merge sorts by `nodeIndexes`, and with more than one `include` the checks do not run in that order. So keep the choice there and out of `duplicate-id-evaluate.js`. It also leaves checks with another `after` alone.
- **Icon fonts.** Do not cache `hasRealTextChildren` in `color-contrast-matches.js`. Icon font detection counts how often it is asked about each font. For the same reason `rule.js` does not show hidden elements to that function, nor to a `matches` function from outside, which may not expect them.
- **Animations.** `getAnimations` of an element that has one lists all animations of the page, which takes 50 ms on a page with a thousand. So `create-grid.js` stops asking elements once it has the list. Time a change at least 10 times on a page with transitions: such a cost can show up in only some of the runs.
- **Hidden elements.** Measuring an element, or reading its styles, is slow when the browser has skipped it, as in a closed `details`. Ask first if an ancestor hides it. An `area` is different: its image decides if it is visible.
- **Plain backgrounds.** `get-plain-backdrop.js` skips the stack of elements only when all elements at the position of a text are its ancestors and are painted in tree order. The root paints the whole canvas, also when it has no size and is not in the grid. Colors are rounded each time they are blended, so a second transparent color needs the stack.
- **Rects.** The only client rect of an element is also its bounding rect, but not when a page has replaced one of the two methods, on a prototype or on a single element. A proxy also prints `[native code]`, but not the method name. Remember the checked methods, not just a yes or no, because a page can replace them during a run.
- **Turn after each rule.** `next-task.js` gives the page a turn with a `MessageChannel`, because browsers slow down `setTimeout` in a hidden tab and after a few timers in a row. Keep the timer beside it: happy-dom has a `MessageChannel` that never delivers. Close the channel after the last task, or Node.js does not exit.
- **Minifier.** It breaks a function that names a parameter and also reads `arguments`: `axe.js` then works, but `axe.min.js` does not. Use `arguments[0]` there, as in `memoize.js`.
- **Broken media.** Media that cannot load used to cost the whole preload timeout. `preload-media.js` now rejects a second after the last error, with the result of a timeout: the later rules get no assets. The delay is for pages that load other media after an error, and because a load that has just started looks the same as a failed one. It still waits for the timeout when the media or a `source` has an `onerror`, when the page has already tried a new load or added a `source` during the wait, and when other media has no `controls` or `loop`, because it can play in that time, and `no-autoplay-audio` looks at what is left of it. A listener added with `addEventListener` cannot be seen, and neither can an `onerror` that the page removed before the run, so a first repair later than the delay is missed.
- **Sides of a rect.** Each side of a `DOMRect` takes a call into the browser. Code that looks at many rects reads them once, with `get-bounds.js`.
- **Tree order.** The stacking sort puts a node above its ancestors without comparing styles, unless a negative `z-index` can pull it behind them. The lists in the selector map are in tree order too, apart from those put together for `:is()`.
- **Elements that move during a run.** axe-core reads the current parent and siblings when building a selector, but matches candidates against the tree from the start of the run. Keep that index. Reuse whole selectors, ancestor paths and sibling ranges only while no child list in the document or its shadow roots has changed.
- **Hostile pages.** A form control named `attributes` hides the real DOM property of its form. Page scripts can replace built-ins: prototype.js replaces `Array.from`, and its version returns nothing for a `Set` or `Map`, so spread those instead. Where axe-core survives that, this code must too.
- **Empty labels.** Some browsers give a form control an empty name when its only label is empty, and ignore its title, placeholder, value and content. `hasOnlyEmptyLabels` finds these controls. A custom element can have any value in its own `labels` property, so read `labels` only from native controls.
- **Autoplay.** `no-autoplay-audio` judges what is left of the media, which keeps playing while axe loads stylesheets, so a shorter wait can change its result. `audit.js` skips the wait only when time cannot matter: the media loops, has controls and a known duration, or has ended. A duration above the limit is not enough: for an MP3 of 7 seconds, Chromium can report 13 and still end after 7.
- **CSS text.** Icon fonts also use normal letters, so one letter or symbol from `::before` or `::after` is never a name. It needs review. An accent does not make it two letters, but a vowel sign, as in Hindi or Thai, does.
- **Form-associated custom elements.** In an extension's isolated world `isFormAssociated` cannot see the element's definition. It then knows only the elements that have a captured label.
- **Order of the stack.** The stacking sort can compare elements in a way that has no single right order, so the answer depends on the input order and on the sort of the browser. In Chromium 160 that sort gives another order once it has run about a thousand times, so a build that sorts less can differ from `main`. If `fuzz` finds a difference in `color-contrast`, repeat it with one fixed sort in both builds before you call it a bug. Do not change the order or the kind of array in `get-rect-stack.js` without `fuzz` in WebKit.
- **jsdom.** Some versions treat `label[for="null"]` in their own way. That is why `get-explicit-labels.js` and `look-up-by-id.js` ask for it separately.
- **Fallback roles.** In axe's own selectors (`matches`, `querySelectorAll`, rule selectors), `[role=x]` also matches when `x` is the first valid role in the attribute, in any letter case. This is unlike CSS. A list whose first valid role is a `doc-*` role counts as that role alone. As in axe-core, `tokenList` does not split at a single tab or newline. Keep `getFallbackRole` in `core/utils/matches.js` and `getExplicitRole` in step.
- **Frames that cannot answer.** `is-unreachable.js` skips the ping wait only for a frame that no message of axe can reach. A frame without access to its document is not proof: `document.domain` and the `Document-Isolation-Policy` header also block access to a frame of the same origin, which still gets messages. So it also asks for `originAgentCluster` and a `src` of another origin. Known gap: when a frame with a `src` of another origin ends up on our origin, through a redirect or its own navigation, and sends that header, it looks the same as a frame of another origin and is skipped, although axe in it could answer. If reading `contentDocument` throws, keep waiting. `when-unanswered.js` checks a readable frame only when its window has no `axe` property. A page can intercept and replay a ping or reply later, so give a frame with axe the full ping timeout. axe answers inside the `message` event of its ping, so an answer is posted before a timer set in that event fires. If no answer was handled by then, that timer posts one more message to the page. The HTML standard never reorders tasks of one task source, so when this message comes first, no direct answer was delivered. Do not rely on the order of anything else, such as timers against messages. Match the ping by its channel, because the page and other copies of axe also send messages.
- **Deep tables.** `traverse` calls itself for each cell and runs out of stack in a column of about 6,500 to 10,000 cells. `th-has-data-cells` then reports an error, as in axe-core. A loop would turn that into a pass.
- **Options in results.** `toolOptions` in the result holds the caller's options. Do not put internal settings in that object.
- **Browser targets.** `.babelrc` sets Chrome 111, Firefox 115 and Safari 16.4. There are no polyfills, so do not use newer APIs in `lib/`.

## Style

- Do not add comments. Put a fact that the code cannot show in this file. Keep axe-core's own comments, license notices and lint directives.
- Keep the difference from axe-core small. Do not rename, move or tidy its code, because each changed line can conflict with the next release. To see the whole difference: `git diff v4.14.1 -- lib`.
- Put the default export right after the imports. Return early. File names are in kebab-case.
- Use the virtual node for attributes and properties (`vNode.attr()`, `vNode.props`), except in `core/utils/`. Use the real element only for DOM calls.
- Commit messages follow `type(scope): subject`, for example `perf(create-grid): reuse the stacking order`.

## Move to a new axe-core release

Follow "Work on it" in `README.md`. In short: merge the tag, keep the files that are deleted here deleted, set the new version of `axe-core` in `devDependencies` and in the docs, then run every test above.

## More

- `README.md`: how to use the package, speed numbers and known differences.
- `doc/API.md`, `doc/developer-guide.md`, `doc/rule-development.md`: axe-core's own docs. Parts about its pull requests and releases do not apply here.
