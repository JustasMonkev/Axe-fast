/* eslint-disable */
// Seeded differential fuzzer for axe-core builds. Every axe result must be identical, down to order, data and messages.
// usage: pnpm run fuzz [--seed=1] [--cases=300] [--browser=chromium|firefox|webkit|all] [stock=a.js mine=b.js]
// Compares the published axe-core with axe.min.js unless two builds are named.
//   --dump         print the generated pages
//   --only=12,40   rerun just these cases      --workers=6     parallel pages        --shrink=20  seconds per shrunk failure (0 = off)
//   --max-fail=12  stop after N failing cases  --coverage      list rules/messages the pages reached
//   --no-commons   skip axe.commons/axe.utils probes, compare only axe.run and runVirtualRule results
// exit 0 = identical, 1 = mismatch, 2 = harness error
// Not counted, but always printed: "unstable" pages on which two copies of the first build disagree with each other, pages that move by
// themselves during a run, and rules that crash in both builds with different TypeError text. Stack traces and timestamps are ignored.
import { createRequire } from 'node:module';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import * as pw from 'playwright-core';
const require = createRequire(import.meta.url);

const argv = process.argv.slice(2);
const flag = (k, d) =>
  argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3) ??
  (argv.includes(`--${k}`) ? true : d);
const seed = Number(flag('seed', 1)),
  cases = Number(flag('cases', 300)),
  workers = Number(flag('workers', 6));
const shrinkSecs = Number(flag('shrink', 20)),
  maxFail = Number(flag('max-fail', 12)),
  only = flag('only');
const builds = argv
  .filter(a => !a.startsWith('--'))
  .map(a => {
    const i = a.indexOf('=');
    return { name: a.slice(0, i), src: fs.readFileSync(a.slice(i + 1)) };
  });
if (!builds.length) {
  builds.push(
    {
      name: 'axe-core',
      src: fs.readFileSync(require.resolve('axe-core/axe.min.js'))
    },
    {
      name: 'fast-axe-core',
      src: fs.readFileSync(new URL('../../axe.min.js', import.meta.url))
    }
  );
}
if (builds.length !== 2) {
  console.error('need exactly two builds: stock=a.js mine=b.js');
  process.exit(2);
}
const [A, B] = builds.map(b => b.name);

// ---------------------------------------------------------------- random page generator
function rng(s) {
  let a = s >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 5; i++) {
    next();
  }
  const r = {
    next,
    chance: p => next() < p,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: x => x[Math.floor(next() * x.length)]
  };
  r.some = (x, n) => Array.from({ length: n }, () => r.pick(x));
  r.num = (lo, hi) => {
    const v = lo + next() * (hi - lo);
    return r.chance(0.6) ? Math.round(v) : Number(v.toFixed(r.int(1, 3)));
  };
  return r;
}
const w = s => s.trim().split(/\s+/);
const PX =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const IDS = w('i0 i1 i2 i3 i4 i5 i6 i7 i8 i9 i10 i11 1 a.b x:y é main 9-z');
const CLASSES = w(
  'c0 c1 c2 c3 c4 c5 c6 c7 row btn w-1/2 md:flex 2x é [x] -- 👍 active'
);
const ROLES = w(
  'alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox comment complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading image img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term text textbox time timer toolbar tooltip tree treegrid treeitem doc-abstract doc-biblioentry doc-backlink doc-noteref doc-cover graphics-document graphics-symbol graphics-object widget landmark bogus'
);
const NAMED = {
  link: 1,
  button: 1,
  menuitem: 1,
  dialog: 1,
  alertdialog: 1,
  combobox: 1,
  listbox: 1,
  searchbox: 1,
  slider: 1,
  spinbutton: 1,
  textbox: 1,
  meter: 1,
  progressbar: 1,
  checkbox: 1,
  radio: 1,
  switch: 1,
  option: 1,
  tab: 1,
  tooltip: 1,
  treeitem: 1,
  img: 1,
  image: 1,
  heading: 1,
  menuitemcheckbox: 1,
  menuitemradio: 1,
  'graphics-document': 1,
  'graphics-symbol': 1
};
const CHILD = {
  list: 'listitem',
  menu: 'menuitem',
  menubar: 'menuitemradio',
  listbox: 'option',
  tablist: 'tab',
  tree: 'treeitem',
  grid: 'row',
  table: 'row',
  row: 'cell',
  rowgroup: 'row',
  radiogroup: 'radio',
  feed: 'article',
  treegrid: 'row',
  combobox: 'listbox',
  group: 'treeitem',
  suggestion: 'insertion'
};
const ARIA = {
  'aria-activedescendant': 'id',
  'aria-atomic': 'bool',
  'aria-autocomplete': ['none', 'inline', 'list', 'both', 'x'],
  'aria-braillelabel': 'text',
  'aria-brailleroledescription': 'text',
  'aria-busy': 'bool',
  'aria-checked': ['true', 'false', 'mixed', '', 'TRUE'],
  'aria-colcount': 'int',
  'aria-colindex': 'int',
  'aria-colspan': 'int',
  'aria-controls': 'ids',
  'aria-current': ['page', 'true', 'step', 'x', '', 'date'],
  'aria-describedby': 'ids',
  'aria-description': 'text',
  'aria-details': 'ids',
  'aria-disabled': 'bool',
  'aria-dropeffect': ['copy', 'move none'],
  'aria-errormessage': 'ids',
  'aria-expanded': ['true', 'false', 'undefined', '', 'yes'],
  'aria-flowto': 'ids',
  'aria-grabbed': 'bool',
  'aria-haspopup': ['true', 'menu', 'dialog', 'listbox', 'x', 'false'],
  'aria-hidden': ['true', 'true', 'false', '', 'TRUE'],
  'aria-invalid': ['true', 'false', 'grammar', 'x', ''],
  'aria-keyshortcuts': 'text',
  'aria-label': 'text',
  'aria-labelledby': 'ids',
  'aria-level': ['1', '2', '3', '0', '-1', '7', 'x', '2.5'],
  'aria-live': ['polite', 'off', 'x'],
  'aria-modal': 'bool',
  'aria-multiline': 'bool',
  'aria-multiselectable': 'bool',
  'aria-orientation': ['vertical', 'horizontal', 'undefined', 'x'],
  'aria-owns': 'ids',
  'aria-placeholder': 'text',
  'aria-posinset': 'int',
  'aria-pressed': ['true', 'false', 'mixed'],
  'aria-readonly': 'bool',
  'aria-relevant': ['additions', 'all', 'additions text'],
  'aria-required': 'bool',
  'aria-roledescription': 'text',
  'aria-rowcount': 'int',
  'aria-rowindex': 'int',
  'aria-rowspan': 'int',
  'aria-selected': 'bool',
  'aria-setsize': 'int',
  'aria-sort': ['ascending', 'none', 'x'],
  'aria-valuemax': 'int',
  'aria-valuemin': 'int',
  'aria-valuenow': 'int',
  'aria-valuetext': 'text',
  'aria-bogus': 'text',
  'ARIA-LABEL': 'text'
};
const WORDS = w(
  'Alpha beta Gamma delta one two three Submit Search Next page Close menu read more click here price total learn Account 42 3.14 A x OK Email name Password the of and'
);
const TEXTS = [
  '',
  ' ',
  '\n  ',
  '\u00a0',
  '\u200b',
  '👍',
  '👍🏽 ok',
  '日本語のテキスト',
  '한국어',
  'عربي',
  '★',
  '\ue001',
  '\u{1f600}\u{1f601}',
  '…',
  '×',
  '>',
  'X',
  'a\u00adb',
  '&amp;',
  '<b>',
  '$1,000.50',
  'e\u0301',
  'https://example.com/a?b=c',
  'İi',
  '\u202eabc\u202c',
  '𝒳𝒴',
  '!?',
  '- - -',
  'fi menu_open',
  'line one\nline two'
];
const BLEND = w(
  'normal multiply screen overlay darken lighten color-dodge color-burn hard-light soft-light difference exclusion hue saturation color luminosity'
);
const TAGS_PHRASING = w(
  'span b i em strong small code mark sub sup abbr cite q kbd label time u s ins del bdo data var dfn font a button'
);
const TAGS_FLOW = w(
  'div div div p section article aside header footer main nav h1 h2 h3 h4 h5 h6 ul ol dl blockquote pre figure address fieldset form center hr details dialog search hgroup menu'
);

function makeCase(seed, idx) {
  const r = rng(
      (Math.imul(seed, 0x9e3779b1) ^ Math.imul(idx + 1, 0x85ebca6b)) >>> 0
    ),
    { chance, pick, int, num, some } = r;
  const el = (t, a, c, s) => ({
    t,
    a: a ?? {},
    s: s ?? {},
    c: (c ?? []).flat(9).filter(x => x !== null && x !== undefined)
  });
  const channel = () =>
    pick([
      0,
      255,
      128,
      119,
      120,
      118,
      200,
      17,
      238,
      51,
      int(0, 255),
      int(0, 255)
    ]);
  const alpha = () =>
    pick([
      '0',
      '1',
      '0.5',
      '.1',
      '0.004',
      '0.996',
      '50%',
      '0.999',
      String(num(0, 1))
    ]);
  const grey = () => {
    const v = pick([118, 119, 117, 120, 89, 149, 148, 0, 255, 110]);
    return `rgb(${v},${v},${v})`;
  };
  function color(d = 0) {
    const p = () => num(0, 100),
      hue = () => num(-30, 390),
      none = v => (chance(0.05) ? 'none' : v);
    return pick([
      grey,
      grey,
      grey,
      () => `rgb(${channel()}, ${channel()}, ${channel()})`,
      () => `rgba(${channel()}, ${channel()}, ${channel()}, ${alpha()})`,
      () =>
        `rgb(${none(num(-20, 300))} ${num(0, 255)} ${num(0, 255)} / ${alpha()})`,
      () => '#' + some(w('0 3 7 8 a c f 5'), pick([3, 6, 4, 8, 3, 6])).join(''),
      () =>
        pick(
          w(
            'red white black gray silver navy yellow transparent rebeccapurple tomato WHITE CanvasText Canvas LinkText GrayText currentcolor lime'
          )
        ),
      () => `hsl(${hue()} ${p()}% ${p()}% / ${alpha()})`,
      () => `hsla(${hue()}, ${p()}%, ${p()}%, ${alpha()})`,
      () => `hwb(${hue()} ${p()}% ${p()}%)`,
      () => `lab(${none(p())}% ${num(-120, 120)} ${num(-120, 120)})`,
      () => `lch(${p()}% ${num(0, 150)} ${none(hue())})`,
      () =>
        `oklab(${num(0, 1)} ${num(-0.4, 0.4)} ${num(-0.4, 0.4)} / ${alpha()})`,
      () => `oklch(${num(0, 1)} ${num(0, 0.4)} ${none(hue())})`,
      () =>
        `color(${pick(w('srgb display-p3 srgb-linear a98-rgb prophoto-rgb rec2020 xyz xyz-d50'))} ${num(-0.1, 1.1)} ${num(0, 1)} ${none(num(0, 1))}${chance(0.3) ? ` / ${alpha()}` : ''})`,
      () =>
        d > 1
          ? 'red'
          : `color-mix(in ${pick(w('srgb oklab oklch hsl lab'))}, ${color(d + 1)} ${num(0, 100)}%, ${color(d + 1)})`,
      () => (d > 1 ? 'red' : `light-dark(${color(d + 1)}, ${color(d + 1)})`),
      () => `rgb(from ${pick(['red', '#abc', 'white'])} r g b / ${alpha()})`
    ])();
  }
  const len = () =>
    pick([
      `${num(0, 60)}px`,
      `${num(0, 4)}em`,
      `${int(0, 100)}%`,
      '0',
      'auto',
      `${num(1, 30)}px`,
      '24px',
      '23.9px',
      '24.4px'
    ]);
  const off = () =>
    pick([
      `${num(-40, 80)}px`,
      `${num(-10, 10)}px`,
      '0',
      '-9999px',
      '50%',
      'auto',
      `${num(-5, 5)}px`
    ]);
  const shadow = () =>
    `${num(-3, 3)}px ${num(-3, 3)}px ${chance(0.3) ? '' : `${num(0, 6)}px `}${chance(0.9) ? color() : ''}`;
  const outline = c =>
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0]
    ]
      .slice(0, pick([4, 8, 3]))
      .map(([x, y]) => `${x}px ${y}px ${pick(['0', '1px', '0.5px'])} ${c}`)
      .join(', ');
  const gradient = () =>
    pick([
      `linear-gradient(${pick(['to right, ', '45deg, ', ''])}${color()}, ${color()})`,
      `radial-gradient(${color()}, ${color()})`,
      `conic-gradient(${color()}, ${color()})`
    ]);
  const STYLE = {
    paint: [
      () => ['color', color()],
      () => ['background-color', color()],
      () => ['background', color()],
      () => ['background', color()],
      () => [
        'opacity',
        pick(['0', '1', '.5', '0.9', '.99', String(num(0, 1))])
      ],
      () => ['mix-blend-mode', pick(BLEND)],
      () => [
        'text-shadow',
        pick([
          shadow,
          () => `${shadow()}, ${shadow()}`,
          () => outline(color()),
          () => outline(pick(['black', 'white', '#777']))
        ])()
      ],
      () => ['background-image', gradient()],
      () => [
        'background',
        `${gradient()} no-repeat 0 0 / ${pick(['1px 1px', '100%', '50% 2px'])}`
      ],
      () => ['background-image', `url(${PX})`],
      () => ['background-clip', 'text'],
      () => ['-webkit-text-stroke', `${num(0, 3)}px ${color()}`],
      () => ['-webkit-text-fill-color', color()],
      () => ['isolation', 'isolate'],
      () => ['filter', pick(['blur(1px)', 'none', 'opacity(.5)', 'invert(1)'])],
      () => ['border', `${num(0, 5)}px solid ${color()}`],
      () => ['border-bottom', `1px ${pick(['solid', 'dashed'])} ${color()}`],
      () => ['outline', `2px solid ${color()}`],
      () => ['color-scheme', 'dark'],
      () => ['mask-image', gradient()],
      () => ['backdrop-filter', 'blur(2px)']
    ],
    pos: [
      () => [
        'position',
        pick(w('relative absolute fixed sticky static relative absolute'))
      ],
      () => ['z-index', pick(w('0 1 2 -1 10 auto 1 2 999 -5'))],
      () => ['top', off()],
      () => ['left', off()],
      () => ['right', off()],
      () => ['bottom', off()],
      () => [
        'transform',
        pick([
          'none',
          'translate(10px, 5px)',
          'scale(0)',
          'scale(.5)',
          'rotate(90deg)',
          'rotate(7deg)',
          'translateX(-100%)',
          'translateZ(0)',
          'matrix(1,0,0,1,0.5,0.5)'
        ])
      ],
      () => ['translate', '3.3px 2px'],
      () => ['scale', '1.1'],
      () => ['will-change', pick(['transform', 'opacity', 'top'])],
      () => ['float', pick(['left', 'right', 'none'])],
      () => ['clear', 'both'],
      () => ['perspective', '100px'],
      () => ['contain', pick(['paint', 'layout', 'size', 'strict'])],
      () => ['container-type', 'inline-size'],
      () => [
        'margin',
        pick([`${num(-20, 20)}px`, `${num(0, 10)}px ${num(-10, 10)}px`, 'auto'])
      ],
      () => ['zoom', pick(['1.5', '0.8', '2', '1'])],
      () => ['order', '-1']
    ],
    box: [
      () => [
        'display',
        pick(
          w(
            'block inline inline-block flex inline-flex grid contents none table table-cell list-item flow-root inline-grid ruby table-row block'
          )
        )
      ],
      () => ['width', len()],
      () => ['height', len()],
      () => ['min-height', len()],
      () => ['max-width', len()],
      () => ['padding', `${num(0, 20)}px`],
      () => [
        'overflow',
        pick(w('hidden scroll auto visible clip hidden auto scroll'))
      ],
      () => ['overflow-x', pick(w('hidden scroll auto clip'))],
      () => ['overflow-y', pick(w('hidden scroll auto visible'))],
      () => ['box-sizing', 'border-box'],
      () => ['columns', '2'],
      () => ['resize', 'both'],
      () => ['gap', `${num(0, 8)}px`],
      () => ['border-radius', '50%'],
      () => ['aspect-ratio', '1'],
      () => ['scroll-snap-type', 'x mandatory'],
      () => ['height', `${num(5, 30)}px`],
      () => ['width', `${num(5, 40)}px`]
    ],
    text: [
      () => [
        'font-size',
        pick([
          '0',
          '1px',
          '8px',
          '14pt',
          '18pt',
          '18.66px',
          '24px',
          '23.99px',
          '2em',
          '1.17em',
          `${num(5, 40)}px`
        ])
      ],
      () => ['font-weight', pick(w('bold 400 700 699 900 100 bolder'))],
      () => ['font-style', 'italic'],
      () => [
        'font-family',
        pick([
          'monospace',
          'serif',
          'Arial',
          'cursive',
          '"Material Icons", sans-serif'
        ])
      ],
      () => [
        'line-height',
        pick(['0', '1', '1.5', '20px', '1.5em !important', '1.1 !important'])
      ],
      () => [
        'letter-spacing',
        pick([
          '0.12em',
          '0.1em !important',
          '0.13em !important',
          '-2px',
          'inherit !important'
        ])
      ],
      () => [
        'word-spacing',
        pick(['0.16em !important', '0.1em !important', '3px'])
      ],
      () => ['text-indent', pick(['-9999px', '-999em', '10px'])],
      () => ['text-align', pick(['right', 'center', 'justify'])],
      () => [
        'text-decoration',
        pick(['none', 'underline', 'line-through red', 'none'])
      ],
      () => ['white-space', pick(['nowrap', 'pre', 'pre-wrap'])],
      () => ['text-overflow', 'ellipsis'],
      () => ['writing-mode', pick(['vertical-rl', 'sideways-lr'])],
      () => ['direction', 'rtl'],
      () => ['text-transform', pick(['uppercase', 'capitalize'])],
      () => ['font-variant', 'small-caps'],
      () => ['vertical-align', pick(['super', 'middle', '-5px'])],
      () => ['-webkit-text-security', 'disc'],
      () => ['line-clamp', '1']
    ],
    vis: [
      () => ['visibility', pick(w('hidden visible collapse visible hidden'))],
      () => ['display', 'none'],
      () => ['content-visibility', pick(w('hidden auto visible hidden'))],
      () => [
        'clip',
        pick([
          'rect(0,0,0,0)',
          'rect(1px,1px,1px,1px)',
          'rect(0px, 20px, 20px, 0px)',
          'auto'
        ])
      ],
      () => [
        'clip-path',
        pick([
          'inset(50%)',
          'inset(100%)',
          'circle(0)',
          'none',
          'inset(0)',
          'polygon(0 0, 0 0, 0 0)',
          'inset(49%)'
        ])
      ],
      () => ['opacity', '0'],
      () => ['pointer-events', 'none'],
      () => ['height', '0'],
      () => ['width', '1px'],
      () => ['interactivity', 'inert'],
      () => ['user-select', 'none']
    ]
  };
  const style = (
    n,
    groups = ['paint', 'paint', 'pos', 'box', 'text', 'text', 'vis']
  ) => {
    const s = {};
    for (let i = 0; i < n; i++) {
      const [k, v] = pick(STYLE[pick(groups)])();
      s[k] = v;
    }
    return s;
  };
  const text = () =>
    chance(0.22)
      ? pick(TEXTS)
      : some(WORDS, pick([1, 1, 2, 2, 3, 5, 9, 25])).join(' ');
  const ids = () =>
    pick([
      () => pick(IDS),
      () => some(IDS, 2).join(' '),
      () => some(IDS, 3).join('  '),
      () => '',
      () => 'missing',
      () => ` ${pick(IDS)}\n${pick(IDS)} nope`,
      () => pick(IDS)
    ])();
  const ariaVal = k => {
    const v = ARIA[k];
    return Array.isArray(v)
      ? pick(v)
      : v === 'id'
        ? pick([pick(IDS), '', 'missing'])
        : v === 'ids'
          ? ids()
          : v === 'bool'
            ? pick(['true', 'true', 'false', '', 'x'])
            : v === 'int'
              ? pick(['1', '2', '5', '-1', '0', 'x', '', '2.5', '100'])
              : text();
  };
  const aria = n =>
    Object.fromEntries(
      some(
        chance(0.5)
          ? w(
              'aria-label aria-labelledby aria-hidden aria-describedby aria-owns aria-expanded aria-controls aria-checked aria-level aria-valuenow'
            )
          : Object.keys(ARIA),
        n
      ).map(k => [k, ariaVal(k)])
    );
  const href = () =>
    pick([
      '#',
      `#${pick(IDS)}`,
      '#main',
      '/a',
      '/a/',
      '/a?x=1&y=2',
      '/b/index.html',
      'https://example.com/a/b.html#x',
      'mailto:a@b.c',
      '',
      'javascript:void(0)',
      'http://[bad',
      '/#main',
      `/p${int(0, 3)}`,
      `/p${int(0, 3)}#${pick(IDS)}`,
      'tel:123',
      '//example.com'
    ]);
  const ODD = [
    ['data-a', text],
    ['data-x.y', text],
    [
      'data-url',
      () => `https://example.com/${'x'.repeat(int(5, 60))}?q="a"&b='c'`
    ],
    [':bind', () => 'foo'],
    ['@click', () => 'go("x")'],
    ['v-on:click.prevent', () => 'x'],
    ['xml:lang', () => pick(w('en fr xx'))],
    ['xmlns:foo', () => 'bar'],
    ['data-long', () => '<p class="q">\n'.repeat(int(1, 12))],
    ['contenteditable', () => pick(['', 'true', 'false'])],
    ['draggable', () => 'true'],
    ['itemprop', () => 'name'],
    ['onclick', () => 'return 1'],
    ['align', () => 'center'],
    ['bgcolor', () => pick(['red', '#eee'])],
    ['nonce', () => 'abc'],
    ['is', () => 'x-y'],
    ['slot', () => pick(['s1', 's2', 'zz'])],
    ['autofocus', () => ''],
    ['popover', () => ''],
    ['role', () => ''],
    ['id', () => ''],
    ['class', () => ' ']
  ];
  function decorate(n, k = 1) {
    if (typeof n === 'string') {
      return n;
    }
    const a = n.a;
    if (chance(0.22 * k)) {
      a.id ??= pick(IDS);
    }
    if (chance(0.35 * k)) {
      a.class ??= some(CLASSES, int(1, 3)).join(' ');
    }
    if (chance(0.1 * k)) {
      a.role ??= chance(0.07)
        ? pick([
            'button link',
            'none button',
            'BUTTON',
            ' tab ',
            'foo list',
            'presentation none'
          ])
        : pick(ROLES);
    }
    if (chance(0.14 * k)) {
      for (const [q, v] of Object.entries(aria(int(1, 3)))) {
        a[q] ??= v;
      }
    }
    if (chance(0.06 * k)) {
      a.tabindex ??= pick(['0', '0', '-1', '1', '5', 'x', '', '-5']);
    }
    if (chance(0.05 * k)) {
      a.title ??= text();
    }
    if (chance(0.035 * k)) {
      a.lang ??= pick([
        'en',
        'fr',
        'xx',
        '',
        'en-US',
        'zz-ZZ',
        'EN',
        ' ',
        'de-',
        'x-klingon'
      ]);
    }
    if (chance(0.025 * k)) {
      a[pick(['hidden', 'inert'])] ??= '';
    }
    if (chance(0.01 * k)) {
      a.hidden ??= 'until-found';
    }
    if (chance(0.01 * k)) {
      a.accesskey ??= pick(['a', 'b', 'A', '']);
    }
    if (chance(0.07 * k)) {
      const [q, f] = pick(ODD);
      a[q] ??= f();
    }
    if (chance(0.38 * k)) {
      Object.assign(n.s, style(pick([1, 1, 2, 3, 5])));
    }
    return n;
  }
  const phr = d =>
    decorate(
      chance(0.5)
        ? el(
            pick(TAGS_PHRASING),
            chance(0.1) ? { href: href() } : {},
            inline(d + 1)
          )
        : pick([
            link,
            () => img(),
            () => el('br'),
            () => button(d + 1),
            () => input(),
            () => el('span', {}, [text()]),
            () => svg(d + 1)
          ])()
    );
  const inline = (d = 0) =>
    d > 4
      ? [text()]
      : Array.from({ length: pick([1, 1, 2, 3, 5]) }, () =>
          chance(0.62) ? text() : phr(d)
        );
  const link = (d = 2) =>
    el(
      'a',
      chance(0.92) ? { href: href() } : chance(0.5) ? { name: 'x' } : {},
      inline(d + 1)
    );
  const button = (d = 2) =>
    el(
      'button',
      {
        ...(chance(0.15) ? { type: pick(['submit', 'button', 'reset']) } : {}),
        ...(chance(0.08) ? { disabled: '' } : {}),
        ...(chance(0.08) ? { popovertarget: pick(IDS) } : {})
      },
      chance(0.15) ? [] : inline(d + 1)
    );
  const img = () =>
    el('img', {
      src: pick([PX, PX, '', PX + '#camera.jpeg']),
      ...(chance(0.75)
        ? {
            alt: pick([
              '',
              ' ',
              text(),
              text(),
              'image of x',
              'photo',
              'camera.jpeg'
            ])
          }
        : {}),
      ...(chance(0.1) ? { usemap: '#m' } : {}),
      ...(chance(0.06) ? { ismap: '' } : {}),
      ...(chance(0.5)
        ? { width: String(int(0, 60)), height: String(int(0, 40)) }
        : {})
    });
  const TYPES = w(
    'text text checkbox radio button submit reset image hidden range number email password search tel url date color file month bogus'
  );
  const AUTO = [
    'on',
    'off',
    'name',
    'email',
    'bday',
    'cc-number',
    'shipping street-address',
    'section-a billing tel',
    'home email',
    'bogus',
    'username webauthn',
    'work name',
    '',
    'one-time-code',
    'NAME',
    'tel-national',
    'url'
  ];
  const input = () =>
    el('input', {
      ...(chance(0.85) ? { type: pick(TYPES) } : {}),
      ...(chance(0.3) ? { value: pick([text(), '5', '']) } : {}),
      ...(chance(0.18) ? { placeholder: text() } : {}),
      ...(chance(0.18) ? { autocomplete: pick(AUTO) } : {}),
      ...(chance(0.15) ? { alt: text() } : {}),
      ...(chance(0.08) ? { disabled: '' } : {}),
      ...(chance(0.08) ? { checked: '' } : {}),
      ...(chance(0.05) ? { readonly: '' } : {}),
      ...(chance(0.05) ? { required: '' } : {}),
      ...(chance(0.25) ? { name: pick(['n1', 'n2', 'r']) } : {}),
      ...(chance(0.04) ? { list: pick(IDS) } : {}),
      ...(chance(0.4) ? { id: pick(IDS) } : {})
    });
  const svg = (d = 2) =>
    el(
      'svg',
      {
        width: String(int(5, 80)),
        height: String(int(5, 60)),
        ...(chance(0.35)
          ? { role: pick(['img', 'image', 'graphics-document', 'none']) }
          : {}),
        ...(chance(0.15) ? { focusable: 'false' } : {})
      },
      [
        chance(0.5)
          ? el('title', chance(0.3) ? { id: pick(IDS) } : {}, [text()])
          : null,
        chance(0.4)
          ? decorate(
              el('circle', {
                cx: '10',
                cy: '10',
                r: '8',
                fill: pick(['red', '#777']),
                ...(chance(0.3) ? { role: 'graphics-symbol' } : {})
              })
            )
          : null,
        chance(0.4)
          ? decorate(el('text', { x: '2', y: '15' }, [text()]))
          : null,
        chance(0.25)
          ? decorate(
              el('g', {}, [
                el('a', { href: href() }, [el('text', { y: '10' }, [text()])]),
                el('path', { d: 'M0 0h10v10z' })
              ])
            )
          : null,
        chance(0.25) && d < 4
          ? el('foreignObject', { width: '40', height: '20' }, [
              decorate(el('div', {}, inline(d + 1)))
            ])
          : null
      ]
    );

  const wrapHidden = kids =>
    pick([
      () =>
        el('details', chance(0.4) ? { open: '' } : {}, [
          chance(0.8)
            ? decorate(el('summary', {}, chance(0.15) ? [] : inline(2)))
            : null,
          kids
        ]),
      () => el('dialog', chance(0.5) ? { open: '' } : {}, kids),
      () => el('div', { inert: '' }, kids),
      () => el('div', { hidden: '' }, kids),
      () => el('div', { hidden: 'until-found' }, kids),
      () => el('div', { popover: '' }, kids),
      () => el('div', { 'aria-hidden': 'true' }, kids),
      () =>
        el('div', {}, kids, { 'content-visibility': pick(['hidden', 'auto']) }),
      () =>
        el(
          'div',
          {},
          [kids, el('span', {}, [text()], { visibility: 'visible' })],
          { visibility: 'hidden' }
        ),
      () => el('div', {}, kids, { display: 'contents' }),
      () => el('div', {}, kids, { position: 'absolute', left: '-9999px' }),
      () => el('div', {}, kids, { overflow: 'hidden', height: '0' }),
      () => el('div', {}, kids, { opacity: '0' }),
      () => el('noscript', {}, kids),
      () => el('template', {}, kids),
      () =>
        el('div', {}, kids, { 'clip-path': 'inset(50%)', position: 'absolute' })
    ])();
  function table(d) {
    const cols = int(1, 5),
      rows = pick([1, 2, 3, 4, 6]),
      idy = () => (chance(0.3) ? { id: pick(IDS) } : {});
    const role = chance(0.3)
      ? pick(['table', 'grid', 'treegrid', 'none', 'presentation'])
      : undefined;
    const cell = (i, j) => {
      const th = chance(i === 0 || j === 0 ? 0.7 : 0.1);
      return decorate(
        el(
          th ? 'th' : 'td',
          {
            ...idy(),
            ...(chance(0.13)
              ? { colspan: pick(['2', '3', '0', '100', 'x', '-1']) }
              : {}),
            ...(chance(0.13)
              ? { rowspan: pick(['2', '3', '0', '70', '1.5']) }
              : {}),
            ...(chance(th ? 0.3 : 0.05)
              ? { scope: pick(['row', 'col', 'rowgroup', 'colgroup', 'x', '']) }
              : {}),
            ...(chance(0.15) ? { headers: ids() } : {}),
            ...(chance(0.05) ? { abbr: 'x' } : {})
          },
          chance(0.12) ? [] : d < 2 && chance(0.05) ? [table(d + 2)] : inline(3)
        ),
        0.4
      );
    };
    const trs = Array.from({ length: rows }, (_, i) =>
      decorate(
        el(
          'tr',
          chance(0.06) ? { role: pick(['row', 'none', 'presentation']) } : {},
          Array.from(
            { length: chance(0.85) ? cols : int(0, cols + 1) },
            (_, j) => cell(i, j)
          )
        ),
        0.25
      )
    );
    return decorate(
      el(
        'table',
        {
          ...(role ? { role } : {}),
          ...(chance(0.15) ? { summary: pick(['same', text()]) } : {}),
          ...(chance(0.1) ? { border: '1' } : {}),
          ...(chance(0.05) ? { datatable: '0' } : {})
        },
        [
          chance(0.25)
            ? el('caption', {}, [chance(0.5) ? 'same' : text()])
            : null,
          chance(0.15)
            ? el('colgroup', {}, [el('col', { span: '2' }), el('col')])
            : null,
          chance(0.4) ? el('thead', {}, trs.slice(0, 1)) : trs.slice(0, 1),
          chance(0.7)
            ? decorate(el('tbody', {}, trs.slice(1)), 0.3)
            : trs.slice(1)
        ]
      ),
      0.6
    );
  }
  function form(d) {
    const field = () => {
      const id = pick(IDS),
        c = decorate(
          pick([
            input,
            input,
            () =>
              el(
                'select',
                {
                  ...(chance(0.1) ? { multiple: '' } : {}),
                  ...(chance(0.2) ? { size: '3' } : {})
                },
                Array.from({ length: int(0, 4) }, () =>
                  chance(0.1)
                    ? el('optgroup', { label: text() }, [
                        el('option', {}, [text()])
                      ])
                    : el('option', chance(0.2) ? { selected: '' } : {}, [
                        text()
                      ])
                )
              ),
            () =>
              el('textarea', chance(0.2) ? { placeholder: text() } : {}, [
                chance(0.3) ? text() : ''
              ]),
            () =>
              el(
                'div',
                {
                  role: pick([
                    'textbox',
                    'combobox',
                    'listbox',
                    'slider',
                    'spinbutton',
                    'searchbox',
                    'checkbox',
                    'switch'
                  ]),
                  tabindex: '0',
                  ...aria(1)
                },
                [text()]
              ),
            () => el('meter', { value: '1' }, []),
            () => el('progress', {}, []),
            () => el('output', {}, [text()])
          ])()
        );
      c.a.id ??= id;
      const lab = () =>
        decorate(
          el(
            'label',
            chance(0.8) ? { for: chance(0.9) ? c.a.id : pick(IDS) } : {},
            inline(3)
          )
        );
      return pick([
        () => [lab(), c],
        () => [decorate(el('label', {}, [text(), c, text()]))],
        () => [lab(), lab(), c],
        () => [c],
        () => [c, el('span', { id: pick(IDS) }, [text()])],
        () => [el('div', {}, [lab()], { display: 'none' }), c]
      ])();
    };
    return el(
      chance(0.75) ? 'form' : 'fieldset',
      chance(0.2) ? { name: text(), 'aria-label': text() } : {},
      [
        chance(0.2) ? el('legend', {}, [text()]) : null,
        Array.from({ length: int(1, 5) }, field),
        chance(0.5) ? button() : null,
        chance(0.1)
          ? el('datalist', { id: pick(IDS) }, [el('option', { value: 'a' })])
          : null
      ]
    );
  }
  const widget = d => {
    const role = pick(Object.keys(CHILD)),
      kid = () => {
        const cr = chance(0.85) ? CHILD[role] : pick(ROLES);
        const n = decorate(
          el(
            pick(w('div span li a button')),
            {
              role: cr,
              ...(chance(0.3) ? aria(1) : {}),
              ...(NAMED[cr] && chance(0.3) ? { tabindex: '0' } : {})
            },
            CHILD[cr] && d < 3 && chance(0.6)
              ? [el('div', { role: CHILD[cr] }, inline(3))]
              : inline(3)
          ),
          0.5
        );
        return chance(0.15)
          ? el(
              'div',
              chance(0.5)
                ? { role: pick(['none', 'presentation', 'group']) }
                : {},
              [n]
            )
          : n;
      };
    return el(
      pick(w('div ul span section table')),
      {
        role,
        ...(chance(0.25) ? { 'aria-owns': ids() } : {}),
        ...(chance(0.1) ? { 'aria-busy': 'true' } : {}),
        ...(chance(0.3) ? { 'aria-label': text() } : {}),
        ...(chance(0.3) ? { id: pick(IDS) } : {})
      },
      chance(0.1) ? [] : Array.from({ length: int(1, 5) }, kid)
    );
  };
  const roleOne = () => {
    const role = chance(0.5) ? pick(Object.keys(NAMED)) : pick(ROLES);
    return decorate(
      el(
        pick(w('div span p a button section h2 li')),
        {
          role,
          ...(chance(0.6) ? aria(int(1, 3)) : {}),
          ...(chance(0.35) ? { tabindex: '0' } : {})
        },
        chance(0.2) ? [] : inline(3)
      ),
      0.6
    );
  };
  const layers = d => {
    const W = int(60, 300),
      H = int(20, 90);
    return el(
      'div',
      {},
      Array.from({ length: int(2, 5) }, () =>
        decorate(
          el(pick(w('div p span div')), {}, chance(0.65) ? inline(3) : [], {
            position: pick(w('absolute absolute relative fixed static')),
            left: `${num(-10, W / 2)}px`,
            top: `${num(-10, H / 2)}px`,
            width: `${num(5, W)}px`,
            height: `${num(5, H)}px`,
            ...(chance(0.75) ? { background: color() } : {}),
            ...(chance(0.45) ? { 'z-index': pick(w('0 1 2 -1 5')) } : {}),
            ...(chance(0.25) ? { opacity: String(num(0, 1)) } : {}),
            ...(chance(0.18) ? { 'mix-blend-mode': pick(BLEND) } : {}),
            ...(chance(0.7) ? { color: color() } : {})
          }),
          0.4
        )
      ),
      {
        position: 'relative',
        width: `${W}px`,
        height: `${H}px`,
        ...(chance(0.5) ? { background: color() } : {})
      }
    );
  };
  const contrast = () =>
    el(
      pick(w('p div span')),
      {},
      [
        text(),
        decorate(
          el('span', {}, [some(WORDS, 3).join(' ')], {
            color: color(),
            ...(chance(0.3)
              ? { 'text-shadow': pick([shadow(), outline(color())]) }
              : {})
          }),
          0.3
        ),
        chance(0.5)
          ? el('a', { href: href() }, [some(WORDS, 2).join(' ')], {
              color: color(),
              ...(chance(0.7) ? { 'text-decoration': 'none' } : {})
            })
          : null,
        ` ${some(WORDS, 6).join(' ')}`
      ],
      {
        color: color(),
        ...(chance(0.8) ? { background: color() } : {}),
        ...(chance(0.3)
          ? { 'font-size': pick(['18pt', '14pt', '24px', '10px']) }
          : {})
      }
    );
  const targets = () =>
    el(
      pick(['div', 'nav', 'p', 'ul']),
      {},
      Array.from({ length: int(2, pick([5, 12])) }, () => {
        const n = decorate(chance(0.5) ? button() : link(), 0.4);
        Object.assign(n.s, {
          display: pick(w('inline-block inline block inline-block')),
          ...(chance(0.7)
            ? { width: `${num(8, 40)}px`, height: `${num(8, 40)}px` }
            : {}),
          ...(chance(0.4) ? { margin: `${num(-12, 12)}px` } : {}),
          ...(chance(0.15) ? { position: 'absolute' } : {})
        });
        return n;
      }),
      chance(0.3) ? { 'font-size': '10px', 'line-height': '1' } : {}
    );
  const list = d =>
    pick([
      () =>
        el(
          pick(['ul', 'ol', 'menu']),
          chance(0.1) ? { role: pick(['list', 'none', 'tablist']) } : {},
          Array.from({ length: int(0, 5) }, () =>
            chance(0.9)
              ? decorate(
                  el(
                    'li',
                    chance(0.1)
                      ? { role: pick(['none', 'listitem', 'tab', 'menuitem']) }
                      : {},
                    inline(3)
                  ),
                  0.4
                )
              : phr(3)
          )
        ),
      () =>
        el(
          'dl',
          {},
          Array.from({ length: int(0, 6) }, () =>
            pick([
              () => el('dt', {}, inline(3)),
              () => el('dd', {}, inline(3)),
              () =>
                el('div', {}, [el('dt', {}, [text()]), el('dd', {}, [text()])]),
              () => decorate(el(pick(['dt', 'dd', 'p', 'script']), {}, ['x']))
            ])()
          )
        ),
      () => decorate(el('li', {}, inline(3))),
      () => decorate(el(pick(['dt', 'dd']), {}, inline(3)))
    ])();
  const scroller = d =>
    el(
      pick(['div', 'section', 'pre', 'ul']),
      {
        ...(chance(0.3) ? { tabindex: pick(['0', '-1']) } : {}),
        ...(chance(0.15)
          ? { role: pick(['combobox', 'listbox', 'region', 'log']) }
          : {})
      },
      Array.from({ length: int(2, 5) }, () => block(d + 1)),
      {
        overflow: pick(w('auto scroll hidden auto')),
        height: `${num(20, 90)}px`,
        ...(chance(0.4)
          ? { width: `${num(50, 200)}px`, 'white-space': 'nowrap' }
          : {}),
        ...(chance(0.3) ? { position: 'relative' } : {})
      }
    );
  const media = () =>
    pick([
      () =>
        el(
          'audio',
          {
            ...(chance(0.5) ? { autoplay: '' } : {}),
            ...(chance(0.5) ? { controls: '' } : {}),
            ...(chance(0.2) ? { muted: '' } : {}),
            ...(chance(0.2) ? { loop: '' } : {}),
            src: '/beep.wav'
          },
          [
            chance(0.3)
              ? el('track', { kind: 'captions', src: '/x.vtt' })
              : null
          ]
        ),
      () =>
        el('video', { controls: '', width: '50', height: '30' }, [
          chance(0.5)
            ? el('track', { kind: pick(['captions', 'subtitles']) })
            : null
        ]),
      () =>
        el(
          'object',
          {
            data: pick([PX, '/missing']),
            ...(chance(0.3) ? { title: text() } : {})
          },
          [chance(0.5) ? text() : null]
        ),
      () => el('embed', { type: 'image/gif', src: PX }),
      () => [
        el('img', {
          src: PX,
          usemap: '#m',
          alt: text(),
          width: '60',
          height: '40'
        }),
        el('map', { name: 'm' }, [
          el('area', {
            shape: 'rect',
            coords: '0,0,20,20',
            href: href(),
            ...(chance(0.6) ? { alt: text() } : {})
          }),
          el('area', {
            shape: 'default',
            ...(chance(0.5) ? { href: href() } : {})
          })
        ])
      ],
      () => el('marquee', { scrollamount: '0' }, [text()]),
      () => el('blink', {}, [text()]),
      () => el('canvas', { width: '20', height: '20' }, inline(3)),
      () =>
        el('math', {}, [
          el('mi', {}, ['x']),
          el('mo', {}, ['+']),
          el('mn', {}, ['1'])
        ]),
      () => el('picture', {}, [el('source', { srcset: PX }), img()]),
      () =>
        el('iframe', {
          src: 'about:blank',
          ...(chance(0.5) ? { title: text() } : {})
        })
    ])();
  const CLOB = w(
    'attributes nodeName children id className style getAttribute hasAttribute querySelector shadowRoot ownerDocument tagName childNodes firstChild textContent nodeType getBoundingClientRect localName matches hidden'
  );
  const clobber = () =>
    el(
      'form',
      {
        ...(chance(0.5) ? { class: 'c1' } : {}),
        ...(chance(0.3) ? { role: 'search' } : {})
      },
      [
        some(CLOB, int(1, 3)).map(n =>
          el(pick(['input', 'input', 'button', 'select']), {
            [pick(['name', 'name', 'id'])]: n,
            ...(chance(0.4) ? { 'aria-label': 'x' } : {})
          })
        ),
        contrast()
      ]
    );
  const repeat = d => {
    const proto = pick([
      () =>
        el('li', { class: 'row' }, [
          link(),
          el('span', { class: 'c1' }, [text()]),
          button()
        ]),
      () =>
        el('div', { class: 'card c2' }, [
          el('h3', {}, [text()]),
          img(),
          el('p', {}, inline(3)),
          link()
        ])
    ])();
    const n = pick([5, 12, 40, 40, 200]);
    return el(
      proto.t === 'li' ? 'ul' : 'div',
      { class: 'c3' },
      Array.from({ length: n }, () => {
        const c = structuredClone(proto);
        if (chance(0.12)) {
          decorate(c);
        }
        if (chance(0.1)) {
          c.c.pop();
        }
        return c;
      })
    );
  };
  const shadowHost = d => {
    const n = el(
      pick(w('div section x-card my-el span article h2 nav p')),
      {},
      [
        Array.from({ length: int(0, 3) }, () => {
          const k = block(d + 2);
          const e = [k].flat()[0];
          if (typeof e === 'object' && chance(0.5)) {
            e.a.slot = pick(['s1', 's2']);
          }
          return k;
        }),
        chance(0.4) ? text() : null
      ]
    );
    n.sh = [
      chance(0.4)
        ? el('style', {}, [
            css(
              int(1, 3),
              chance(0.4)
                ? [':host', '::slotted(*)', '.c1', '*']
                : ['.c1', 'span', 'p']
            )
          ])
        : null,
      Array.from({ length: int(1, 3) }, () =>
        chance(0.45)
          ? decorate(
              el(
                'slot',
                chance(0.5) ? { name: pick(['s1', 's2']) } : {},
                chance(0.4) ? inline(3) : []
              ),
              0.4
            )
          : block(d + 1)
      )
    ]
      .flat(9)
      .filter(Boolean);
    if (chance(0.5)) {
      n.sh.push(el('div', {}, [el('slot')], style(1)));
    }
    if (chance(0.05)) {
      n.shm = 'closed';
    }
    return decorate(n, 0.7);
  };
  const frame = d => {
    const n = el('iframe', {
      ...(chance(0.7)
        ? { title: pick([text(), 'same frame', 'same frame']) }
        : {}),
      ...(chance(0.15) ? { tabindex: '-1' } : {}),
      ...(chance(0.05) ? { role: pick(['none', 'presentation']) } : {}),
      ...(chance(0.08) ? { sandbox: '' } : {}),
      width: String(int(0, 400)),
      height: String(pick([0, 1, int(40, 200)])),
      ...(chance(0.3) ? { id: pick(IDS) } : {})
    });
    n.fr = document(d + 1);
    return decorate(n, 0.3);
  };
  const custom = d =>
    decorate(
      el(
        pick(['x-card', 'my-el', 'foo-bar.baz', 'unknown', 'font-face']),
        {},
        inline(2)
      )
    );
  const same = () => {
    const t = some(WORDS, 2).join(' ');
    return t;
  };
  // hand-written shapes for rule outcomes random markup rarely reaches
  const special = d =>
    pick([
      () =>
        el('audio', {
          autoplay: '',
          src: '/beep.wav',
          ...(chance(0.4) ? { loop: '' } : {}),
          ...(chance(0.3) ? { controls: '' } : {})
        }),
      () => {
        const t = same();
        return el(pick(['a', 'button']), { href: '/a' }, [
          el('img', { src: PX, alt: chance(0.7) ? t : ` ${t.toUpperCase()} ` }),
          t
        ]);
      },
      () =>
        el('a', { href: '/map' }, [
          el('img', { src: PX, ismap: '', alt: 'map' })
        ]),
      () =>
        Array.from({ length: 2 }, () =>
          el('iframe', {
            src: 'about:blank',
            title: pick(['same frame', 'same frame ', 'other'])
          })
        ),
      () =>
        el('input', {
          type: pick(['checkbox', 'radio']),
          'aria-checked': pick(['true', 'false', 'mixed', '']),
          'aria-label': 'x',
          ...(chance(0.5) ? { checked: '' } : {})
        }),
      () => {
        const i = pick(IDS);
        return [
          el(pick(['input', 'div']), {
            role: pick(['textbox', 'combobox', 'button']),
            'aria-label': 'x',
            'aria-invalid': pick(['true', 'false']),
            'aria-errormessage': pick([i, `${i} missing`, 'missing']),
            ...(chance(0.3) ? { 'aria-describedby': i } : {})
          }),
          el(
            'div',
            {
              id: i,
              ...pick([
                {},
                { role: 'alert' },
                { 'aria-live': 'assertive' },
                { hidden: '' }
              ])
            },
            ['Error text']
          )
        ];
      },
      () => {
        const t = same();
        return el(
          pick(['button', 'a']),
          {
            href: '/x',
            'aria-label': pick([
              `${t} now`,
              t.toUpperCase(),
              'Different',
              `Go ${t}`,
              t.slice(0, 4)
            ])
          },
          [t]
        );
      },
      () =>
        el(
          'div',
          {
            role: pick(['list', 'listbox', 'grid', 'menu']),
            'aria-busy': 'true'
          },
          chance(0.5) ? [] : [text()]
        ),
      () =>
        el(
          pick(['img', 'div', 'ul', 'h2', 'table']),
          {
            role: pick(['none', 'presentation']),
            ...(chance(0.5) ? { tabindex: '0' } : {}),
            ...(chance(0.6)
              ? {
                  [pick(['aria-label', 'aria-live', 'aria-describedby'])]:
                    'polite'
                }
              : {}),
            ...(chance(0.4) ? { alt: '' } : {})
          },
          []
        ),
      () =>
        el(
          'a',
          { href: '/big' },
          [text()].concat(
            Array.from({ length: pick([3, 12, 45]) }, () =>
              el('button', { 'aria-label': 'n' }, [], {
                position: 'absolute',
                left: `${num(0, 180)}px`,
                top: `${num(0, 180)}px`,
                width: `${num(4, 26)}px`,
                height: `${num(4, 26)}px`,
                padding: '0'
              })
            )
          ),
          {
            position: 'relative',
            display: 'block',
            width: '190px',
            height: '190px'
          }
        ),
      () => {
        const c = color();
        return el(
          'p',
          {},
          [
            some(WORDS, 6).join(' '),
            ' ',
            el('a', { href: '/in-text' }, [some(WORDS, 2).join(' ')], {
              color: chance(0.6) ? c : color(),
              'text-decoration': 'none',
              ...(chance(0.6) ? { background: color() } : {})
            }),
            ' ',
            some(WORDS, 6).join(' ')
          ],
          { color: c, background: pick(['white', color()]) }
        );
      },
      () =>
        el('span', {
          'aria-braillelabel': 'x',
          ...(chance(0.5) ? { 'aria-label': 'y' } : {}),
          'aria-brailleroledescription': 'z',
          ...(chance(0.5) ? { 'aria-roledescription': pick(['', 'q']) } : {}),
          role: 'img'
        }),
      () => [
        el('p', {}, [some(WORDS, 3).join(' ')], {
          'font-weight': 'bold',
          'font-size': '20px'
        }),
        el('p', {}, [some(WORDS, 30).join(' ')])
      ],
      () =>
        el('table', {}, [
          el('tr', {}, [el('td', { colspan: '3' }, ['Fake caption'])]),
          ...Array.from({ length: 4 }, (_, i) =>
            el(
              'tr',
              {},
              ['a', 'b', 'c'].map(x => el(i ? 'td' : 'th', {}, [x + i]))
            )
          )
        ]),
      () =>
        el('p', {}, ['text'], {
          color: pick([
            'color(display-p3-linear 0 1 0)',
            'color(srgb none none none)',
            'lab(50% none 20 / none)',
            'color(srgb 0.46666 0.46666 0.46666)',
            'color(srgb 0.4667 0.4667 0.4667 / 0.99999)',
            'rgb(118.5 118.49 118.51)'
          ]),
          background: 'white'
        }),
      () =>
        el(
          'div',
          {},
          Array.from({ length: pick([30, 60]) }, (_, i) =>
            el(
              'span',
              { class: `c${i % 3}` },
              [WORDS[i % WORDS.length]],
              i % 7 ? {} : style(1)
            )
          )
        ),
      () => {
        let n = el('span', { id: pick(IDS) }, [text()]);
        for (let i = 0; i < 25; i++) {
          n = decorate(el(pick(['div', 'span', 'section']), {}, [n]), 0.15);
        }
        return n;
      }
    ])();
  let frames = 0;
  function block(d = 0) {
    if (d > 5) {
      return el('p', {}, inline(3));
    }
    const g = pick([
      soup,
      soup,
      soup,
      soup,
      contrast,
      contrast,
      contrast,
      layers,
      layers,
      table,
      table,
      form,
      form,
      widget,
      widget,
      roleOne,
      roleOne,
      roleOne,
      targets,
      targets,
      list,
      list,
      scroller,
      media,
      svg,
      shadowHost,
      shadowHost,
      hidden,
      hidden,
      landmark,
      landmark,
      heads,
      custom,
      special,
      special,
      special,
      ...(chance(0.12) ? [clobber] : []),
      ...(chance(0.3) ? [repeat] : []),
      ...(d < 2 && frames < 3 && chance(0.55)
        ? [
            () => {
              frames++;
              return frame(depth);
            }
          ]
        : [])
    ]);
    const n = g(d);
    return Array.isArray(n) ? n : decorate(n, 0.5);
  }
  const soup = d => {
    const t = pick(TAGS_FLOW);
    return decorate(
      el(
        t,
        {},
        t === 'hr'
          ? []
          : Array.from({ length: pick([1, 1, 2, 3, 4]) }, () =>
              chance(0.45) ? block(d + 1) : inline(d)
            )
      )
    );
  };
  const hidden = d =>
    wrapHidden([
      Array.from({ length: int(1, 3) }, () => block(d + 1)),
      chance(0.5) ? decorate(button()) : null
    ]);
  const landmark = d =>
    decorate(
      el(
        pick(w('header footer main nav aside section form div search')),
        {
          ...(chance(0.4)
            ? {
                role: pick(
                  w(
                    'banner contentinfo main navigation complementary region search form'
                  )
                )
              }
            : {}),
          ...(chance(0.3) ? { 'aria-label': pick(['same', text()]) } : {})
        },
        Array.from({ length: int(1, 3) }, () => block(d + 1))
      ),
      0.4
    );
  const heads = () =>
    Array.from({ length: int(1, 4) }, () =>
      decorate(
        chance(0.85)
          ? el(`h${int(1, 6)}`, {}, chance(0.1) ? [] : inline(3))
          : el(
              pick(['div', 'p']),
              chance(0.6)
                ? {
                    role: 'heading',
                    ...(chance(0.6)
                      ? { 'aria-level': ariaVal('aria-level') }
                      : {})
                  }
                : {},
              [text()],
              { 'font-size': '22px', 'font-weight': 'bold' }
            ),
        0.5
      )
    );
  function css(
    n,
    sels = [
      'p',
      'a',
      'button',
      'span',
      'div > *',
      '.c0',
      '.c1',
      '.c2',
      '.row',
      'li',
      'td',
      '*',
      'h1,h2',
      '.c1 .c2',
      ':is(.c3,.c4)',
      'section',
      'input',
      '#i1',
      'body',
      'html',
      '[role]',
      '::selection'
    ]
  ) {
    return Array.from({ length: n }, () => {
      const s = style(int(1, 4));
      if (chance(0.13)) {
        s.content = pick(['"x"', '""', 'none']);
        if (chance(0.7)) {
          Object.assign(s, {
            position: 'absolute',
            width: pick(['100%', '5px']),
            height: pick(['100%', '9px']),
            background: color()
          });
        }
        return `${pick(sels).split(',')[0]}${pick(['::before', '::after', ':before'])} { ${decl(s)} }`;
      }
      const rule = `${pick(sels)} { ${decl(s)} }`;
      return chance(0.1)
        ? `@media (min-width: 100px) { ${rule} }`
        : chance(0.03)
          ? `@media (orientation: ${pick(['landscape', 'portrait'])}) { body { transform: rotate(${pick(['90deg', '0.25turn', '180deg', '100grad'])}) } }`
          : rule;
    }).join('\n');
  }
  let depth = 0;
  function document(d = 0) {
    depth = d;
    const n = d ? int(1, 4) : pick([3, 5, 8, 12, 16]);
    const body = Array.from({ length: n }, () => block(d ? 2 : 0));
    const root = chance(0.4)
      ? [
          chance(0.6)
            ? el('a', { href: pick(['#main', '#i1', '#nope']) }, [
                'Skip to main content'
              ])
            : null,
          el('header', {}, body.slice(0, 1)),
          el('main', { id: 'main' }, body.slice(1)),
          chance(0.5) ? el('footer', {}, [text()]) : null
        ]
      : body;
    depth = d;
    return {
      doctype: chance(0.9),
      html: {
        ...(chance(0.8)
          ? { lang: pick(['en', 'en', 'en', 'fr', 'xx', '', 'en-US']) }
          : {}),
        ...(chance(0.06) ? { 'xml:lang': pick(['en', 'fr']) } : {})
      },
      htmlStyle: chance(0.12) ? style(int(1, 2), ['paint', 'box']) : {},
      head: [
        chance(0.85) ? el('title', {}, [text()]) : null,
        chance(0.35)
          ? el('meta', {
              name: 'viewport',
              content: pick([
                'width=device-width',
                'user-scalable=no',
                'maximum-scale=1.5',
                'maximum-scale=6,user-scalable=yes',
                'x',
                'maximum-scale=yes',
                'maximum-scale=3',
                'user-scalable=0,initial-scale=1'
              ])
            })
          : null,
        chance(0.05)
          ? el('meta', {
              'http-equiv': 'refresh',
              content: pick(['7200', '80000; url=/x', '99999'])
            })
          : null,
        chance(0.75) ? el('style', {}, [css(int(1, 5))]) : null,
        chance(0.1) ? el('link', { rel: 'stylesheet', href: '/ext.css' }) : null
      ].filter(Boolean),
      body: decorate(
        {
          t: 'body',
          a: chance(0.03) ? { 'aria-hidden': 'true' } : {},
          s: chance(0.3) ? style(2, ['paint', 'box', 'pos']) : {},
          c: root.flat(9).filter(Boolean)
        },
        0.25
      )
    };
  }
  const page = document();
  const op = () => {
    const i = int(0, 1e6),
      j = int(0, 1e6);
    return pick([
      () => ({ op: 'attr', i, k: 'class', v: some(CLASSES, 2).join(' ') }),
      () => ({ op: 'attr', i, k: 'role', v: pick(ROLES) }),
      () => {
        const [k, v] = Object.entries(aria(1))[0];
        return { op: 'attr', i, k, v };
      },
      () => ({ op: 'attr', i, k: 'id', v: pick(IDS) }),
      () => ({ op: 'unattr', i, j }),
      () => ({ op: 'unattr', i, j }),
      () => ({
        op: 'attr',
        i,
        k: pick([
          'hidden',
          'inert',
          'aria-hidden',
          'open',
          'disabled',
          'tabindex',
          'lang',
          'title',
          'headers',
          'alt',
          'for',
          'href'
        ]),
        v: pick(['', 'true', '0', 'en', pick(IDS)])
      }),
      ...Array(4).fill(() => {
        const [k, v] = Object.entries(style(1))[0];
        return { op: 'style', i, k, v };
      }),
      () => ({ op: 'style', i, k: 'color', v: color() }),
      () => ({ op: 'style', i, k: 'background', v: color() }),
      () => ({ op: 'text', i, v: text() }),
      () => ({ op: 'text', i, v: text() }),
      () => ({ op: 'remove', i }),
      () => ({ op: 'move', i, j }),
      () => ({ op: 'swap', i }),
      () => ({ op: 'swap', i }),
      () => ({ op: 'clone', i }),
      () => ({ op: 'insert', i, v: html(block(4)) }),
      () => ({ op: 'css', v: css(1) }),
      () => ({ op: 'css', v: css(1, ['.c1', '*', 'p', 'body']) }),
      () => ({
        op: 'prop',
        i,
        k: pick([
          'value',
          'checked',
          'disabled',
          'selectedIndex',
          'open',
          'indeterminate'
        ]),
        v: pick([true, false, 1, 0, 'zz'])
      }),
      () => ({ op: 'scroll', i, x: int(0, 200), y: int(0, 400) }),
      () => ({ op: 'scrollTo', y: int(0, 1500) }),
      () => ({ op: 'modal', i }),
      () => ({ op: 'popover', i }),
      () => ({ op: 'focus', i }),
      () => ({ op: 'shadow', i, v: html(block(4)) }),
      () => ({ op: 'title', v: text() }),
      ...Array(6).fill(() => {
        const [k, v] = pick([
          ['s:display', 'none'],
          ['s:display', 'block'],
          ['s:visibility', 'hidden'],
          ['s:visibility', 'visible'],
          ['s:opacity', '0'],
          ['s:opacity', '.6'],
          ['s:position', 'fixed'],
          ['s:position', 'relative'],
          ['s:overflow', 'hidden'],
          ['s:overflow', 'auto'],
          ['s:height', '30px'],
          ['s:background', color()],
          ['s:color', color()],
          ['s:font-size', '24px'],
          ['s:z-index', '3'],
          ['s:content-visibility', 'hidden'],
          ['aria-hidden', 'true'],
          ['aria-hidden', 'false'],
          ['inert', ''],
          ['hidden', ''],
          ['role', pick(ROLES)],
          ['tabindex', '0'],
          ['aria-label', text()],
          ['lang', 'fr'],
          ['open', '']
        ]);
        return { op: 'big', i, k, v };
      })
    ])();
  };
  const ops = n => Array.from({ length: n }, op);
  const ctxs = () =>
    pick([
      { kind: 'nodes', inc: [int(0, 1e6)] },
      { kind: 'nodes', inc: [int(0, 1e6), int(0, 1e6)], exc: [int(0, 1e6)] },
      { kind: 'nodes', exc: [int(0, 1e6)] },
      { kind: 'nodes', exc: [int(0, 1e6), int(0, 1e6), int(0, 1e6)] },
      { kind: 'selectors', inc: [int(0, 1e6)], exc: [int(0, 1e6)] },
      { kind: 'selectors', exc: [int(0, 1e6), int(0, 1e6)] },
      {
        kind: 'raw',
        v: pick([
          'main',
          '.c1',
          { exclude: ['.c1', 'table'] },
          { include: [['form'], ['section']] },
          'nope',
          { include: ['main'], exclude: ['p'] },
          ['p', 'div'],
          { fromShadowDom: ['x-card', '.c1'] },
          { include: [{ fromFrames: ['iframe', 'p'] }] },
          { exclude: [{ fromFrames: ['iframe', '.c1'] }] },
          {
            include: [{ fromShadowDom: ['x-card', 'p'] }],
            exclude: [['iframe', 'div']]
          }
        ])
      }
    ]);
  const runOnly = () =>
    pick([
      {
        type: 'tag',
        values: some(
          w(
            'wcag2a wcag2aa wcag2aaa wcag21aa wcag22aa best-practice experimental cat.color cat.aria cat.tables cat.forms section508 TTv5 review-item'
          ),
          int(1, 3)
        )
      },
      { type: 'rulePick', n: int(1, 6), k: int(0, 1e6) },
      { type: 'rulePick', n: 1, k: int(0, 1e6) },
      {
        type: 'tag',
        values: w(
          'wcag2a wcag2aa wcag2aaa wcag21a wcag21aa wcag21aaa wcag22a wcag22aa wcag22aaa section508'
        )
      }
    ]);
  const variant = () => ({
    kind: 'run',
    ctx: chance(0.6) ? ctxs() : null,
    runOnly: chance(0.55) ? runOnly() : null,
    opt: {
      ...(chance(0.3)
        ? { reporter: pick(['v2', 'no-passes', 'raw', 'rawEnv', 'na']) }
        : {}),
      ...(chance(0.2)
        ? {
            resultTypes: pick([
              ['violations'],
              ['incomplete', 'violations'],
              ['passes'],
              ['inapplicable']
            ])
          }
        : {}),
      ...(chance(0.3) ? { xpath: true } : {}),
      ...(chance(0.3) ? { ancestry: true } : {}),
      ...(chance(0.1) ? { selectors: false } : {}),
      ...(chance(0.1) ? { elementRef: true } : {}),
      ...(chance(0.1) ? { iframes: false } : {}),
      ...(chance(0.1) ? { absolutePaths: true } : {}),
      ...(chance(0.05) ? { preload: false } : {}),
      ...(chance(0.05) ? { performanceTimer: false } : {})
    }
  });
  const full = () => ({
    kind: 'run',
    full: true,
    opt: { ...(chance(0.6) ? { xpath: true, ancestry: true } : {}) }
  });
  const steps = [];
  if (chance(0.45)) {
    steps.push({ kind: 'mutate', ops: ops(int(1, 4)) });
  }
  steps.push(full());
  if (chance(0.5)) {
    steps.push(variant());
  }
  if (chance(0.3)) {
    steps.push({ kind: 'commons', salt: int(0, 1e6) });
  }
  steps.push({ kind: 'mutate', ops: ops(pick([1, 3, 6, 15])) }, full());
  if (chance(0.35)) {
    steps.push(variant());
  }
  if (chance(0.3)) {
    steps.push(
      { kind: 'mutate', ops: ops(int(1, 3)) },
      chance(0.6) ? full() : variant()
    );
  }
  if (chance(0.15)) {
    steps.push({
      kind: 'virtual',
      nodes: Array.from({ length: 4 }, () =>
        virtual(
          chance(0.6)
            ? decorate(
                pick([
                  button,
                  link,
                  img,
                  input,
                  roleOne,
                  () => el('table'),
                  () => el('iframe'),
                  svg,
                  () =>
                    el('meta', {
                      name: 'viewport',
                      content: 'maximum-scale=1'
                    }),
                  () => el('html', { lang: 'xx' }),
                  () => el('h2', {}, [text()])
                ])()
              )
            : roleOne()
        )
      )
    });
  }
  if (chance(0.15)) {
    steps.push(steps[0].kind === 'run' ? steps[0] : full());
  }
  return {
    idx,
    page,
    xhtml: chance(0.03),
    size: pick([
      [1280, 720],
      [1280, 720],
      [1280, 720],
      [375, 667],
      [800, 600],
      [1920, 1080]
    ]),
    dsf: pick([1, 1, 1, 2, 1.25]),
    isolated: chance(0.12),
    flip: chance(0.5),
    steps
  };
}
const virtual = n =>
  typeof n === 'string'
    ? { nodeName: '#text', nodeType: 3, nodeValue: n }
    : {
        nodeName: n.t,
        attributes: Object.keys(n.s).length
          ? { ...n.a, style: decl(n.s) }
          : { ...n.a },
        children: n.c.map(virtual)
      };
const decl = s =>
  Object.entries(s)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');
const VOID = new Set(
  w('area base br col embed hr img input link meta source track wbr')
);
const NS = {
  svg: 'http://www.w3.org/2000/svg',
  math: 'http://www.w3.org/1998/Math/MathML'
};
const esc = (s, x) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, x ? '&gt;' : '>')
    .replace(/"/g, '&quot;');
function html(n, x = false) {
  if (Array.isArray(n)) {
    return n.map(k => html(k, x)).join('');
  }
  if (typeof n === 'string') {
    return esc(n, x);
  }
  const a = { ...n.a };
  if (Object.keys(n.s).length) {
    a.style = decl(n.s);
  }
  if (n.fr) {
    a.srcdoc = docHtml(n.fr);
  }
  if (x && NS[n.t]) {
    a.xmlns = NS[n.t];
  }
  const at = Object.entries(a)
    .filter(([k]) => !x || /^(xml:lang|[A-Za-z][\w-]*)$/.test(k))
    .map(([k, v]) => ` ${k}="${esc(String(v), x)}"`)
    .join('');
  if (VOID.has(n.t)) {
    return `<${n.t}${at}${x ? '/' : ''}>`;
  }
  const kids =
    n.t === 'style' || n.t === 'script'
      ? x
        ? esc(n.c.join(''), x)
        : n.c.join('').replaceAll('</', '')
      : html(n.c, x);
  const sh =
    n.sh && !x
      ? `<template shadowrootmode="${n.shm ?? 'open'}">${html(n.sh)}</template>`
      : '';
  return `<${n.t}${at}>${sh}${kids}</${n.t}>`;
}
function docHtml(p, x = false) {
  const a = {
    ...p.html,
    ...(Object.keys(p.htmlStyle).length ? { style: decl(p.htmlStyle) } : {}),
    ...(x ? { xmlns: 'http://www.w3.org/1999/xhtml' } : {})
  };
  return `${p.doctype ? '<!DOCTYPE html>' : ''}<html${Object.entries(a)
    .map(([k, v]) => ` ${k}="${esc(v, x)}"`)
    .join(
      ''
    )}><head>${x ? '' : '<meta charset="utf-8">'}${html(p.head, x)}</head>${html(p.body, x)}</html>`;
}

// ---------------------------------------------------------------- comparison helpers, used here and inside the page
const crashText = (a, b) =>
  typeof a === 'string' &&
  typeof b === 'string' &&
  a !== b &&
  [a, b].every(x =>
    /is not a function|not a constructor|cannot (read|destructure|set|convert)|(undefined|null) \(|(is|of) (undefined|null)|not iterable|not an object|can't access|object null|has no properties|does not implement|parameter \d+ is not/i.test(
      x
    )
  );
function outcomeDiff(a, b) {
  const kinds = ['violations', 'incomplete', 'passes', 'inapplicable'],
    of = x => {
      const m = new Map();
      for (const k of kinds) {
        for (const q of Array.isArray(x[k]) ? x[k] : []) {
          if (q) {
            m.set(q.id, [
              ...(m.get(q.id) ?? []),
              `${k}${q.error ? ` (rule crashed: ${String(q.error.message).slice(0, 90)})` : ''} ${q.nodes?.length ?? 0} nodes`
            ]);
          }
        }
      }
      return m;
    };
  if (
    !a ||
    !b ||
    !kinds.some(k => Array.isArray(a[k]) && Array.isArray(b[k]))
  ) {
    return null;
  }
  const x = of(a),
    y = of(b),
    bare = v =>
      (v ?? []).map(t => t.replace(/ \(rule crashed.*\)/, ' (crashed)')).join();
  for (const id of new Set([...x.keys(), ...y.keys()])) {
    if (bare(x.get(id)) !== bare(y.get(id))) {
      let extra;
      for (const k of kinds) {
        const t = r =>
            new Map(
              ((r[k] ?? []).find(q => q.id === id)?.nodes ?? []).map(n => [
                JSON.stringify(n.target),
                n
              ])
            ),
          p = t(a),
          q = t(b);
        for (const [n, v] of p) {
          if (!q.has(n)) {
            extra ??= `${k} only in the first build: ${n} ${String(v.html).slice(0, 160)}`;
          }
        }
        for (const [n, v] of q) {
          if (!p.has(n)) {
            extra ??= `${k} only in the second build: ${n} ${String(v.html).slice(0, 160)}`;
          }
        }
      }
      return {
        path: `rule[${id}]`,
        a: x.get(id)?.join(' + ') ?? 'missing',
        b: y.get(id)?.join(' + ') ?? 'missing',
        extra
      };
    }
  }
  return null;
}

// ---------------------------------------------------------------- runs inside the page
async function harness(spec) {
  const NativeEl = Element.prototype,
    qsa = {
      9: Document.prototype.querySelectorAll,
      11: DocumentFragment.prototype.querySelectorAll
    };
  const shadowOf = Object.getOwnPropertyDescriptor(NativeEl, 'shadowRoot').get,
    frameWin = Object.getOwnPropertyDescriptor(
      HTMLIFrameElement.prototype,
      'contentWindow'
    ).get,
    attr = NativeEl.getAttribute;
  const isFrame = e =>
    Object.prototype.toString.call(e) === '[object HTMLIFrameElement]';
  const frameDoc = e => {
    try {
      return frameWin.call(e)?.document ?? null;
    } catch {
      return null;
    }
  };
  const kidsOf = Object.getOwnPropertyDescriptor(
      Node.prototype,
      'childNodes'
    ).get,
    parentOf = Object.getOwnPropertyDescriptor(
      Node.prototype,
      'parentNode'
    ).get;
  function deep(root, out = [], frames = true) {
    const type = root.nodeType === 11 ? 11 : 9;
    for (const e of qsa[type].call(root, '*')) {
      out.push(e);
      const s = shadowOf.call(e);
      if (s) {
        deep(s, out, frames);
      }
      if (frames && isFrame(e)) {
        const d = frameDoc(e);
        if (d?.documentElement) {
          deep(d, out, frames);
        }
      }
    }
    return out;
  }
  const windows = () => [
    window,
    ...deep(document)
      .filter(isFrame)
      .filter(e => frameDoc(e)?.documentElement)
      .map(e => frameWin.call(e))
  ];
  const sleep = ms => new Promise(f => setTimeout(f, ms));
  async function install(win, b) {
    // axe's visuallySort is not transitive, and JavaScriptCore switches sort algorithm while a function warms up, so in WebKit
    // stock disagrees with itself from run to run. Give both builds the same fixed stable sort there.
    if (!win.__fz && spec.fixedSort) {
      const native = win.Array.prototype.sort;
      Object.defineProperty(win.Array.prototype, 'sort', {
        configurable: true,
        writable: true,
        value(cmp) {
          if (typeof cmp !== 'function') {
            return native.call(this, cmp);
          }
          const v = [];
          let holes = 0,
            undef = 0;
          for (let i = 0; i < this.length; i++) {
            if (!(i in this)) {
              holes++;
            } else if (this[i] === undefined) {
              undef++;
            } else {
              v.push(this[i]);
            }
          }
          for (let i = 1; i < v.length; i++) {
            const x = v[i];
            let lo = 0,
              hi = i;
            while (lo < hi) {
              const mid = (lo + hi) >> 1;
              if (cmp(x, v[mid]) < 0) {
                hi = mid;
              } else {
                lo = mid + 1;
              }
            }
            v.copyWithin(lo + 1, lo, i);
            v[lo] = x;
          }
          const n = this.length;
          for (let i = 0; i < n; i++) {
            if (i < v.length) {
              this[i] = v[i];
            } else if (i < v.length + undef) {
              this[i] = undefined;
            } else {
              delete this[i];
            }
          }
          return this;
        }
      });
    }
    win.__fz ??= {};
    if (win.__fz[b]) {
      return;
    }
    const caps = [],
      had = 'axe' in win,
      prev = win.axe,
      add = win.addEventListener,
      before = new Set(Object.getOwnPropertyNames(win));
    win.addEventListener = function (t, ...r) {
      if (t === 'message') {
        caps.push([t, ...r]);
        return undefined;
      }
      return add.call(this, t, ...r);
    };
    const s = win.document.createElementNS(
      'http://www.w3.org/1999/xhtml',
      'script'
    );
    await new Promise((ok, no) => {
      s.onload = ok;
      s.onerror = () => no(new Error('build did not load'));
      s.src = `${spec.origin}/build/${b}.js`;
      win.document.documentElement.append(s);
    });
    s.remove();
    delete win.addEventListener;
    const axe = win.axe;
    if (had) {
      win.axe = prev;
    } else {
      delete win.axe;
    }
    axe.configure({ allowedOrigins: ['<unsafe_all_origins>'] });
    win.__fz[b] = {
      axe,
      caps,
      globals: Object.getOwnPropertyNames(win)
        .filter(k => !before.has(k))
        .sort()
    };
  }
  let active;
  async function activate(b) {
    for (const win of windows()) {
      for (const n of spec.builds) {
        await install(win, n);
      }
      for (const n of spec.builds) {
        for (const c of win.__fz[n].caps) {
          win.removeEventListener(...c);
        }
      }
      for (const c of win.__fz[b].caps) {
        win.addEventListener(...c);
      }
      win.axe = win.__fz[b].axe;
    }
    active = b;
    return window.axe;
  }
  async function settle() {
    for (const e of deep(document).filter(isFrame)) {
      for (
        let k = 0;
        k < 200 &&
        frameDoc(e) &&
        (frameDoc(e).readyState !== 'complete' ||
          (attr.call(e, 'srcdoc') !== null &&
            frameDoc(e).URL !== 'about:srcdoc'));
        k++
      ) {
        await sleep(5);
      }
    }
    const all = deep(document);
    await Promise.all(
      all.map(e =>
        e.localName === 'img' && e.complete === false
          ? Promise.race([
              new Promise(f => {
                e.addEventListener('load', f);
                e.addEventListener('error', f);
              }),
              sleep(1000)
            ])
          : e.localName === 'audio' && e.readyState === 0 && attr.call(e, 'src')
            ? Promise.race([
                new Promise(f => {
                  e.addEventListener('loadedmetadata', f);
                  e.addEventListener('error', f);
                }),
                sleep(1500)
              ])
            : null
      )
    );
    await new Promise(f => requestAnimationFrame(() => setTimeout(f, 0)));
    // Chromium lays out content-visibility:hidden subtrees only when somebody measures them, so measure everything before the first build does
    for (let k = 0; k < 2; k++) {
      for (const e of deep(document)) {
        NativeEl.getBoundingClientRect.call(e);
        void getComputedStyle(e).height;
        for (const c of kidsOf.call(e)) {
          if (c.nodeType === 3) {
            const g = e.ownerDocument.createRange();
            g.selectNodeContents(c);
            g.getClientRects();
          }
        }
      }
    }
  }
  const root = () => document.documentElement;
  function mutate(o) {
    const doc = document,
      all = deep(doc).filter(
        e =>
          !['HTML', 'HEAD', 'BODY', 'LINK'].includes(
            String(e.tagName).toUpperCase()
          ) && parentOf.call(e)
      ),
      e = all[o.i % all.length];
    const heavy = n =>
      deep(n.ownerDocument ? { nodeType: 9, __proto__: n } : n).length;
    const holdsFrame = n => {
      for (let f of all.filter(isFrame)) {
        for (let p = f; p; p = parentOf.call(p) ?? p.host) {
          if (p === n) {
            return true;
          }
        }
      }
      return false;
    };
    if (['css', 'scrollTo', 'title'].includes(o.op)) {
      if (o.op === 'css') {
        const s = doc.createElementNS('http://www.w3.org/1999/xhtml', 'style');
        s.append(o.v);
        doc.documentElement.append(s);
      } else if (o.op === 'scrollTo') {
        window.scrollTo(0, o.y);
      } else {
        document.title = o.v;
      }
      return;
    }
    if (!e) {
      return;
    }
    if (o.op === 'attr') {
      if (!isFrame(e) || !/^(src|srcdoc|sandbox)$/.test(o.k)) {
        NativeEl.setAttribute.call(e, o.k, o.v);
      }
    } else if (o.op === 'unattr') {
      const n = NativeEl.getAttributeNames
        .call(e)
        .filter(k => !/^(src|srcdoc|sandbox|data|autoplay)$/.test(k));
      if (n.length) {
        NativeEl.removeAttribute.call(e, n[o.j % n.length]);
      }
    } else if (o.op === 'style') {
      const [v, p] = o.v.split(' !');
      e.style?.setProperty?.(o.k, v, p ?? '');
    } else if (o.op === 'big') {
      const c = all
          .map(x => [NativeEl.getElementsByTagName.call(x, '*').length, x])
          .filter(x => x[0] > 2)
          .sort((x, y) => y[0] - x[0])
          .slice(0, 25),
        x = c[o.i % c.length]?.[1];
      if (!x) {
        return;
      }
      if (o.k.startsWith('s:')) {
        x.style?.setProperty?.(o.k.slice(2), o.v);
      } else {
        NativeEl.setAttribute.call(x, o.k, o.v);
      }
    } else if (o.op === 'text') {
      const t = [];
      for (const r of all) {
        for (const c of r.childNodes ?? []) {
          if (c.nodeType === 3 && !/^(style|script)$/i.test(r.localName)) {
            t.push(c);
          }
        }
      }
      if (t.length) {
        t[o.i % t.length].data = o.v;
      }
    } else if (o.op === 'scroll') {
      const c = all.filter(
        x => x.scrollHeight > x.clientHeight + 5 && x.clientHeight
      );
      const x = c[o.i % c.length];
      if (x) {
        x.scrollLeft = o.x;
        x.scrollTop = o.y;
      }
    } else if (o.op === 'prop') {
      const c = all.filter(x => o.k in x);
      const x = c[o.i % c.length];
      if (x) {
        x[o.k] = o.v;
      }
    } else if (o.op === 'modal') {
      const c = all.filter(x => x.localName === 'dialog');
      const x = c[o.i % c.length];
      if (x) {
        if (x.open) {
          x.close();
        } else {
          x.showModal();
        }
      }
    } else if (o.op === 'popover') {
      const c = all.filter(x => attr.call(x, 'popover') !== null);
      const x = c[o.i % c.length];
      if (x) {
        x.togglePopover?.();
      }
    } else if (o.op === 'focus') {
      if (typeof e.focus === 'function') {
        e.focus({ preventScroll: true });
      }
    } else if (o.op === 'shadow') {
      const c = all.filter(
        x =>
          /^(div|span|section|p|article|x-card)$/.test(x.localName) &&
          !shadowOf.call(x) &&
          !holdsFrame(x)
      );
      const x = c[o.i % c.length];
      if (x) {
        x.attachShadow({ mode: 'open' }).innerHTML =
          `<slot></slot>${o.v.replace(/<iframe.*?<\/iframe>/gs, '')}`;
      }
    } else if (holdsFrame(e)) {
      return;
    } else if (o.op === 'remove') {
      parentOf.call(e).removeChild(e);
    } else if (o.op === 'swap') {
      const n = Object.getOwnPropertyDescriptor(
        NativeEl,
        'nextElementSibling'
      ).get.call(e);
      if (n && !holdsFrame(n)) {
        parentOf.call(e).insertBefore(n, e);
      }
    } else if (o.op === 'clone') {
      parentOf.call(e).replaceChild(Node.prototype.cloneNode.call(e, true), e);
    } else if (o.op === 'move') {
      const t = all[o.j % all.length];
      if (
        t &&
        !Node.prototype.contains.call(e, t) &&
        !/^(style|script|title|iframe|textarea)$/i.test(t.localName) &&
        t.ownerDocument === e.ownerDocument
      ) {
        try {
          Node.prototype.insertBefore.call(
            t,
            e,
            Object.getOwnPropertyDescriptor(
              Node.prototype,
              'firstChild'
            ).get.call(t)
          );
        } catch {}
      }
    } else if (o.op === 'insert') {
      NativeEl.insertAdjacentHTML.call(
        e,
        'beforebegin',
        o.v.replace(/<iframe.*?<\/iframe>/gs, '')
      );
    }
  }

  // structural comparison: same types, same keys in the same order, same array order, same elements, NaN/-0/undefined distinguished
  const show = v => {
    try {
      if (v instanceof Node) {
        return `<${v.nodeName}>`;
      }
      return (
        typeof v === 'string'
          ? JSON.stringify(v)
          : typeof v === 'object'
            ? JSON.stringify(v)
            : String(v)
      )?.slice(0, 220);
    } catch {
      return Object.prototype.toString.call(v);
    }
  };
  const plain = v => {
    if (v && typeof v === 'object') {
      if (typeof v.nodeType === 'number' && typeof v.nodeName === 'string') {
        return v;
      }
      if (v.actualNode) {
        return v.actualNode;
      }
      if (typeof v.toJSON === 'function') {
        return v.toJSON();
      }
      if (v instanceof Map) {
        return [...v];
      }
      if (
        v instanceof Set ||
        /List\]|Collection\]/.test(Object.prototype.toString.call(v))
      ) {
        return [...v];
      }
      if (v instanceof DOMRectReadOnly) {
        return [v.x, v.y, v.width, v.height];
      }
    }
    return v;
  };
  function diff(a, b, path = '', seen = 0) {
    a = plain(a);
    b = plain(b);
    if (Object.is(a, b)) {
      return null;
    }
    if (crashText(a, b)) {
      out.crash.push({ path, a, b });
      return null;
    }
    if (
      typeof a !== 'object' ||
      typeof b !== 'object' ||
      !a ||
      !b ||
      a.nodeType ||
      b.nodeType
    ) {
      return typeof a === 'function' && typeof b === 'function'
        ? null
        : { path: path || '/', a: show(a), b: show(b) };
    }
    if (seen > 40) {
      return null;
    }
    if (Array.isArray(a) !== Array.isArray(b)) {
      return { path, a: show(a), b: show(b) };
    }
    const skip = k => !(k === 'stack' && typeof a.message === 'string'),
      ka = Object.keys(a).filter(skip),
      kb = Object.keys(b).filter(skip);
    if (Array.isArray(a)) {
      const n = Math.max(a.length, b.length);
      for (let i = 0; i < n; i++) {
        const d =
          !(i in a) && !(i in b) && i < a.length && i < b.length
            ? null
            : i in a && i in b
              ? diff(
                  a[i],
                  b[i],
                  `${path}[${typeof a[i]?.id === 'string' && !/any|all|none/.test(path) ? `${i}:${a[i].id}` : i}]`,
                  seen + 1
                )
              : {
                  path: `${path}.length`,
                  a: a.length,
                  b: b.length,
                  extra: show(a.length > b.length ? a[i] : b[i])
                };
        if (d) {
          return d;
        }
      }
      return null;
    }
    for (const k of ka) {
      if (k in b) {
        const d = diff(a[k], b[k], path ? `${path}.${k}` : k, seen + 1);
        if (d) {
          return d;
        }
      }
    }
    if (ka.join('\0') !== kb.join('\0')) {
      return { path: `${path} (keys)`, a: ka.join(), b: kb.join() };
    }
    return null;
  }
  const pack = (v, all, d = 0) => {
    v = plain(v);
    if (v === undefined) {
      return { $: 'undefined' };
    }
    if (typeof v === 'number' && (!Number.isFinite(v) || Object.is(v, -0))) {
      return { $: Object.is(v, -0) ? '-0' : String(v) };
    }
    if (typeof v === 'function') {
      return { $: 'fn' };
    }
    if (!v || typeof v !== 'object') {
      return v;
    }
    if (v.nodeType) {
      return { $: `el ${all.indexOf(v)} ${v.nodeName}` };
    }
    if (d > 40) {
      return 0;
    }
    if (Array.isArray(v)) {
      return Array.from(v, x => pack(x, all, d + 1));
    }
    const o = {};
    for (const k of Object.keys(v)) {
      if (k !== 'stack' || typeof v.message !== 'string') {
        o[k] = pack(v[k], all, d + 1);
      }
    }
    return o;
  };

  const attempt = async f => {
    let timer;
    try {
      return {
        ok: await Promise.race([
          f(),
          new Promise((_, no) => {
            timer = setTimeout(() => no(new Error('FUZZ TIMEOUT')), 20000);
          })
        ])
      };
    } catch (e) {
      return {
        error: String(e?.message ?? e)
          .split(/\n(?=.*https?:)/)[0]
          .replace(/\nTypeError: ?$/, '')
      };
    } finally {
      clearTimeout(timer);
    }
  };
  const snap = () =>
    windows()
      .map(win => win.document.documentElement.outerHTML)
      .join('\n') +
    deep(document)
      .map(e => shadowOf.call(e)?.innerHTML ?? '')
      .join('');
  // the browser itself moves focus and scroll a moment after a mutation (focus fix-up, scroll anchoring)
  const place = () =>
    [
      windows().map(
        win =>
          `${win.scrollX},${win.scrollY} ${win.document.activeElement?.localName}`
      ),
      deep(document)
        .map(e => e.scrollTop || '')
        .join('')
    ].join('|');
  const geometry = () =>
    deep(document).map(e => {
      const q = NativeEl.getBoundingClientRect.call(e),
        t = [q.x, q.y, q.width, q.height, e.scrollWidth, e.scrollHeight];
      for (const z of NativeEl.getClientRects.call(e)) {
        t.push(z.x, z.y, z.width, z.height);
      }
      for (const c of kidsOf.call(e)) {
        if (c.nodeType === 3) {
          const g = e.ownerDocument.createRange();
          g.selectNodeContents(c);
          for (const z of g.getClientRects()) {
            t.push(z.x, z.y, z.width, z.height);
          }
        }
      }
      return `${e.localName} ${t.map(n => (typeof n === 'number' ? n : 0))}`;
    });
  function options(axe, st) {
    const o = structuredClone(st.opt ?? {}),
      all = axe.getRules().map(x => x.ruleId);
    if (st.full && !spec.rule) {
      o.rules = Object.fromEntries(all.map(x => [x, { enabled: true }]));
    }
    const ro = st.runOnly;
    if (ro?.type === 'rulePick') {
      o.runOnly = {
        type: 'rule',
        values: Array.from(
          { length: ro.n },
          (_, i) => all[(ro.k + i * 37) % all.length]
        )
      };
    } else if (ro) {
      o.runOnly = structuredClone(ro);
    }
    if (spec.rule && st.full) {
      o.runOnly = { type: 'rule', values: [spec.rule] };
    }
    return o;
  }
  function context(st, axe) {
    const c = st.ctx;
    if (!c) {
      return document;
    }
    if (c.kind === 'raw') {
      return structuredClone(c.v);
    }
    const pool =
      c.kind === 'nodes'
        ? deep(document, [], false).filter(e => root().contains(e))
        : [];
    let get = i => pool[i % pool.length];
    if (c.kind === 'selectors') {
      const all = deep(document);
      axe.setup();
      const own = [...document.querySelectorAll('body *')];
      try {
        const cache = new Map();
        get = i => {
          const e = own[i % own.length];
          if (!cache.has(e)) {
            cache.set(e, [axe.utils.getSelector(e)].flat());
          }
          return cache.get(e);
        };
        const inc = c.inc?.map(get),
          exc = c.exc?.map(get);
        return {
          ...(inc ? { include: inc } : {}),
          ...(exc ? { exclude: exc } : {})
        };
      } finally {
        axe.teardown();
      }
    }
    return {
      ...(c.inc ? { include: c.inc.map(get) } : {}),
      ...(c.exc ? { exclude: c.exc.map(get) } : {})
    };
  }
  function commons(axe, salt) {
    const out = [],
      rec = (n, f) => {
        let v;
        try {
          v = f();
        } catch (e) {
          v = { threw: e.message };
        }
        out.push({ id: n, v });
      };
    let s = salt;
    const next = n => (
      (s = (Math.imul(s, 1103515245) + 12345) >>> 0),
      (s >>> 8) % n
    );
    axe.setup(document);
    try {
      const C = axe.commons,
        U = axe.utils,
        own = deep(document, [], false),
        els = Array.from(
          { length: Math.min(own.length, 45) },
          () => own[next(own.length)]
        );
      const F = {
        accessibleText: e => C.text.accessibleText(e),
        accessibleTextIn: e => C.text.accessibleText(e, true),
        visibleText: (e, v) => C.text.visibleVirtual(v),
        visibleSr: (e, v) => C.text.visibleVirtual(v, true),
        subtreeText: (e, v) => C.text.subtreeText(v),
        labelText: (e, v) => C.text.labelText(v),
        labelVirtual: (e, v) => C.text.labelVirtual(v),
        formValue: (e, v) => C.text.formControlValue(v),
        titleText: (e, v) => C.text.titleText(v),
        nativeAlt: (e, v) => C.text.nativeTextAlternative(v),
        nodes: (e, v) => C.text.visibleTextNodes(v).map(x => x.actualNode),
        human: (e, v) => C.text.isHumanInterpretable(e.textContent),
        role: (e, v) => C.aria.getRole(v),
        roleNoImplicit: (e, v) => C.aria.getRole(v, { noImplicit: true }),
        roleDpub: (e, v) => C.aria.getRole(v, { dpub: true, fallback: true }),
        roleNoPres: (e, v) => C.aria.getRole(v, { noPresentational: true }),
        roleChromium: (e, v) => C.aria.getRole(v, { chromium: true }),
        implicit: (e, v) => C.aria.implicitRole(v),
        explicit: (e, v) => C.aria.getExplicitRole(v),
        unallowed: (e, v) => C.aria.getElementUnallowedRoles(v),
        ariaLabel: (e, v) => C.aria.arialabelText(v),
        labelledby: (e, v) => C.aria.arialabelledbyText(v),
        owned: (e, v) => C.aria.getOwnedVirtual(v).map(x => x.actualNode),
        isRef: e => C.aria.isAccessibleRef(e),
        refs: e => C.aria.getAccessibleRefs(e),
        valid: e =>
          NativeEl.getAttributeNames
            .call(e)
            .filter(k => /^aria-/.test(k))
            .map(k => {
              try {
                return C.aria.validateAttrValue(e, k);
              } catch (x) {
                return x.message;
              }
            }),
        onScreen: e => C.dom.isVisibleOnScreen(e),
        toSr: e => C.dom.isVisibleToScreenReaders(e),
        visible: e => C.dom.isVisible?.(e, true),
        hiddenAll: e => C.dom.isHiddenForEveryone(e),
        focusable: e => C.dom.isFocusable(e),
        tabOrder: e => C.dom.isInTabOrder(e),
        offscreen: e => C.dom.isOffscreen(e),
        inert: (e, v) => C.dom.isInert(v),
        opaque: e => C.dom.isOpaque(e),
        stack: e => C.dom.getElementStack(e),
        textStack: e => C.dom.getTextElementStack(e),
        textRects: e => C.dom.getVisibleChildTextRects(e),
        size: (e, v) => C.dom.getTargetSize(v),
        rects: (e, v) => C.dom.getTargetRects(v),
        near: (e, v) => C.dom.findNearbyElms(v, 10).map(x => x.actualNode),
        textBlock: e => C.dom.isInTextBlock(e),
        multiline: e => C.dom.isMultiline(e),
        hasContent: e => C.dom.hasContent(e),
        visual: e => C.dom.isVisualContent(e),
        clip: (e, v) =>
          C.dom.getOverflowHiddenAncestors(v).map(x => x.actualNode),
        coords: e => C.dom.getElementCoordinates(e),
        upDiv: e => C.dom.findUp(e, 'div, section'),
        composed: e => C.dom.getComposedParent(e),
        tabbable: (e, v) => C.dom.getTabbableElements(v).map(x => x.actualNode),
        modal: () => C.dom.isModalOpen(),
        focusOrder: e => C.dom.insertedIntoFocusOrder(e),
        langText: (e, v) => C.dom.hasLangText(v),
        contains: e => C.dom.visuallyContains(e, e.parentElement ?? e),
        overlaps: e =>
          C.dom.visuallyOverlaps(
            e.getBoundingClientRect(),
            e.parentElement ?? e
          ),
        idrefs: e => C.dom.idrefs(e, 'aria-labelledby'),
        skip: e => C.dom.isSkipLink(e),
        nativeFocus: e => C.dom.isNativelyFocusable(e),
        url: e => C.dom.urlPropsFromAttribute(e, 'href'),
        bg: e => {
          const l = [];
          C.color.incompleteData.clear();
          return [
            C.color.getBackgroundColor(e, l),
            l,
            C.color.incompleteData.get('bgColor')
          ];
        },
        fg: e => {
          C.color.incompleteData.clear();
          return [
            C.color.getForegroundColor(e),
            C.color.incompleteData.get('fgColor')
          ];
        },
        bgStack: e => C.color.getBackgroundStack(e),
        shadows: e => C.color.getTextShadowColors(e),
        shadowsMax: e =>
          C.color.getTextShadowColors(e, { minRatio: 0.1, maxRatio: 0.5 }),
        rectStack: e => C.color.getRectStack(e),
        hasImage: e => C.color.elementHasImage(e, getComputedStyle(e)),
        distinct: e => C.color.elementIsDistinct(e, e.parentElement ?? e),
        ownBg: e => C.color.getOwnBackgroundColor(getComputedStyle(e)),
        contrast: e => {
          const f = C.color.getForegroundColor(e),
            b = C.color.getBackgroundColor(e);
          return f && b
            ? [
                C.color.getContrast(b, f),
                f.toHexString(),
                b.toHexString(),
                f.getRelativeLuminance()
              ]
            : null;
        },
        selector: e => U.getSelector(e),
        ancestry: e => U.getAncestry(e),
        xpath: e => U.getXpath(e),
        attrs: e => U.getNodeAttributes(e).length,
        isHtml: e => U.isHtmlElement(e),
        scroll: e => {
          const x = U.getScroll(e);
          return x && [x.elm, x.top, x.left];
        },
        dq: e => {
          const q = new U.DqElement(e);
          return [q.source, q.selector, q.xpath, q.ancestry];
        },
        inContext: (e, v) =>
          C.matches.fromDefinition(v, {
            nodeName: ['a', 'button', 'div'],
            attributes: { role: null }
          }),
        semantic: (e, v) => C.matches.semanticRole(v, ['button', 'link']),
        sectioning: (e, v) => C.matches.inSectioningContent?.(v),
        disabled: (e, v) => C.forms.isDisabled(v),
        listbox: e => C.forms.isAriaListbox(e),
        autocomplete: e =>
          C.text.isValidAutocomplete(attr.call(e, 'autocomplete') ?? '')
      };
      const names = Object.keys(F); // elements outside the flattened tree have no virtual node, so some probes throw; both builds must
      for (const e of els) {
        for (let k = 0; k < 9; k++) {
          const n = names[next(names.length)];
          rec(`${n}(${e.localName})`, () => F[n](e, U.getNodeFromTree(e)));
        }
      }
      for (const t of own.filter(e => e.localName === 'table').slice(0, 3)) {
        rec('toGrid', () => C.table.toGrid(t));
        rec('isDataTable', () => C.table.isDataTable(t));
        for (const c of [...t.querySelectorAll('td,th')].slice(0, 25)) {
          rec('getHeaders', () => C.table.getHeaders(c));
          rec('scope', () => C.table.getScope(c));
          rec('colHeader', () => [
            C.table.isColumnHeader(c),
            C.table.isRowHeader(c),
            C.table.isDataCell(c),
            C.table.getCellPosition(c)
          ]);
        }
      }
      const vals = own
        .slice(0, 200)
        .flatMap(e => {
          const c = getComputedStyle(e);
          return [
            c.color,
            c.backgroundColor,
            ...(c.textShadow.match(/(rgb|color|ok|la|lc)[^)]*\)/g) ?? [])
          ];
        })
        .concat([
          '#abc',
          '#abcd',
          'rgb(1 2 3 / 50%)',
          'red',
          'bogus',
          '',
          'color(srgb 1.2 -0.1 0.5)',
          'oklch(0.7 0.3 150)',
          'RGB(1,2,3)',
          'rgba(0,0,0,0.0039)'
        ]);
      for (const v of new Set(vals)) {
        rec(`Color ${v}`, () => {
          const c = new C.color.Color();
          c.parseString(v);
          return [
            c,
            c.toHexString(),
            c.getRelativeLuminance(),
            c.r,
            c.g,
            c.b,
            new C.color.Color(c).toJSON(),
            C.color.incompleteData.get('colorParse')?.reason
          ];
        });
      }
      const cols = [...new Set(vals)].slice(0, 14).map(v => {
        try {
          return new C.color.Color().parseString(v);
        } catch {
          return new C.color.Color(1, 2, 3, 0.5);
        }
      });
      for (const m of [
        'normal',
        'multiply',
        'overlay',
        'color-dodge',
        'hue',
        'saturation',
        'luminosity',
        'soft-light',
        undefined
      ]) {
        for (let k = 0; k < 4; k++) {
          const f = cols[next(cols.length)],
            b = cols[next(cols.length)];
          rec(`flatten ${m}`, () => {
            const c = C.color.flattenColors(f, b, m);
            return [c, c.r, C.color.getContrast(c, b)];
          });
        }
      }
      for (const q of [
        '*',
        'div',
        'a[href]',
        '[role]:not(p)',
        '.c1 > *',
        'body *',
        'li, td',
        '#i1',
        'h1,h2,p',
        ':is(p,div)',
        'html:not(html *)',
        '[class~="c1"]',
        '[aria-label^="A"]',
        'section div p',
        '#i1 *',
        'svg'
      ]) {
        rec(`qsa ${q}`, () =>
          U.querySelectorAll(axe._tree, q).map(x => x.actualNode)
        );
      }
      const rs = Array.from(
        { length: 6 },
        () => new DOMRect(next(60), next(60), next(50) + 0.5, next(50))
      );
      rec('splitRects', () => C.math.splitRects(rs[0], rs.slice(1)));
      rec('rectMath', () => [
        C.math.getOffset(
          U.getNodeFromTree(els[0]),
          U.getNodeFromTree(els[1]),
          12
        ),
        C.math.rectsOverlap(rs[0], rs[1]),
        C.math.getBoundingRect(rs[0], rs[1]),
        C.math.getIntersectionRect(rs[0], rs[1])
      ]);
      for (const x of [
        '1a',
        '-',
        '--a',
        'a b',
        'é',
        '\u0000',
        '👍',
        'a.b:c',
        ''
      ]) {
        rec('escape', () => U.escapeSelector(x));
      }
    } finally {
      axe.teardown();
    }
    return out;
  }
  const virtuals = (axe, nodes) =>
    nodes.flatMap(n =>
      w0(axe).map(id => {
        try {
          return [id, axe.runVirtualRule(id, serial(axe, n))];
        } catch (e) {
          return [id, { threw: e.message }];
        }
      })
    );
  const serial = (axe, n, parent = null) => {
    const v = new axe.SerialVirtualNode({
      nodeName: n.nodeName,
      nodeType: n.nodeType,
      nodeValue: n.nodeValue,
      attributes: { ...n.attributes }
    });
    v.parent = parent;
    v.children = (n.children ?? []).map(k => serial(axe, k, v));
    return v;
  };
  const w0 = () => [
    'aria-allowed-attr',
    'aria-allowed-role',
    'aria-roles',
    'aria-valid-attr-value',
    'aria-valid-attr',
    'aria-required-attr',
    'aria-prohibited-attr',
    'aria-conditional-attr',
    'aria-toggle-field-name',
    'aria-input-field-name',
    'aria-command-name',
    'autocomplete-valid',
    'button-name',
    'link-name',
    'image-alt',
    'label',
    'input-button-name',
    'role-img-alt',
    'svg-img-alt',
    'nested-interactive',
    'presentation-role-conflict',
    'empty-heading',
    'frame-title',
    'meta-viewport',
    'html-lang-valid',
    'tabindex'
  ];
  const strip = o => {
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      const { timestamp, ...r } = o.env
        ? { ...o, env: { ...o.env, timestamp: 0 } }
        : o;
      delete r.toolOptions;
      return r;
    }
    return o;
  };

  const out = {
    crash: [],
    mismatches: [],
    seen: [],
    runs: 0,
    els: 0,
    packed: []
  };
  const add = (i, what, d) => {
    if (d) {
      out.mismatches.push({ step: i, what, ...d });
    }
  };
  await settle();
  out.els = deep(document).length;
  const kept = [];
  let flip = spec.flip;
  for (let i = 0; i < spec.steps.length && !out.mismatches.length; i++) {
    const st = spec.steps[i];
    if (st.kind === 'mutate') {
      for (const o of st.ops) {
        try {
          mutate(o);
        } catch (e) {
          out.mutateErrors = [
            ...(out.mutateErrors ?? []),
            `${o.op}: ${e.message}`
          ];
        }
      }
      await settle();
      if (!deep(document).length) {
        break;
      }
      continue;
    }
    const res = {},
      still = [place(), ...geometry()];
    flip = !flip;
    for (const b of flip ? [...spec.builds].reverse() : spec.builds) {
      const axe = await activate(b),
        before = snap(),
        opts = st.kind === 'run' ? options(axe, st) : null;
      let ctx;
      try {
        ctx = st.kind === 'run' ? context(st, axe) : null;
      } catch (e) {
        ctx = document;
      }
      const r = await attempt(async () =>
        st.kind === 'run'
          ? strip(await axe.run(ctx, opts))
          : st.kind === 'commons'
            ? commons(axe, st.salt)
            : virtuals(axe, st.nodes).map(([k, v]) => [k, strip(v)])
      );
      r.options = opts;
      r.leak = axe._tree ? 'axe._tree not cleared' : null;
      r.running = axe._running;
      res[b] = r;
      out.runs++;
      const after = snap();
      if (after !== before) {
        let k = 0;
        while (after[k] === before[k]) {
          k++;
        }
        add(i, `${b} changed the page during ${st.kind}`, {
          path: 'DOM',
          a: before.slice(Math.max(0, k - 60), k + 60),
          b: after.slice(Math.max(0, k - 60), k + 60)
        });
      }
      if (r.error === 'FUZZ TIMEOUT') {
        out.timeout = `${b} step ${i}`;
        if (b !== spec.builds[0] && res[spec.builds[0]]?.ok) {
          add(i, 'timeout', {
            path: b,
            a: 'finished',
            b: 'no result within 20 s'
          });
        }
      }
      if (spec.coverage && st.full && r.ok && b === spec.builds[0]) {
        for (const t of [
          'violations',
          'incomplete',
          'passes',
          'inapplicable'
        ]) {
          for (const x of r.ok[t]) {
            out.seen.push(`${t} ${x.id}`);
            for (const n of x.nodes) {
              for (const c of [...n.any, ...n.all, ...n.none]) {
                out.seen.push(
                  `msg ${c.id} ${t === 'passes' ? 'pass' : t} ${c.data?.messageKey ?? (Array.isArray(c.data) ? 'list' : '')}`
                );
              }
            }
          }
        }
      }
    }
    if (out.timeout) {
      break;
    }
    const now = [place(), ...geometry()],
      moved = now.findIndex((g, k) => g !== still[k]);
    if (moved >= 0 || now.length !== still.length) {
      out.moved = `step ${i}: ${still[moved]} -> ${now[moved]}`;
      await settle();
      if ((st.tries = (st.tries ?? 0) + 1) < 4) {
        i--;
        continue;
      }
      break;
    }
    if (spec.builds.length === 2) {
      const [a, b] = spec.builds.map(n => res[n]);
      add(i, st.kind, outcomeDiff(a.ok, b.ok) ?? diff(a, b));
      kept.push([i, st.kind, a, b, JSON.stringify(pack(a.ok, []))]);
    } else {
      const all = deep(document);
      out.packed.push([i, st.kind, pack(res[spec.builds[0]], all), still]);
    }
  }
  if (spec.builds.length === 2) {
    if (!out.mismatches.length) {
      for (const [i, what, a, b, s] of kept) {
        add(
          i,
          `${what} (result changed by a later run)`,
          JSON.stringify(pack(a.ok, [])) === s ? diff(a, b) : null
        );
      }
    }
    for (const win of windows()) {
      const f = win.__fz;
      const extra =
        f?.[spec.builds[1]]?.globals.filter(
          k => k !== 'axe' && k !== '__core-js_shared__'
        ) ?? [];
      if (extra.length) {
        add(-1, 'globals', { path: 'window', a: '', b: extra.join() });
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- runner
const wav = Buffer.alloc(44 + 96000, 128);
wav.write('RIFF', 0);
wav.writeUInt32LE(36 + 96000, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(8000, 24);
wav.writeUInt32LE(8000, 28);
wav.writeUInt16LE(1, 32);
wav.writeUInt16LE(8, 34);
wav.write('data', 36);
wav.writeUInt32LE(96000, 40);
const docs = new Map();
const server = http
  .createServer((q, r) => {
    const p = q.url.split('?')[0],
      send = (type, body, h = {}) => {
        r.writeHead(200, {
          'content-type': type,
          'cache-control': 'no-store',
          ...h
        });
        r.end(body);
      };
    if (docs.has(p)) {
      return send(docs.get(p).type, docs.get(p).body);
    }
    const b = builds.find(
      x => p === `/build/${x.name}.js` || p === `/build/${x.name}2.js`
    );
    if (b) {
      return send('text/javascript; charset=utf-8', b.src, {
        'cache-control': 'max-age=3600'
      });
    }
    if (p === '/ext.css') {
      return send(
        'text/css',
        '.c1{color:#767676} @media (orientation: landscape){ body.c4{ transform: rotate(90deg) } }'
      );
    }
    if (p === '/beep.wav') {
      const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? '');
      if (!m) {
        return send('audio/wav', wav, { 'accept-ranges': 'bytes' });
      }
      const s = Number(m[1]),
        e = m[2] ? Math.min(Number(m[2]), wav.length - 1) : wav.length - 1;
      r.writeHead(206, {
        'content-type': 'audio/wav',
        'accept-ranges': 'bytes',
        'content-range': `bytes ${s}-${e}/${wav.length}`
      });
      return r.end(wav.subarray(s, e + 1));
    }
    r.writeHead(404);
    r.end();
  })
  .listen(0, '127.0.0.1');
await new Promise(f => server.once('listening', f));
const origin = `http://127.0.0.1:${server.address().port}`;
const src = `(spec => { const crashText = ${crashText}; ${outcomeDiff}; return (${harness})(spec); })`;
async function visit(W, c, names, extra = {}) {
  const p = (W.pages[c.dsf] ??= await (
    await W.browser.newContext({ deviceScaleFactor: c.dsf, bypassCSP: true })
  ).newPage());
  if (!p.fz) {
    p.fz = true;
    p.on('dialog', d => d.dismiss().catch(() => {}));
  }
  const path = `/case-${c.idx}${c.xhtml ? '.xhtml' : '.html'}`;
  docs.set(path, {
    type: c.xhtml ? 'application/xhtml+xml' : 'text/html; charset=utf-8',
    body: docHtml(c.page, c.xhtml)
  });
  try {
    if (p.fzSize !== c.size.join()) {
      await p.setViewportSize({ width: c.size[0], height: c.size[1] });
      p.fzSize = c.size.join();
    }
    await p.goto(origin + path, { waitUntil: 'load', timeout: 20000 });
    return await Promise.race([
      p.evaluate(
        `(${src})(${JSON.stringify({ origin, builds: names, steps: c.steps, flip: c.flip, rule: c.rule, coverage: !!flag('coverage'), fixedSort: W.browser.browserType().name() === 'webkit', ...extra })})`
      ),
      new Promise((_, no) =>
        setTimeout(() => no(new Error('case took over 60 s')), 60000).unref()
      )
    ]);
  } catch (e) {
    delete W.pages[c.dsf];
    await p
      .context()
      .close()
      .catch(() => {});
    throw e;
  } finally {
    docs.delete(path);
  }
}
function diffPacked(a, b, path = '') {
  if (Object.is(a, b) || crashText(a, b)) {
    return null;
  }
  if (
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    !a ||
    !b ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return {
      path,
      a: JSON.stringify(a)?.slice(0, 220),
      b: JSON.stringify(b)?.slice(0, 220)
    };
  }
  const ka = Object.keys(a),
    kb = Object.keys(b);
  for (const k of ka) {
    if (k in b) {
      const id =
        Array.isArray(a) &&
        typeof a[k]?.id === 'string' &&
        !/any|all|none/.test(path)
          ? `:${a[k].id}`
          : '';
      const d = diffPacked(
        a[k],
        b[k],
        Array.isArray(a) ? `${path}[${k}${id}]` : path ? `${path}.${k}` : k
      );
      if (d) {
        return d;
      }
    }
  }
  return ka.join('\0') === kb.join('\0')
    ? null
    : { path: `${path} (keys)`, a: ka.join(), b: kb.join() };
}
// isolated cases load the page once per build, so nothing one build leaves behind can hide a difference
async function compare(W, c, names = [A, B], tries = 0) {
  if (!c.isolated) {
    return visit(W, c, names);
  }
  const x = await visit(W, c, [names[0]]),
    y = await visit(W, c, [names[1]]);
  const mismatches = [...x.mismatches, ...y.mismatches],
    runs = x.runs + y.runs;
  // the browser does not always lay out the same page the same way twice; only equal layouts can be compared
  for (let i = 0; i < Math.min(x.packed.length, y.packed.length); i++) {
    const p = x.packed[i].pop(),
      q = y.packed[i].pop(),
      at = p.findIndex((g, k) => g !== q[k]);
    if (at < 0 && p.length === q.length) {
      continue;
    }
    if (tries < 4) {
      return compare(W, c, names, tries + 1);
    }
    return {
      ...x,
      mismatches,
      runs,
      moved: `two loads of the page differ at step ${x.packed[i][0]}: ${p[at]} | ${q[at]}`
    };
  }
  for (
    let i = 0;
    i < Math.max(x.packed.length, y.packed.length) && !mismatches.length;
    i++
  ) {
    const d =
      outcomeDiff(x.packed[i]?.[2]?.ok, y.packed[i]?.[2]?.ok) ??
      diffPacked(x.packed[i], y.packed[i]);
    if (d) {
      mismatches.push({
        step: x.packed[i]?.[0] ?? -1,
        what: `${x.packed[i]?.[1]} (isolated)`,
        ...d,
        path: d.path.replace(/^\[2\]\.?(ok\.)?/, '')
      });
    }
  }
  return { ...x, mismatches, runs, timeout: x.timeout ?? y.timeout };
}
const signature = m =>
  `${m.what} ${m.path}`
    .replace(/\[\d+:?/g, '[')
    .replace(/\((#|rgb|color|la|ok).*$/, '(')
    .slice(0, 160);
const coarse = m =>
  /(^rule\[|violations|incomplete|passes|inapplicable)/.test(m.path)
    ? 'axe.run'
    : m.what;
const ruleOf = m =>
  /^run/.test(m.what)
    ? (/^rule\[([\w-]+)\]/.exec(m.path)?.[1] ??
      /\[\d+:([\w-]+)\]/.exec(m.path)?.[1])
    : undefined;

// ---------------------------------------------------------------- shrinker
async function shrink(W, c, m, secs) {
  const end = Date.now() + secs * 1000;
  let best = c,
    bestM = m,
    tries = 0;
  const test = async x => {
    if (Date.now() > end) {
      return false;
    }
    tries++;
    try {
      const r = await compare(W, x);
      const hit = r.mismatches[0];
      if (hit && coarse(hit) === coarse(m)) {
        best = x;
        bestM = hit;
        return true;
      }
    } catch {}
    return false;
  };
  const edit = f => {
    const x = structuredClone(best);
    return f(x) === false ? null : x;
  };
  if (c.isolated) {
    await test(
      edit(x => {
        x.isolated = false;
      })
    );
  }
  if (ruleOf(m)) {
    await test(
      edit(x => {
        x.rule = ruleOf(m);
      })
    );
  }
  for (let i = best.steps.length - 1; i >= 0; i--) {
    await test(
      edit(x => {
        x.steps.splice(i, 1);
        return x.steps.length > 0;
      }) ?? best
    );
  }
  // every list of siblings in the page, found again after each edit because the page changes under us
  const lists = x => {
    const o = [];
    const walk = l => {
      o.push(l);
      for (const n of l) {
        if (typeof n === 'object') {
          walk(n.c);
          if (n.sh) {
            walk(n.sh);
          }
          if (n.fr) {
            walk(n.fr.head);
            walk(n.fr.body.c);
          }
        }
      }
    };
    walk(x.page.body.c);
    walk(x.page.head);
    return o;
  };
  const elems = x => {
    const o = [x.page.body];
    for (const l of lists(x)) {
      for (const n of l) {
        if (typeof n === 'object') {
          o.push(n);
          if (n.fr) {
            o.push(n.fr.body);
          }
        }
      }
    }
    return o;
  };
  for (
    let round = 0, before = '';
    round < 4 && before !== JSON.stringify(best) && Date.now() < end;
    round++
  ) {
    before = JSON.stringify(best);
    for (let li = 0; li < lists(best).length && Date.now() < end; li++) {
      for (let size = Math.max(1, lists(best)[li].length >> 1); ; size >>= 1) {
        for (
          let at = 0;
          li < lists(best).length &&
          at < lists(best)[li].length &&
          Date.now() < end;
        ) {
          if (
            !(await test(
              edit(x => {
                lists(x)[li].splice(at, size);
              })
            ))
          ) {
            at += size;
          }
        }
        if (size <= 1) {
          break;
        }
      }
    }
    for (let li = 0; li < lists(best).length && Date.now() < end; li++) {
      for (
        let at = 0;
        li < lists(best).length && at < lists(best)[li].length;
        at++
      ) {
        const n = lists(best)[li][at];
        if (typeof n === 'object' && n.c.length && !n.fr) {
          await test(
            edit(x => {
              const l = lists(x)[li];
              l.splice(at, 1, ...l[at].c);
            })
          );
        } else if (typeof n === 'string' && n.length > 1) {
          await test(
            edit(x => {
              lists(x)[li][at] = 'a';
            })
          );
        }
      }
    }
    for (let i = 0; i < elems(best).length && Date.now() < end; i++) {
      const n = elems(best)[i];
      for (const key of ['a', 's']) {
        for (const k of Object.keys(n[key])) {
          await test(
            edit(x => {
              delete elems(x)[i][key][k];
            })
          );
        }
      }
      if (n.sh) {
        await test(
          edit(x => {
            delete elems(x)[i].sh;
          })
        );
      }
    }
    for (let i = 0; i < best.steps.length; i++) {
      if (best.steps[i].ops) {
        for (let j = best.steps[i].ops.length - 1; j >= 0; j--) {
          await test(
            edit(x => {
              x.steps[i].ops.splice(j, 1);
            })
          );
        }
      }
    }
    for (let i = 0; i < elems(best).length; i++) {
      if (elems(best)[i].t === 'style') {
        const rules = elems(best)[i].c.join('').split('\n');
        for (let k = rules.length - 1; k >= 0; k--) {
          await test(
            edit(x => {
              const e = elems(x)[i],
                q = e.c.join('').split('\n');
              q.splice(k, 1);
              e.c = [q.join('\n')];
            })
          );
        }
      }
    }
    await test(
      edit(x => {
        x.page.html = {};
        x.page.htmlStyle = {};
      })
    );
    await test(
      edit(x => {
        x.dsf = 1;
        x.size = [1280, 720];
        x.xhtml = false;
      })
    );
  }
  return { c: best, m: bestM, tries };
}

// ---------------------------------------------------------------- main
let exit = 0;
for (const browserName of flag('browser', 'chromium') === 'all'
  ? ['chromium', 'firefox', 'webkit']
  : String(flag('browser', 'chromium')).split(',')) {
  const t0 = Date.now(),
    browser = await pw[browserName].launch(
      browserName === 'chromium'
        ? { args: ['--autoplay-policy=no-user-gesture-required'] }
        : {}
    );
  const todo = only
      ? String(only).split(',').map(Number)
      : Array.from({ length: cases }, (_, i) => i),
    queue = [...todo];
  const fails = [],
    errors = [],
    crashes = [],
    unstable = [],
    seen = new Map();
  let done = 0,
    runs = 0,
    els = 0,
    isolated = 0,
    timeouts = 0;
  const moved = [],
    mutateErrors = new Map();
  if (flag('dump')) {
    for (const i of todo) {
      const c = makeCase(seed, i);
      console.log(
        docHtml(c.page, c.xhtml),
        JSON.stringify(c.steps),
        c.size,
        c.dsf,
        c.isolated
      );
    }
  }
  const pool = Array.from({ length: Math.min(workers, todo.length) }, () => ({
    browser,
    pages: {}
  }));
  await Promise.all(
    pool.map(async W => {
      while (queue.length && fails.length < maxFail) {
        const idx = queue.shift(),
          c = makeCase(seed, idx);
        try {
          const r = await compare(W, c);
          done++;
          runs += r.runs;
          els += r.els;
          if (c.isolated) {
            isolated++;
          }
          if (r.timeout) {
            timeouts++;
          }
          if (r.moved) {
            moved.push([idx, r.moved]);
          }
          if (r.crash.length) {
            crashes.push([idx, r.crash[0]]);
          }
          for (const k of r.seen) {
            seen.set(k, (seen.get(k) ?? 0) + 1);
          }
          for (const e of r.mutateErrors ?? []) {
            mutateErrors.set(e, (mutateErrors.get(e) ?? 0) + 1);
          }
          if (!r.mismatches.length) {
            continue;
          }
          // a page that changes when it is measured makes even two copies of the stock build disagree; judge such pages with one page load per build
          // a finding counts only if it shows up twice, whichever build goes first, while two copies of the stock build agree both times
          const confirm = async k => {
            let hit, self;
            for (const flip of [k.flip, !k.flip]) {
              hit = (await compare(W, { ...k, flip })).mismatches[0];
              self = (await compare(W, { ...k, flip }, [A, `${A}2`]))
                .mismatches[0];
              if (!hit || self) {
                break;
              }
            }
            return { k, hit, self };
          };
          let v = await confirm(c);
          if (v.self && !c.isolated) {
            v = await confirm({ ...c, isolated: true });
          }
          if (!flag('self') && (!v.hit || v.self)) {
            unstable.push({
              idx,
              m: r.mismatches[0],
              why: v.self
                ? `${A} differs from itself: ${v.self.path}`
                : v.k !== c
                  ? 'equal with one page load per build'
                  : 'did not reproduce'
            });
          } else {
            fails.push({ idx, c: v.k, m: v.hit ?? r.mismatches[0] });
          }
        } catch (e) {
          errors.push(`case ${idx}: ${e.message.split('\n')[0]}`);
        }
      }
    })
  );
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(
    `${browserName} ${browser.version()}: ${done} cases, ${runs} runs, ${els} elements, ${isolated} isolated, ${secs} s -> ${fails.length} mismatching, ${unstable.length} unstable, ${errors.length} harness errors, ${timeouts} timeouts`
  );
  for (const u of unstable) {
    console.log(
      `  unstable (not counted): case ${u.idx} ${u.m.what} ${u.m.path} ${u.m.a} vs ${u.m.b} ${u.m.extra ?? ''} | ${u.why}`
    );
  }
  if (crashes.length) {
    console.log(
      `  note: in ${crashes.length} cases both builds crash inside the same rule or helper but with different TypeError text (not counted): case ${crashes[0][0]} ${crashes[0][1].path}: ${crashes[0][1].a} | ${crashes[0][1].b}`
    );
  }
  for (const [idx, what] of moved.slice(0, 3)) {
    console.log(
      `  note: page moved by itself during a run (${moved.length} cases, step retried): case ${idx} ${what}`
    );
  }
  for (const e of errors.slice(0, 5)) {
    console.log(`  harness error: ${e}`);
  }
  const groups = Map.groupBy(fails, f => signature(f.m));
  const picked = [...groups.values()]
    .map(
      g =>
        g.sort(
          (a, b) => JSON.stringify(a.c).length - JSON.stringify(b.c).length
        )[0]
    )
    .slice(0, 4);
  await Promise.all(
    picked.map(async (f, i) => {
      f.small =
        shrinkSecs > 0
          ? await shrink(
              pool[i % pool.length] === undefined
                ? { browser, pages: {} }
                : { browser, pages: {} },
              f.c,
              f.m,
              shrinkSecs
            )
          : { c: f.c, m: f.m, tries: 0 };
    })
  );
  for (const [sig, g] of groups) {
    const f = g.find(x => x.small) ?? g[0],
      { c, m, tries } = f.small ?? f;
    console.log(
      `\nMISMATCH ${sig}\n  cases ${g.map(x => x.idx).join(', ')}  | repro: node fuzz.mjs --browser=${browserName} --seed=${seed} --only=${f.idx} ${A}=... ${B}=...`
    );
    console.log(
      `  step ${m.step} (${m.what}) at ${m.path}\n  ${A}: ${m.a}\n  ${B}: ${m.b}${m.extra ? `\n  extra: ${m.extra}` : ''}`
    );
    if (f.small) {
      const file = `/fuzz-fail-${browserName}-${seed}-${f.idx}.json`,
        out = fileURLToPath(new URL(`.${file}`, import.meta.url));
      fs.writeFileSync(out, JSON.stringify(c));
      console.log(
        `  shrunk in ${tries} tries (${c.isolated ? 'isolated, ' : ''}${c.size.join('x')} @${c.dsf}${c.rule ? `, only rule ${c.rule}` : ''}${c.xhtml ? ', xhtml' : ''}): ${docHtml(c.page, c.xhtml).slice(0, 1800)}\n  steps: ${JSON.stringify(c.steps).slice(0, 900)}\n  saved ${out}`
      );
    }
  }
  if (flag('coverage')) {
    const rules = new Set(
      [...seen.keys()]
        .filter(k => !k.startsWith('msg'))
        .map(k => k.split(' ')[1])
    );
    console.log(`\nrules reached: ${rules.size}`);
    for (const t of ['violations', 'incomplete', 'passes']) {
      console.log(
        `${t} never seen: ${[...rules].filter(x => !seen.has(`${t} ${x}`)).join(' ')}`
      );
    }
    console.log(
      [...seen]
        .filter(([k]) => k.startsWith('msg'))
        .map(([k, n]) => `${k.slice(4)}=${n}`)
        .sort()
        .join('\n')
    );
    console.log('mutation errors', [...mutateErrors].slice(0, 20));
  }
  if (fails.length) {
    exit = 1;
  } else if (errors.length > done * 0.02) {
    exit = Math.max(exit, 2);
  }
  await browser.close();
}
server.close();
process.exit(exit);
