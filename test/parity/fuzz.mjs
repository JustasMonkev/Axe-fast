/* eslint-disable */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import * as pw from 'playwright-core';

const args = process.argv.slice(2);
const flag = (name, fallback) =>
  args.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const seed = Number(flag('seed', 1));
const workers = Number(flag('workers', 2));
const todo =
  flag('only')?.split(',').map(Number) ??
  Array.from({ length: Number(flag('cases', 300)) }, (_, i) => i);
const named = args.filter(a => !a.startsWith('--'));
if (named.length !== 0 && named.length !== 2) {
  console.error('need exactly two builds: stock=a.js mine=b.js');
  process.exit(2);
}
const builds = named.length
  ? named.map(a => a.split('='))
  : [
      [
        'axe-core',
        createRequire(import.meta.url).resolve('axe-core/axe.min.js')
      ],
      ['fast-axe-core', new URL('../../axe.min.js', import.meta.url)]
    ];
const [A, B] = builds.map(([name]) => name);

function rng(s) {
  let a = s;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 5; i++) {
    next();
  }
  const chance = p => next() < p;
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = x => x[Math.floor(next() * x.length)];
  const some = (x, n) => times(n, () => pick(x));
  const num = (lo, hi) => {
    const v = lo + next() * (hi - lo);
    return chance(0.6) ? Math.round(v) : Number(v.toFixed(int(1, 3)));
  };
  return { chance, int, pick, some, num };
}
const w = s => s.split(' ');
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const PX =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const IDS = w('i0 i1 i2 i3 i4 i5 i6 i7 i8 i9 i10 i11 1 a.b x:y é main 9-z');
const CLASSES = w(
  'c0 c1 c2 c3 c4 c5 c6 c7 row btn w-1/2 md:flex 2x é [x] -- 👍 active'
);
const ROLES = w(
  'alert alertdialog application article banner blockquote button caption cell checkbox code columnheader combobox comment complementary contentinfo definition deletion dialog directory document emphasis feed figure form generic grid gridcell group heading image img insertion link list listbox listitem log main mark marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option paragraph presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status strong subscript suggestion superscript switch tab table tablist tabpanel term text textbox time timer toolbar tooltip tree treegrid treeitem doc-abstract doc-biblioentry doc-backlink doc-noteref doc-cover graphics-document graphics-symbol graphics-object widget landmark bogus'
);
const NAMED = w(
  'link button menuitem dialog alertdialog combobox listbox searchbox slider spinbutton textbox meter progressbar checkbox radio switch option tab tooltip treeitem img image heading menuitemcheckbox menuitemradio graphics-document graphics-symbol'
);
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
  const { chance, pick, int, num, some } = rng(
    (Math.imul(seed, 0x9e3779b1) ^ Math.imul(idx + 1, 0x85ebca6b)) >>> 0
  );
  const word = words => pick(w(words));
  const valueOf = v =>
    typeof v === 'function' ? v() : Array.isArray(v) ? pick(v) : v;
  const present = o =>
    Object.fromEntries(Object.entries(o).filter(([, v]) => v !== false));
  const el = (t, a = {}, c = [], s = {}) => ({
    t,
    a: present(a),
    s: present(s),
    c: c.flat(9).filter(x => x !== false)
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
        word(
          'red white black gray silver navy yellow transparent rebeccapurple tomato WHITE CanvasText Canvas LinkText GrayText currentcolor lime'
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
        `color(${word('srgb display-p3 srgb-linear a98-rgb prophoto-rgb rec2020 xyz xyz-d50')} ${num(-0.1, 1.1)} ${num(0, 1)} ${none(num(0, 1))}${chance(0.3) ? ` / ${alpha()}` : ''})`,
      () =>
        d > 1
          ? 'red'
          : `color-mix(in ${word('srgb oklab oklch hsl lab')}, ${color(d + 1)} ${num(0, 100)}%, ${color(d + 1)})`,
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
      ['color', color],
      ['background-color', color],
      ['background', color],
      ['background', color],
      [
        'opacity',
        () => pick(['0', '1', '.5', '0.9', '.99', String(num(0, 1))])
      ],
      ['mix-blend-mode', BLEND],
      [
        'text-shadow',
        () =>
          pick([
            shadow,
            () => `${shadow()}, ${shadow()}`,
            () => outline(color()),
            () => outline(pick(['black', 'white', '#777']))
          ])()
      ],
      ['background-image', gradient],
      [
        'background',
        () =>
          `${gradient()} no-repeat 0 0 / ${pick(['1px 1px', '100%', '50% 2px'])}`
      ],
      ['background-image', () => `url(${PX})`],
      ['background-clip', 'text'],
      ['-webkit-text-stroke', () => `${num(0, 3)}px ${color()}`],
      ['-webkit-text-fill-color', color],
      ['isolation', 'isolate'],
      ['filter', ['blur(1px)', 'none', 'opacity(.5)', 'invert(1)']],
      ['border', () => `${num(0, 5)}px solid ${color()}`],
      ['border-bottom', () => `1px ${pick(['solid', 'dashed'])} ${color()}`],
      ['outline', () => `2px solid ${color()}`],
      ['color-scheme', 'dark'],
      ['mask-image', gradient],
      ['backdrop-filter', 'blur(2px)']
    ],
    pos: [
      [
        'position',
        w('relative absolute fixed sticky static relative absolute')
      ],
      ['z-index', w('0 1 2 -1 10 auto 1 2 999 -5')],
      ['top', off],
      ['left', off],
      ['right', off],
      ['bottom', off],
      [
        'transform',
        [
          'none',
          'translate(10px, 5px)',
          'scale(0)',
          'scale(.5)',
          'rotate(90deg)',
          'rotate(7deg)',
          'translateX(-100%)',
          'translateZ(0)',
          'matrix(1,0,0,1,0.5,0.5)'
        ]
      ],
      ['translate', '3.3px 2px'],
      ['scale', '1.1'],
      ['will-change', ['transform', 'opacity', 'top']],
      ['float', ['left', 'right', 'none']],
      ['clear', 'both'],
      ['perspective', '100px'],
      ['contain', ['paint', 'layout', 'size', 'strict']],
      ['container-type', 'inline-size'],
      [
        'margin',
        () =>
          pick([
            `${num(-20, 20)}px`,
            `${num(0, 10)}px ${num(-10, 10)}px`,
            'auto'
          ])
      ],
      ['zoom', ['1.5', '0.8', '2', '1']],
      ['order', '-1']
    ],
    box: [
      [
        'display',
        w(
          'block inline inline-block flex inline-flex grid contents none table table-cell list-item flow-root inline-grid ruby table-row block'
        )
      ],
      ['width', len],
      ['height', len],
      ['min-height', len],
      ['max-width', len],
      ['padding', () => `${num(0, 20)}px`],
      ['overflow', w('hidden scroll auto visible clip hidden auto scroll')],
      ['overflow-x', w('hidden scroll auto clip')],
      ['overflow-y', w('hidden scroll auto visible')],
      ['box-sizing', 'border-box'],
      ['columns', '2'],
      ['resize', 'both'],
      ['gap', () => `${num(0, 8)}px`],
      ['border-radius', '50%'],
      ['aspect-ratio', '1'],
      ['scroll-snap-type', 'x mandatory'],
      ['height', () => `${num(5, 30)}px`],
      ['width', () => `${num(5, 40)}px`]
    ],
    text: [
      [
        'font-size',
        () =>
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
      ['font-weight', w('bold 400 700 699 900 100 bolder')],
      ['font-style', 'italic'],
      [
        'font-family',
        [
          'monospace',
          'serif',
          'Arial',
          'cursive',
          '"Material Icons", sans-serif'
        ]
      ],
      [
        'line-height',
        ['0', '1', '1.5', '20px', '1.5em !important', '1.1 !important']
      ],
      [
        'letter-spacing',
        [
          '0.12em',
          '0.1em !important',
          '0.13em !important',
          '-2px',
          'inherit !important'
        ]
      ],
      ['word-spacing', ['0.16em !important', '0.1em !important', '3px']],
      ['text-indent', ['-9999px', '-999em', '10px']],
      ['text-align', ['right', 'center', 'justify']],
      ['text-decoration', ['none', 'underline', 'line-through red', 'none']],
      ['white-space', ['nowrap', 'pre', 'pre-wrap']],
      ['text-overflow', 'ellipsis'],
      ['writing-mode', ['vertical-rl', 'sideways-lr']],
      ['direction', 'rtl'],
      ['text-transform', ['uppercase', 'capitalize']],
      ['font-variant', 'small-caps'],
      ['vertical-align', ['super', 'middle', '-5px']],
      ['-webkit-text-security', 'disc'],
      ['line-clamp', '1']
    ],
    vis: [
      ['visibility', w('hidden visible collapse visible hidden')],
      ['display', 'none'],
      ['content-visibility', w('hidden auto visible hidden')],
      [
        'clip',
        [
          'rect(0,0,0,0)',
          'rect(1px,1px,1px,1px)',
          'rect(0px, 20px, 20px, 0px)',
          'auto'
        ]
      ],
      [
        'clip-path',
        [
          'inset(50%)',
          'inset(100%)',
          'circle(0)',
          'none',
          'inset(0)',
          'polygon(0 0, 0 0, 0 0)',
          'inset(49%)'
        ]
      ],
      ['opacity', '0'],
      ['pointer-events', 'none'],
      ['height', '0'],
      ['width', '1px'],
      ['interactivity', 'inert'],
      ['user-select', 'none']
    ]
  };
  const style = (
    n,
    groups = ['paint', 'paint', 'pos', 'box', 'text', 'text', 'vis']
  ) => {
    const s = {};
    for (let i = 0; i < n; i++) {
      const [k, v] = pick(STYLE[pick(groups)]);
      s[k] = valueOf(v);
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
  const ARIA_TYPES = {
    id: () => pick([pick(IDS), '', 'missing']),
    ids,
    bool: ['true', 'true', 'false', '', 'x'],
    int: ['1', '2', '5', '-1', '0', 'x', '', '2.5', '100'],
    text
  };
  const ariaVal = k => valueOf(ARIA_TYPES[ARIA[k]] ?? ARIA[k]);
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
    [':bind', 'foo'],
    ['@click', 'go("x")'],
    ['v-on:click.prevent', 'x'],
    ['xml:lang', w('en fr xx')],
    ['xmlns:foo', 'bar'],
    ['data-long', () => '<p class="q">\n'.repeat(int(1, 12))],
    ['contenteditable', ['', 'true', 'false']],
    ['draggable', 'true'],
    ['itemprop', 'name'],
    ['onclick', 'return 1'],
    ['align', 'center'],
    ['bgcolor', ['red', '#eee']],
    ['nonce', 'abc'],
    ['is', 'x-y'],
    ['slot', ['s1', 's2', 'zz']],
    ['autofocus', ''],
    ['popover', ''],
    ['role', ''],
    ['id', ''],
    ['class', ' ']
  ];
  function decorate(n, k = 1) {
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
      const [q, v] = pick(ODD);
      a[q] ??= valueOf(v);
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
            chance(0.1) && { href: href() },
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
      : times(pick([1, 1, 2, 3, 5]), () => (chance(0.62) ? text() : phr(d)));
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
        type: chance(0.15) && pick(['submit', 'button', 'reset']),
        disabled: chance(0.08) && '',
        popovertarget: chance(0.08) && pick(IDS)
      },
      chance(0.15) ? [] : inline(d + 1)
    );
  const img = () =>
    el('img', {
      src: pick([PX, PX, '', PX + '#camera.jpeg']),
      alt:
        chance(0.75) &&
        pick(['', ' ', text(), text(), 'image of x', 'photo', 'camera.jpeg']),
      usemap: chance(0.1) && '#m',
      ismap: chance(0.06) && '',
      ...(chance(0.5) && {
        width: String(int(0, 60)),
        height: String(int(0, 40))
      })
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
      type: chance(0.85) && pick(TYPES),
      value: chance(0.3) && pick([text(), '5', '']),
      placeholder: chance(0.18) && text(),
      autocomplete: chance(0.18) && pick(AUTO),
      alt: chance(0.15) && text(),
      disabled: chance(0.08) && '',
      checked: chance(0.08) && '',
      readonly: chance(0.05) && '',
      required: chance(0.05) && '',
      name: chance(0.25) && pick(['n1', 'n2', 'r']),
      list: chance(0.04) && pick(IDS),
      id: chance(0.4) && pick(IDS)
    });
  const svg = (d = 2) =>
    el(
      'svg',
      {
        width: String(int(5, 80)),
        height: String(int(5, 60)),
        role:
          chance(0.35) && pick(['img', 'image', 'graphics-document', 'none']),
        focusable: chance(0.15) && 'false'
      },
      [
        chance(0.5) && el('title', chance(0.3) && { id: pick(IDS) }, [text()]),
        chance(0.4) &&
          decorate(
            el('circle', {
              cx: '10',
              cy: '10',
              r: '8',
              fill: pick(['red', '#777']),
              role: chance(0.3) && 'graphics-symbol'
            })
          ),
        chance(0.4) && decorate(el('text', { x: '2', y: '15' }, [text()])),
        chance(0.25) &&
          decorate(
            el('g', {}, [
              el('a', { href: href() }, [el('text', { y: '10' }, [text()])]),
              el('path', { d: 'M0 0h10v10z' })
            ])
          ),
        chance(0.25) &&
          d < 4 &&
          el('foreignObject', { width: '40', height: '20' }, [
            decorate(el('div', {}, inline(d + 1)))
          ])
      ]
    );

  const wrapHidden = kids =>
    pick([
      () =>
        el('details', chance(0.4) && { open: '' }, [
          chance(0.8) &&
            decorate(el('summary', {}, chance(0.15) ? [] : inline(2))),
          kids
        ]),
      () => el('dialog', chance(0.5) && { open: '' }, kids),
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
    const role =
      chance(0.3) &&
      pick(['table', 'grid', 'treegrid', 'none', 'presentation']);
    const cell = (i, j) => {
      const th = chance(i === 0 || j === 0 ? 0.7 : 0.1);
      return decorate(
        el(
          th ? 'th' : 'td',
          {
            ...idy(),
            colspan: chance(0.13) && pick(['2', '3', '0', '100', 'x', '-1']),
            rowspan: chance(0.13) && pick(['2', '3', '0', '70', '1.5']),
            scope:
              chance(th ? 0.3 : 0.05) &&
              pick(['row', 'col', 'rowgroup', 'colgroup', 'x', '']),
            headers: chance(0.15) && ids(),
            abbr: chance(0.05) && 'x'
          },
          chance(0.12) ? [] : d < 2 && chance(0.05) ? [table(d + 2)] : inline(3)
        ),
        0.4
      );
    };
    const trs = times(rows, i =>
      decorate(
        el(
          'tr',
          chance(0.06) && { role: pick(['row', 'none', 'presentation']) },
          times(chance(0.85) ? cols : int(0, cols + 1), j => cell(i, j))
        ),
        0.25
      )
    );
    return decorate(
      el(
        'table',
        {
          role,
          summary: chance(0.15) && pick(['same', text()]),
          border: chance(0.1) && '1',
          datatable: chance(0.05) && '0'
        },
        [
          chance(0.25) && el('caption', {}, [chance(0.5) ? 'same' : text()]),
          chance(0.15) &&
            el('colgroup', {}, [el('col', { span: '2' }), el('col')]),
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
                  multiple: chance(0.1) && '',
                  size: chance(0.2) && '3'
                },
                times(int(0, 4), () =>
                  chance(0.1)
                    ? el('optgroup', { label: text() }, [
                        el('option', {}, [text()])
                      ])
                    : el('option', chance(0.2) && { selected: '' }, [text()])
                )
              ),
            () =>
              el('textarea', chance(0.2) && { placeholder: text() }, [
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
            chance(0.8) && { for: chance(0.9) ? c.a.id : pick(IDS) },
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
      chance(0.2) && { name: text(), 'aria-label': text() },
      [
        chance(0.2) && el('legend', {}, [text()]),
        times(int(1, 5), field),
        chance(0.5) && button(),
        chance(0.1) &&
          el('datalist', { id: pick(IDS) }, [el('option', { value: 'a' })])
      ]
    );
  }
  const widget = d => {
    const role = pick(Object.keys(CHILD)),
      kid = () => {
        const cr = chance(0.85) ? CHILD[role] : pick(ROLES);
        const n = decorate(
          el(
            word('div span li a button'),
            {
              role: cr,
              ...(chance(0.3) && aria(1)),
              tabindex: NAMED.includes(cr) && chance(0.3) && '0'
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
              chance(0.5) && { role: pick(['none', 'presentation', 'group']) },
              [n]
            )
          : n;
      };
    return el(
      word('div ul span section table'),
      {
        role,
        'aria-owns': chance(0.25) && ids(),
        'aria-busy': chance(0.1) && 'true',
        'aria-label': chance(0.3) && text(),
        id: chance(0.3) && pick(IDS)
      },
      chance(0.1) ? [] : times(int(1, 5), kid)
    );
  };
  const roleOne = () => {
    const role = chance(0.5) ? pick(NAMED) : pick(ROLES);
    return decorate(
      el(
        word('div span p a button section h2 li'),
        {
          role,
          ...(chance(0.6) && aria(int(1, 3))),
          tabindex: chance(0.35) && '0'
        },
        chance(0.2) ? [] : inline(3)
      ),
      0.6
    );
  };
  const layers = () => {
    const W = int(60, 300),
      H = int(20, 90);
    return el(
      'div',
      {},
      times(int(2, 5), () =>
        decorate(
          el(word('div p span div'), {}, chance(0.65) ? inline(3) : [], {
            position: word('absolute absolute relative fixed static'),
            left: `${num(-10, W / 2)}px`,
            top: `${num(-10, H / 2)}px`,
            width: `${num(5, W)}px`,
            height: `${num(5, H)}px`,
            background: chance(0.75) && color(),
            'z-index': chance(0.45) && word('0 1 2 -1 5'),
            opacity: chance(0.25) && String(num(0, 1)),
            'mix-blend-mode': chance(0.18) && pick(BLEND),
            color: chance(0.7) && color()
          }),
          0.4
        )
      ),
      {
        position: 'relative',
        width: `${W}px`,
        height: `${H}px`,
        background: chance(0.5) && color()
      }
    );
  };
  const contrast = () =>
    el(
      word('p div span'),
      {},
      [
        text(),
        decorate(
          el('span', {}, [some(WORDS, 3).join(' ')], {
            color: color(),
            'text-shadow': chance(0.3) && pick([shadow(), outline(color())])
          }),
          0.3
        ),
        chance(0.5) &&
          el('a', { href: href() }, [some(WORDS, 2).join(' ')], {
            color: color(),
            'text-decoration': chance(0.7) && 'none'
          }),
        ` ${some(WORDS, 6).join(' ')}`
      ],
      {
        color: color(),
        background: chance(0.8) && color(),
        'font-size': chance(0.3) && pick(['18pt', '14pt', '24px', '10px'])
      }
    );
  const targets = () =>
    el(
      pick(['div', 'nav', 'p', 'ul']),
      {},
      times(int(2, pick([5, 12])), () => {
        const n = decorate(chance(0.5) ? button() : link(), 0.4);
        Object.assign(n.s, {
          display: word('inline-block inline block inline-block'),
          ...(chance(0.7) && {
            width: `${num(8, 40)}px`,
            height: `${num(8, 40)}px`
          }),
          ...(chance(0.4) && { margin: `${num(-12, 12)}px` }),
          ...(chance(0.15) && { position: 'absolute' })
        });
        return n;
      }),
      chance(0.3) && { 'font-size': '10px', 'line-height': '1' }
    );
  const list = () =>
    pick([
      () =>
        el(
          pick(['ul', 'ol', 'menu']),
          chance(0.1) && { role: pick(['list', 'none', 'tablist']) },
          times(int(0, 5), () =>
            chance(0.9)
              ? decorate(
                  el(
                    'li',
                    chance(0.1) && {
                      role: pick(['none', 'listitem', 'tab', 'menuitem'])
                    },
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
          times(int(0, 6), () =>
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
        tabindex: chance(0.3) && pick(['0', '-1']),
        role: chance(0.15) && pick(['combobox', 'listbox', 'region', 'log'])
      },
      times(int(2, 5), () => block(d + 1)),
      {
        overflow: word('auto scroll hidden auto'),
        height: `${num(20, 90)}px`,
        ...(chance(0.4) && {
          width: `${num(50, 200)}px`,
          'white-space': 'nowrap'
        }),
        position: chance(0.3) && 'relative'
      }
    );
  const media = () =>
    pick([
      () =>
        el(
          'audio',
          {
            autoplay: chance(0.5) && '',
            controls: chance(0.5) && '',
            muted: chance(0.2) && '',
            loop: chance(0.2) && '',
            src: '/beep.wav'
          },
          [chance(0.3) && el('track', { kind: 'captions', src: '/x.vtt' })]
        ),
      () =>
        el('video', { controls: '', width: '50', height: '30' }, [
          chance(0.5) && el('track', { kind: pick(['captions', 'subtitles']) })
        ]),
      () =>
        el(
          'object',
          {
            data: pick([PX, '/missing']),
            title: chance(0.3) && text()
          },
          [chance(0.5) && text()]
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
            alt: chance(0.6) && text()
          }),
          el('area', {
            shape: 'default',
            href: chance(0.5) && href()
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
          title: chance(0.5) && text()
        })
    ])();
  const CLOB = w(
    'attributes nodeName children id className style getAttribute hasAttribute querySelector shadowRoot ownerDocument tagName childNodes firstChild textContent nodeType getBoundingClientRect localName matches hidden'
  );
  const clobber = () =>
    el(
      'form',
      {
        class: chance(0.5) && 'c1',
        role: chance(0.3) && 'search'
      },
      [
        some(CLOB, int(1, 3)).map(n =>
          el(pick(['input', 'input', 'button', 'select']), {
            [pick(['name', 'name', 'id'])]: n,
            'aria-label': chance(0.4) && 'x'
          })
        ),
        contrast()
      ]
    );
  const repeat = () => {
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
      times(n, () => {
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
    const n = el(word('div section x-card my-el span article h2 nav p'), {}, [
      times(int(0, 3), () => {
        const k = block(d + 2);
        const e = [k].flat()[0];
        if (typeof e === 'object' && chance(0.5)) {
          e.a.slot = pick(['s1', 's2']);
        }
        return k;
      }),
      chance(0.4) && text()
    ]);
    n.sh = [
      chance(0.4) &&
        el('style', {}, [
          css(
            int(1, 3),
            chance(0.4)
              ? [':host', '::slotted(*)', '.c1', '*']
              : ['.c1', 'span', 'p']
          )
        ]),
      times(int(1, 3), () =>
        chance(0.45)
          ? decorate(
              el(
                'slot',
                chance(0.5) && { name: pick(['s1', 's2']) },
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
  const frame = () => {
    const n = el('iframe', {
      title: chance(0.7) && pick([text(), 'same frame', 'same frame']),
      tabindex: chance(0.15) && '-1',
      role: chance(0.05) && pick(['none', 'presentation']),
      sandbox: chance(0.08) && '',
      width: String(int(0, 400)),
      height: String(pick([0, 1, int(40, 200)])),
      id: chance(0.3) && pick(IDS)
    });
    n.fr = document(true);
    return decorate(n, 0.3);
  };
  const custom = () =>
    decorate(
      el(
        pick(['x-card', 'my-el', 'foo-bar.baz', 'unknown', 'font-face']),
        {},
        inline(2)
      )
    );
  const special = () =>
    pick([
      () =>
        el('audio', {
          autoplay: '',
          src: '/beep.wav',
          loop: chance(0.4) && '',
          controls: chance(0.3) && ''
        }),
      () => {
        const t = some(WORDS, 2).join(' ');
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
        times(2, () =>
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
          checked: chance(0.5) && ''
        }),
      () => {
        const i = pick(IDS);
        return [
          el(pick(['input', 'div']), {
            role: pick(['textbox', 'combobox', 'button']),
            'aria-label': 'x',
            'aria-invalid': pick(['true', 'false']),
            'aria-errormessage': pick([i, `${i} missing`, 'missing']),
            'aria-describedby': chance(0.3) && i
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
        const t = some(WORDS, 2).join(' ');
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
            tabindex: chance(0.5) && '0',
            ...(chance(0.6) && {
              [pick(['aria-label', 'aria-live', 'aria-describedby'])]: 'polite'
            }),
            alt: chance(0.4) && ''
          },
          []
        ),
      () =>
        el(
          'a',
          { href: '/big' },
          [text()].concat(
            times(pick([3, 12, 45]), () =>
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
              background: chance(0.6) && color()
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
          'aria-label': chance(0.5) && 'y',
          'aria-brailleroledescription': 'z',
          'aria-roledescription': chance(0.5) && pick(['', 'q']),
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
          ...times(4, i =>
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
          times(pick([30, 60]), i =>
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
              return frame();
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
          : times(pick([1, 1, 2, 3, 4]), () =>
              chance(0.45) ? block(d + 1) : inline(d)
            )
      )
    );
  };
  const hidden = d =>
    wrapHidden([
      times(int(1, 3), () => block(d + 1)),
      chance(0.5) && decorate(button())
    ]);
  const landmark = d =>
    decorate(
      el(
        word('header footer main nav aside section form div search'),
        {
          role:
            chance(0.4) &&
            word(
              'banner contentinfo main navigation complementary region search form'
            ),
          'aria-label': chance(0.3) && pick(['same', text()])
        },
        times(int(1, 3), () => block(d + 1))
      ),
      0.4
    );
  const heads = () =>
    times(int(1, 4), () =>
      decorate(
        chance(0.85)
          ? el(`h${int(1, 6)}`, {}, chance(0.1) ? [] : inline(3))
          : el(
              pick(['div', 'p']),
              chance(0.6) && {
                role: 'heading',
                ...(chance(0.6) && { 'aria-level': ariaVal('aria-level') })
              },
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
    return times(n, () => {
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
    });
  }
  function document(framed = false) {
    const blocks = times(framed ? int(1, 4) : pick([3, 5, 8, 12, 16]), () =>
      block(framed ? 2 : 0)
    );
    const content = chance(0.4)
      ? [
          chance(0.6) &&
            el('a', { href: pick(['#main', '#i1', '#nope']) }, [
              'Skip to main content'
            ]),
          el('header', {}, blocks.slice(0, 1)),
          el('main', { id: 'main' }, blocks.slice(1)),
          chance(0.5) && el('footer', {}, [text()])
        ]
      : blocks;
    const doctype = chance(0.9);
    const attributes = {
      lang: chance(0.8) && pick(['en', 'en', 'en', 'fr', 'xx', '', 'en-US']),
      'xml:lang': chance(0.06) && pick(['en', 'fr'])
    };
    const styles = chance(0.12) && style(int(1, 2), ['paint', 'box']);
    const head = [
      chance(0.85) && el('title', {}, [text()]),
      chance(0.35) &&
        el('meta', {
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
        }),
      chance(0.05) &&
        el('meta', {
          'http-equiv': 'refresh',
          content: pick(['7200', '80000; url=/x', '99999'])
        }),
      chance(0.75) && el('style', {}, css(int(1, 5))),
      chance(0.1) && el('link', { rel: 'stylesheet', href: '/ext.css' })
    ];
    const body = decorate(
      el(
        'body',
        { 'aria-hidden': chance(0.03) && 'true' },
        content,
        chance(0.3) && style(2, ['paint', 'box', 'pos'])
      ),
      0.25
    );
    const root = el('html', attributes, [el('head', {}, head), body], styles);
    return { doctype, root };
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
      () => ({ op: 'css', v: css(1)[0] }),
      () => ({ op: 'css', v: css(1, ['.c1', '*', 'p', 'body'])[0] }),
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
  const ops = n => times(n, op);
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
      ...(chance(0.3) && {
        reporter: pick(['v2', 'no-passes', 'raw', 'rawEnv', 'na'])
      }),
      ...(chance(0.2) && {
        resultTypes: pick([
          ['violations'],
          ['incomplete', 'violations'],
          ['passes'],
          ['inapplicable']
        ])
      }),
      ...(chance(0.3) && { xpath: true }),
      ...(chance(0.3) && { ancestry: true }),
      ...(chance(0.1) && { selectors: false }),
      ...(chance(0.1) && { elementRef: true }),
      ...(chance(0.1) && { iframes: false }),
      ...(chance(0.1) && { absolutePaths: true }),
      ...(chance(0.05) && { preload: false }),
      ...(chance(0.05) && { performanceTimer: false })
    }
  });
  const full = () => ({
    kind: 'run',
    full: true,
    opt: { ...(chance(0.6) && { xpath: true, ancestry: true }) }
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
      nodes: times(4, () =>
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
  html: 'http://www.w3.org/1999/xhtml',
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
  let kids = html(n.c, x);
  if (n.t === 'head' && !x) {
    kids = `<meta charset="utf-8">${kids}`;
  } else if (n.t === 'style' || n.t === 'script') {
    const code = n.c.join('\n');
    kids = x ? esc(code, x) : code.replaceAll('</', '');
  }
  const sh =
    n.sh && !x
      ? `<template shadowrootmode="${n.shm ?? 'open'}">${html(n.sh)}</template>`
      : '';
  return `<${n.t}${at}>${sh}${kids}</${n.t}>`;
}
const docHtml = (p, x = false) =>
  `${p.doctype ? '<!DOCTYPE html>' : ''}${html(p.root, x)}`;

if (args.includes('--dump')) {
  for (const { page, xhtml, steps, size, dsf, isolated } of todo.map(i =>
    makeCase(seed, i)
  )) {
    console.log(
      docHtml(page, xhtml),
      JSON.stringify(steps),
      size,
      dsf,
      isolated
    );
  }
  process.exit();
}

async function harness({ origin, builds, steps, flip, rule, fixedSort }) {
  const getter = (type, name) =>
    Object.getOwnPropertyDescriptor(type.prototype, name).get;
  const shadowOf = getter(Element, 'shadowRoot');
  const windowOf = getter(HTMLIFrameElement, 'contentWindow');
  const childrenOf = getter(Node, 'childNodes');
  const parentOf = getter(Node, 'parentNode');
  const nextOf = getter(Element, 'nextElementSibling');
  const { getAttribute, getBoundingClientRect, getClientRects } =
    Element.prototype;
  const isFrame = e =>
    Object.prototype.toString.call(e) === '[object HTMLIFrameElement]';
  const frameDocument = e => {
    try {
      return windowOf.call(e).document;
    } catch {
      return null;
    }
  };
  const textsOf = e => [...childrenOf.call(e)].filter(n => n.nodeType === 3);
  function deep(node, frames = true, found = []) {
    for (const e of childrenOf.call(node)) {
      if ('tagName' in e) {
        found.push(e);
        for (const inner of [
          shadowOf.call(e),
          frames && isFrame(e) && frameDocument(e),
          e
        ]) {
          if (inner) {
            deep(inner, frames, found);
          }
        }
      }
    }
    return found;
  }
  const windows = () => [
    window,
    ...deep(document)
      .filter(e => isFrame(e) && frameDocument(e)?.documentElement)
      .map(e => windowOf.call(e))
  ];
  const sleep = ms => new Promise(done => setTimeout(done, ms));

  async function install(win, name) {
    const listeners = [];
    win.addEventListener = (type, ...rest) => {
      if (type === 'message') {
        listeners.push([type, ...rest]);
      }
    };
    const script = win.document.createElementNS(
      'http://www.w3.org/1999/xhtml',
      'script'
    );
    script.src = `${origin}/${name}`;
    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = () => reject(new Error('build did not load'));
      win.document.documentElement.append(script);
    });
    script.remove();
    delete win.addEventListener;
    win.axe.configure({ allowedOrigins: ['<unsafe_all_origins>'] });
    return { axe: win.axe, listeners };
  }
  async function activate(active) {
    for (const win of windows()) {
      win.fuzzBuilds ??= {};
      for (const name of builds) {
        const build = (win.fuzzBuilds[name] ??= await install(win, name));
        for (const listener of build.listeners) {
          win.removeEventListener(...listener);
        }
      }
      const { axe, listeners } = win.fuzzBuilds[active];
      for (const listener of listeners) {
        win.addEventListener(...listener);
      }
      win.axe = axe;
    }
    return window.axe;
  }

  const isLoading = e =>
    isFrame(e)
      ? frameDocument(e) &&
        (frameDocument(e).readyState !== 'complete' ||
          (getAttribute.call(e, 'srcdoc') !== null &&
            frameDocument(e).URL !== 'about:srcdoc'))
      : e.localName === 'img'
        ? e.complete === false
        : e.localName === 'audio' &&
          getAttribute.call(e, 'src') &&
          e.readyState === 0 &&
          !e.error;
  const layout = () =>
    [
      ...windows().map(win => [
        win.scrollX,
        win.scrollY,
        win.document.activeElement?.localName
      ]),
      ...deep(document).map(e => {
        const rects = [
          getBoundingClientRect.call(e),
          ...getClientRects.call(e),
          ...textsOf(e).flatMap(text => {
            const range = text.ownerDocument.createRange();
            range.selectNodeContents(text);
            return [...range.getClientRects()];
          })
        ].map(({ x, y, width, height }) => [x, y, width, height]);
        return [e.localName, e.scrollTop, e.scrollWidth, e.scrollHeight, rects];
      })
    ].join('\n');
  async function settle() {
    for (let i = 0; i < 300 && deep(document).some(isLoading); i++) {
      await sleep(5);
    }
    await new Promise(done => requestAnimationFrame(() => setTimeout(done)));
    layout();
    layout();
  }

  function mutate({ op, i, j, k, v, x, y }) {
    const all = deep(document).filter(
      e => !/^(html|head|body|link)$/i.test(e.tagName) && parentOf.call(e)
    );
    const nth = (list, n = i) => list[n % list.length];
    const e = nth(all);
    const markup = v?.replace?.(/<iframe.*?<\/iframe>/gs, '');
    const set = (target, key, value) =>
      key.startsWith('s:')
        ? target.style.setProperty(key.slice(2), ...value.split(' !'))
        : Element.prototype.setAttribute.call(target, key, value);
    const edits = {
      css() {
        const style = document.createElement('style');
        style.append(v);
        document.documentElement.append(style);
      },
      scrollTo: () => window.scrollTo(0, y),
      title: () => (document.title = v),
      attr: () => set(e, k, v),
      style: () => set(e, `s:${k}`, v),
      unattr() {
        const names = Element.prototype.getAttributeNames.call(e);
        Element.prototype.removeAttribute.call(
          e,
          nth(
            names.filter(n => !/^(src|srcdoc|sandbox|data|autoplay)$/.test(n)),
            j
          )
        );
      },
      big() {
        const size = new Map(all.map(n => [n, deep(n, false).length]));
        const large = all
          .filter(n => size.get(n) > 2)
          .sort((a, b) => size.get(b) - size.get(a));
        set(nth(large.slice(0, 25)), k, v);
      },
      text() {
        const parents = all.filter(n => !/^(style|script)$/i.test(n.localName));
        nth(parents.flatMap(textsOf)).data = v;
      },
      scroll() {
        nth(
          all.filter(n => n.scrollHeight > n.clientHeight + 5 && n.clientHeight)
        ).scrollTo(x, y);
      },
      prop() {
        nth(all.filter(n => k in n))[k] = v;
      },
      modal() {
        const dialog = nth(all.filter(n => n.localName === 'dialog'));
        if (dialog.open) {
          dialog.close();
        } else {
          dialog.showModal();
        }
      },
      popover: () =>
        nth(
          all.filter(n => getAttribute.call(n, 'popover') !== null)
        ).togglePopover(),
      focus: () => e.focus({ preventScroll: true }),
      shadow() {
        const hosts = all.filter(
          n =>
            /^(div|span|section|p|article|x-card)$/.test(n.localName) &&
            !shadowOf.call(n)
        );
        nth(hosts).attachShadow({ mode: 'open' }).innerHTML =
          `<slot></slot>${markup}`;
      },
      remove: () => parentOf.call(e).removeChild(e),
      swap: () => parentOf.call(e).insertBefore(nextOf.call(e), e),
      clone: () =>
        parentOf
          .call(e)
          .replaceChild(Node.prototype.cloneNode.call(e, true), e),
      move: () => Element.prototype.prepend.call(nth(all, j), e),
      insert: () =>
        Element.prototype.insertAdjacentHTML.call(e, 'beforebegin', markup)
    };
    edits[op]();
  }

  function pack(value, elements, parents = []) {
    let v = value?.actualNode ?? value;
    if (typeof v === 'function') {
      return { $: 'function' };
    }
    if (typeof v === 'number' || v === undefined) {
      return Number.isFinite(v) && !Object.is(v, -0)
        ? v
        : { $: Object.is(v, -0) ? '-0' : String(v) };
    }
    if (!v || typeof v !== 'object') {
      return v;
    }
    if ('nodeName' in v && 'nodeType' in v) {
      const isText = v.nodeType === 3;
      const place = elements.indexOf(isText ? v.parentNode : v);
      return { $: `<${v.nodeName}> ${place}${isText ? ` ${v.data}` : ''}` };
    }
    if (parents.includes(v)) {
      return { $: `parent ${parents.indexOf(v)}` };
    }
    if (parents.length > 40) {
      return { $: 'too deep' };
    }
    const path = [...parents, v];
    if (typeof v.toJSON === 'function') {
      v = v.toJSON();
    }
    if (v[Symbol.iterator]) {
      const list = Array.isArray(v) ? v : [...v];
      return Array.from(list, (x, i) =>
        i in list ? pack(x, elements, path) : { $: 'hole' }
      );
    }
    return Object.fromEntries(
      Object.entries(v)
        .filter(([k]) => !/^(_.*|stack|timestamp|testEngine)$/.test(k))
        .map(([k, x]) => [k, pack(x, elements, path)])
    );
  }

  const snapshot = () =>
    [
      ...windows().map(win => win.document.documentElement.outerHTML),
      ...deep(document).map(e => shadowOf.call(e)?.innerHTML)
    ].join('\n');

  function runOptions(axe, { opt, full, runOnly }) {
    const all = axe.getRules().map(({ ruleId }) => ruleId);
    if (full) {
      return rule
        ? { ...opt, runOnly: [rule] }
        : {
            ...opt,
            rules: Object.fromEntries(all.map(id => [id, { enabled: true }]))
          };
    }
    if (runOnly?.type === 'rulePick') {
      const { n, k } = runOnly;
      const values = Array.from(
        { length: n },
        (_, i) => all[(k + i * 37) % all.length]
      );
      return { ...opt, runOnly: { type: 'rule', values } };
    }
    return runOnly ? { ...opt, runOnly } : { ...opt };
  }
  function runContext(axe, ctx) {
    if (!ctx) {
      return document;
    }
    if (ctx.kind === 'raw') {
      return ctx.v;
    }
    const byNode = ctx.kind === 'nodes';
    const own = byNode
      ? deep(document, false).filter(e => document.contains(e))
      : [...document.querySelectorAll('body *')];
    const pick = i => {
      const e = own[i % own.length];
      return byNode ? e : [axe.utils.getSelector(e)].flat();
    };
    if (!byNode) {
      axe.setup();
    }
    const context = {
      ...(ctx.inc && { include: ctx.inc.map(pick) }),
      ...(ctx.exc && { exclude: ctx.exc.map(pick) })
    };
    if (!byNode) {
      axe.teardown();
    }
    return context;
  }

  const attempt = f => {
    try {
      return f();
    } catch (e) {
      return { threw: e instanceof TypeError ? 'TypeError' : e.message };
    }
  };
  function commons(axe, { salt }) {
    let state = salt;
    const next = n => {
      state = (Math.imul(state, 1103515245) + 12345) >>> 0;
      return (state >>> 8) % n;
    };
    const pick = list => list[next(list.length)];
    axe.setup(document);
    try {
      const { aria, color, dom, forms, table, text } = axe.commons;
      const { getNodeFromTree, DqElement, ...utils } = axe.utils;
      const { getSelector, getAncestry, getXpath, getScroll } = utils;
      const selectors = { getSelector, getAncestry, getXpath, getScroll };
      const helpers = [aria, color, dom, forms, table, text, selectors]
        .flatMap(group => Object.entries(group))
        .filter(
          ([name, helper]) =>
            typeof helper === 'function' && name !== 'labelText'
        );
      const own = deep(document, false);
      const calls = Array.from({ length: 400 }, () => {
        const e = pick(own);
        const [name, helper] = pick(helpers);
        const second =
          name === 'findNearbyElms'
            ? [next(20)]
            : pick([
                [],
                [],
                [],
                [true],
                [10],
                ['href'],
                ['aria-labelledby'],
                ['div, section'],
                [{ noImplicit: true }],
                [{ dpub: true, fallback: true }],
                [{ minRatio: 0.1, maxRatio: 0.5 }],
                [parentOf.call(e)]
              ]);
        return {
          id: `${name}(${e.localName}, ${second})`,
          v: attempt(() => helper(next(2) ? e : getNodeFromTree(e), ...second))
        };
      });
      const styles = own.slice(0, 200).map(e => getComputedStyle(e));
      const values = new Set(
        styles.flatMap(style => [
          style.color,
          style.backgroundColor,
          ...(style.textShadow.match(/(rgb|color|ok|la|lc)[^)]*\)/g) ?? [])
        ])
      );
      const colors = [...values].map(value => ({
        id: `Color ${value}`,
        v: attempt(() => {
          const parsed = new color.Color();
          parsed.parseString(value);
          return [
            parsed,
            parsed.toHexString(),
            parsed.getRelativeLuminance(),
            color.incompleteData.get('colorParse')
          ];
        })
      }));
      return [...calls, ...colors];
    } finally {
      axe.teardown();
    }
  }

  function virtual(axe, { nodes }) {
    const serial = (node, parent = null) => {
      const vNode = new axe.SerialVirtualNode(node);
      vNode.parent = parent;
      vNode.children = (node.children ?? []).map(n => serial(n, vNode));
      return vNode;
    };
    return nodes.flatMap(node =>
      axe.getRules().map(({ ruleId }) => ({
        id: ruleId,
        v: attempt(() => axe.runVirtualRule(ruleId, serial(node)))
      }))
    );
  }

  const kinds = {
    run: (axe, step) =>
      axe.run(runContext(axe, step.ctx), runOptions(axe, step)),
    commons,
    virtual
  };
  const runs = [];
  let tries = 0;
  await settle();
  for (let i = 0; i < steps.length; i++) {
    const { kind, ops } = steps[i];
    if (kind === 'mutate') {
      ops.forEach(op => attempt(() => mutate(op)));
      await settle();
      continue;
    }
    const before = layout();
    const results = {};
    flip = !flip;
    for (const name of flip ? builds.toReversed() : builds) {
      const axe = await activate(name);
      const html = snapshot();
      const result = {};
      try {
        result.ok = await kinds[kind](axe, steps[i]);
      } catch (e) {
        result.error = e.message.split('\n')[0];
      }
      result.leftTree = axe._tree;
      result.running = axe._running;
      result.changedPage = snapshot() !== html && snapshot();
      results[name] = result;
    }
    if (layout() !== before) {
      if (++tries > 4) {
        break;
      }
      await settle();
      i--;
      continue;
    }
    const elements = deep(document);
    const read = () =>
      builds.map(name => JSON.stringify(pack(results[name], elements)));
    runs.push({ step: i, kind, layout: before, first: read(), read });
  }
  return runs
    .map(({ first, read, ...run }) => {
      const last = read();
      return {
        ...run,
        results: first.map(
          (text, k) => `{"result":${text},"changedLater":${text !== last[k]}}`
        )
      };
    })
    .filter(({ results: [a, b] }) => a !== b);
}

const isCrash = x =>
  /is not a function|not a constructor|cannot (read|destructure|set|convert)|(undefined|null) \(|(is|of) (undefined|null)|not iterable|not an object|can't access|object null|has no properties|does not implement|parameter \d+ is not/i.test(
    x
  );
function diff(a, b, path) {
  if (a === b) {
    return null;
  }
  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return typeof a === 'string' && isCrash(a) && isCrash(b)
      ? null
      : { path, a: JSON.stringify(a), b: JSON.stringify(b) };
  }
  const [aKeys, bKeys] = [a, b].map(x => Object.keys(x));
  for (const k of new Set([...aKeys, ...bKeys])) {
    const id = typeof a[k]?.id === 'string' ? `:${a[k].id}` : '';
    const found = diff(a[k], b[k], `${path}/${k}${id}`);
    if (found) {
      return found;
    }
  }
  return aKeys.join() === bKeys.join()
    ? null
    : { path: `${path} (order of keys)`, a: aKeys.join(), b: bKeys.join() };
}
function outcomes(result) {
  const rules = {};
  for (const type of ['violations', 'incomplete', 'passes', 'inapplicable']) {
    for (const { id, error, nodes } of result.ok?.[type] ?? []) {
      (rules[id] ??= []).push({
        type,
        error: error?.message ?? '',
        targets: nodes.map(node => String(node.target))
      });
    }
  }
  return rules;
}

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
const files = {
  '/ext.css': [
    'text/css',
    '.c1{color:#767676} @media (orientation: landscape){ body.c4{ transform: rotate(90deg) } }'
  ],
  '/beep.wav': ['audio/wav', wav],
  [`/${A}`]: ['text/javascript; charset=utf-8', fs.readFileSync(builds[0][1])],
  [`/${B}`]: ['text/javascript; charset=utf-8', fs.readFileSync(builds[1][1])]
};
const server = Bun.serve({
  port: 0,
  hostname: '127.0.0.1',
  fetch({ url }) {
    const [type, body] = files[new URL(url).pathname] ?? [];
    return new Response(body, {
      status: type ? 200 : 404,
      headers: { 'content-type': type ?? 'text/plain' }
    });
  }
});
const { origin } = server.url;

async function visit(browser, c, names) {
  const [width, height] = c.size;
  const context = await browser.newContext({
    deviceScaleFactor: c.dsf,
    viewport: { width, height }
  });
  const path = `/case-${c.idx}`;
  files[path] = [
    c.xhtml ? 'application/xhtml+xml' : 'text/html; charset=utf-8',
    docHtml(c.page, c.xhtml)
  ];
  let timer;
  try {
    const page = await context.newPage();
    await page.goto(origin + path);
    return await Promise.race([
      page.evaluate(harness, { ...c, page: null, origin, builds: names }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('took over 60 s')), 60000);
      })
    ]);
  } finally {
    clearTimeout(timer);
    delete files[path];
    await context.close();
  }
}
async function compare(browser, c, names = [A, B], tries = 0) {
  let runs = await visit(browser, c, c.isolated ? names.slice(0, 1) : names);
  if (c.isolated) {
    const others = await visit(browser, c, names.slice(1));
    if (tries < 4 && runs.some((r, i) => r.layout !== others[i]?.layout)) {
      return compare(browser, c, names, tries + 1);
    }
    runs = runs
      .map((r, i) => ({ ...r, other: others[i] }))
      .filter(r => r.layout === r.other?.layout)
      .map(r => ({ ...r, results: [...r.results, ...r.other.results] }));
  }
  for (const { step, kind, results } of runs) {
    const [a, b] = results.map(JSON.parse);
    const found =
      diff(outcomes(a.result), outcomes(b.result), 'rule') ?? diff(a, b, '');
    if (found) {
      return { step, kind, ...found };
    }
  }
  return null;
}

async function shrink(browser, c, mismatch) {
  const end = Date.now() + 20000;
  let small = { c, mismatch };
  const test = async edit => {
    const next = structuredClone(small.c);
    edit(next);
    const found =
      Date.now() < end && (await compare(browser, next).catch(() => null));
    if (found?.kind !== mismatch.kind) {
      return false;
    }
    small = { c: next, mismatch: found };
    return true;
  };
  const parts = x => {
    const found = [];
    JSON.stringify({ page: x.page, steps: x.steps }, (key, v) => {
      if (Array.isArray(v) || (v && (key === 'a' || key === 's'))) {
        found.push(v);
      }
      return v;
    });
    return found;
  };
  await test(x => (x.isolated = false));
  if (mismatch.kind === 'run') {
    const [, rule] = /(?:^rule|\d+:)\/?([\w-]+)/.exec(mismatch.path) ?? [];
    await test(x => (x.rule = rule));
  }
  await test(x =>
    Object.assign(x, { dsf: 1, size: [1280, 720], xhtml: false })
  );
  let before;
  do {
    before = small.c;
    for (let i = 0; i < parts(small.c).length; i++) {
      const keys = () => Object.keys(parts(small.c)[i] ?? {});
      for (let size = keys().length; size >= 1; size = size >> 1) {
        for (let at = 0; at < keys().length;) {
          const removed = await test(x => {
            const part = parts(x)[i];
            if (Array.isArray(part)) {
              part.splice(at, size);
            } else {
              for (const key of Object.keys(part).slice(at, at + size)) {
                delete part[key];
              }
            }
          });
          at += removed ? 0 : size;
        }
      }
      for (let at = 0; at < keys().length; at++) {
        if (parts(small.c)[i][at]?.c?.length) {
          await test(x => {
            const part = parts(x)[i];
            part.splice(at, 1, ...part[at].c);
          });
        }
      }
    }
  } while (small.c !== before && Date.now() < end);
  return small;
}

const wanted = flag('browser', 'chromium');
let exit = 0;
for (const browserName of wanted === 'all'
  ? ['chromium', 'firefox', 'webkit']
  : wanted.split(',')) {
  const start = Date.now();
  const browser = await pw[browserName].launch(
    browserName === 'chromium'
      ? { args: ['--autoplay-policy=no-user-gesture-required'] }
      : {}
  );
  const queue = [...todo];
  const failures = [];
  const unstable = [];
  const errors = [];
  let done = 0;
  const confirm = async c => {
    for (const flip of [c.flip, !c.flip]) {
      if (await compare(browser, { ...c, flip }, [A, `${A}?copy`])) {
        return null;
      }
      const mismatch = await compare(browser, { ...c, flip });
      if (!mismatch || flip !== c.flip) {
        return mismatch && { c, mismatch };
      }
    }
  };
  const work = async () => {
    while (queue.length && failures.length < 12) {
      const c = makeCase(seed, queue.shift());
      try {
        const mismatch = await compare(browser, c);
        done++;
        if (mismatch) {
          const failure =
            (await confirm(c)) ?? (await confirm({ ...c, isolated: true }));
          if (failure) {
            failures.push(failure);
          } else {
            unstable.push(`case ${c.idx}: ${JSON.stringify(mismatch)}`);
          }
        }
      } catch (e) {
        errors.push(`case ${c.idx}: ${e.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: workers }, work));
  console.log(
    `${browserName} ${browser.version()}: ${done} cases, ${((Date.now() - start) / 1000).toFixed(1)} s -> ${failures.length} mismatching, ${unstable.length} unstable, ${errors.length} harness errors`
  );
  for (const line of unstable) {
    console.log(`  unstable (not counted): ${line}`);
  }
  for (const line of errors) {
    console.log(`  harness error: ${line}`);
  }
  const groups = Map.groupBy(failures, ({ mismatch: { kind, path } }) =>
    `${kind} ${path}`.replace(/\/\d+:?/g, '/')
  );
  const waiting = [...groups];
  const report = async () => {
    while (waiting.length) {
      const [name, group] = waiting.shift();
      const { c, mismatch } = group[0];
      const small = await shrink(browser, c, mismatch);
      const { step, path, a, b } = small.mismatch;
      const { page, steps, ...settings } = small.c;
      console.log(`
MISMATCH ${name}
  cases ${group.map(f => f.c.idx).join(', ')} | repro: bun run fuzz --browser=${browserName} --seed=${seed} --only=${c.idx}
  step ${step} at ${path}
  ${A}: ${a?.slice(0, 400)}
  ${B}: ${b?.slice(0, 400)}
  shrunk: ${docHtml(page, settings.xhtml)}
  steps: ${JSON.stringify(steps)}
  ${JSON.stringify(settings)}`);
    }
  };
  await Promise.all(Array.from({ length: workers }, report));
  if (failures.length) {
    exit = 1;
  } else if (errors.length) {
    exit ||= 2;
  }
  await browser.close();
}
process.exit(exit);
