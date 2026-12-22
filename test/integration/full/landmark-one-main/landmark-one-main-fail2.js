describe('landmark-one-main test failure with a decorative background', () => {
  it('should find 1 violation', async () => {
    const results = await axe.run({
      runOnly: { type: 'rule', values: ['landmark-one-main'] }
    });

    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.violations[0].nodes, 1);
    assert.deepEqual(results.violations[0].nodes[0].target, ['#fail2']);
    assert.lengthOf(results.passes, 0);
    assert.lengthOf(results.incomplete, 0);
  });
});
