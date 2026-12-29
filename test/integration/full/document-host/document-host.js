describe('document with a form named "host"', () => {
  it('returns the results of the page and its shadow trees', async () => {
    document
      .querySelector('#shadow-host')
      .attachShadow({ mode: 'open' }).innerHTML =
      '<p id="shadow" style="color: #aaa; background: #fff">Shadow text</p>';

    const { violations, incomplete } = await axe.run();

    assert.deepEqual(
      violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)]),
      [['color-contrast', [['#light'], [['#shadow-host', '#shadow']]]]]
    );
    assert.lengthOf(incomplete, 0);
  });
});
