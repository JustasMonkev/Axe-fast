import rng from './rng.mjs';

const icon =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export function mutationCases(seed, count) {
  const { int, chance } = rng(seed);
  return Array.from({ length: count }, () => {
    const rows = Array.from(
      { length: int(3, 6) },
      (_, i) =>
        `<div${chance(0.25) ? ' hidden' : ''}>
        <label id="name${i}"${chance(0.5) ? ` for="qty${i}"` : ''}>Quantity ${i}</label>
        <input id="qty${i}">
        <button${chance(0.5) ? ` aria-labelledby="name${i}"` : ''}></button>
        <img width="32" height="32" src="${icon}"${chance(0.5) ? ' alt="Item"' : ''}>
      </div>`
    );
    const row = () => int(0, rows.length - 1);
    return {
      html: `<!doctype html><html lang="en"><title>Orders</title><main><h1>Orders</h1>${rows.join('')}</main></html>`,
      mutations: {
        label: row(),
        button: row(),
        image: row(),
        hidden: row(),
        move: int(1, rows.length - 1)
      }
    };
  });
}

export function mutatePage({ label, button, image, hidden, move }) {
  const rows = globalThis.document.querySelectorAll('main > div');
  function toggle(element, attribute, value) {
    if (element.hasAttribute(attribute)) {
      element.removeAttribute(attribute);
    } else {
      element.setAttribute(attribute, value);
    }
  }
  toggle(rows[label].querySelector('label'), 'for', `qty${label}`);
  toggle(
    rows[button].querySelector('button'),
    'aria-labelledby',
    `name${button}`
  );
  toggle(rows[image].querySelector('img'), 'alt', 'Item');
  rows[hidden].toggleAttribute('hidden');
  rows[0].before(rows[move]);
}
