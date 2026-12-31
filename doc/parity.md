# Expected differences from axe-core

This table is the input to `bun run test:parity`. Both published 4.14.1 and the pinned canary must differ from the fork in exactly these outcomes, in all three engines. Extra, missing or repeated differences fail CI. Each row must cite an issue in [the list of fixed bugs](fixed-axe-issues.md). A speed change must not add rows.

Run 0 enables every rule. Run 1 asks for WCAG results and limits passes. Run 2 repeats run 0 after changing the page. An inapplicable rule has no target. “omitted” means the rule or target is absent, not a pass.

| Page        | Run | Rule                    | Target | Upstream     | Fork       | Issue |
| ----------- | --- | ----------------------- | ------ | ------------ | ---------- | ----- |
| dialog      | 1   | aria-hidden-body        | body   | passes       | omitted    | 5593  |
| layered     | 1   | aria-hidden-body        | body   | passes       | omitted    | 5593  |
| overlapping | 1   | aria-hidden-body        | body   | passes       | omitted    | 5593  |
| dialog      | 2   | css-orientation-lock    | html   | inapplicable | incomplete | 5468  |
| dialog      | 2   | document-title          | html   | inapplicable | passes     | 5468  |
| dialog      | 2   | html-has-lang           | html   | inapplicable | passes     | 5468  |
| dialog      | 2   | html-lang-valid         | html   | inapplicable | passes     | 5468  |
| dialog      | 2   | landmark-one-main       | html   | inapplicable | passes     | 5468  |
| dialog      | 2   | page-has-heading-one    | html   | inapplicable | passes     | 5468  |
| overlapping | 0   | color-contrast          | #low   | incomplete   | passes     | 1819  |
| overlapping | 0   | color-contrast          | #high  | incomplete   | passes     | 1819  |
| overlapping | 1   | color-contrast          | #low   | incomplete   | omitted    | 1819  |
| overlapping | 1   | color-contrast          | #high  | incomplete   | omitted    | 1819  |
| overlapping | 2   | color-contrast          | #low   | incomplete   | passes     | 1819  |
| overlapping | 2   | color-contrast          | #high  | incomplete   | passes     | 1819  |
| overlapping | 2   | color-contrast-enhanced | #low   | passes       | violations | 1819  |
| overlapping | 2   | color-contrast-enhanced | #high  | passes       | violations | 1819  |

## Body visibility

Browsers ignore `aria-hidden` on the body. The fork disables this rule by default ([axe issue 5593](https://github.com/dequelabs/axe-core/issues/5593)). Runs 0 and 2 enable it explicitly.

## Modal page rules

[Opening the dialog does not exempt the page](../README.md#what-is-different). The change for [axe issue 5468](https://github.com/dequelabs/axe-core/issues/5468) keeps the page itself out of the inert background. The orientation check runs but cannot determine a result here.

## SVG text

The two slider descriptions have stable IDs because their x coordinates depend on font metrics. The fork checks the painted SVG text ([axe issue 1819](https://github.com/dequelabs/axe-core/issues/1819)). Run 1 truncates passes. Run 2 changes the background, so the enhanced contrast threshold matters.

## Generated pages

The table never applies to generated pages. In each browser, eight pages change label associations, accessible names, image alternatives, visibility and sibling order between two scans. Both bundles must match the full 4.14.1 reports, including check data, node order, selectors, HTML, paths and related nodes. All builds disable `aria-hidden-body` here; the table tests its default separately.

The comparison ignores timestamps and expects the package version. It expects the [documented duplicate-ID data shape](../README.md#what-is-different) for `duplicate-id-aria`: the same ID inside an object. Five wording changes are pinned independently of the build in `changedRuleText`: help and descriptions for `aria-required-children` and `frame-title-unique`, and the description for `label-title-only`. No generated outcome changes are allowed.

CI uses the workflow run number as the seed. A rerun uses the same seed. To reproduce a failure locally, build first and run `AXE_PARITY_SEED=123 bun run test:parity` with the seed from the test name. Without the variable the seed is 1.
