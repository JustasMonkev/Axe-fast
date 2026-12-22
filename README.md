# fast-axe-core

[axe-core](https://github.com/dequelabs/axe-core) 4.14, made faster. Same rules, same API, same results.

This is a modified copy of axe-core. It is not made or supported by Deque.

## Use it

```sh
npm install fast-axe-core
```

```js
const axe = require('fast-axe-core');
```

Use it like axe-core. The files have the same names: `axe.js`, `axe.min.js`, `axe.d.ts` and `locales/`.

To use it in a tool that already depends on axe-core, install it under that name:

```sh
npm install axe-core@npm:fast-axe-core
```

## Speed

@@SPEED@@

## What is different

- It needs Chrome 111, Firefox 115 or Safari 16.4, or newer. It needs Node.js 18 or newer.
- A form control named like a DOM method, such as `<button name="getBoundingClientRect">`, makes some axe-core rules crash and report `incomplete`. Here the same rule can finish, or name another step in its error.
- `sri-history.json` is not included, because its hashes are for the axe-core files.

The first two numbers of the version match axe-core. The last number can be higher, for fixes made here.

## Work on it

Needs Node.js 24 and pnpm.

```sh
pnpm install
pnpm run build
pnpm exec playwright-core install chromium firefox webkit
pnpm run test:parity   # same results as axe-core on fixed pages, in 3 browsers
pnpm run fuzz          # same results as axe-core on random pages
pnpm run test:unit     # the axe-core tests
```

To move to a new axe-core release, run `git fetch upstream --tags` and `git merge` with the release tag, set the new version of `axe-core` in `devDependencies`, and run the tests again. `upstream` is `https://github.com/dequelabs/axe-core.git`.

## License

[MPL-2.0](LICENSE), like axe-core. [LICENSE-3RD-PARTY.txt](LICENSE-3RD-PARTY.txt) lists the libraries inside the built files.
