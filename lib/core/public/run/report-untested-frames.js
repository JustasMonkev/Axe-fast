import { getAncestry, matchAncestry, serializeError } from '../../utils';

export default function reportUntestedFrames(results, frames) {
  const frameTested = results.find(({ id }) => id === 'frame-tested');
  frames.forEach(({ node: frame, error }) => {
    if (!error) {
      return;
    }
    const check = frameTested?.nodes
      .find(({ node }) => node.element === frame)
      ?.all.find(({ id }) => id === 'frame-tested');
    if (!check) {
      throw error;
    }
    check.result = undefined;
    check.data = serializeError(error);
    check.hasFrameError = true;
  });

  markUntestedFrames(
    results,
    frames.map(({ node }) => [getAncestry(node)])
  );
}

export function markUntestedFrames(results, frameAncestries) {
  if (!frameAncestries.length) {
    return;
  }
  const headingOrder = results.find(({ id }) => id === 'heading-order');
  headingOrder?.nodes.forEach(({ node, any }) => {
    any.forEach(({ data }) => {
      data?.headingOrder?.forEach(heading => {
        const ancestry = [...node.ancestry.slice(0, -1), ...heading.ancestry];
        if (frameAncestries.some(frame => matchAncestry(frame, ancestry))) {
          heading.untested = true;
        }
      });
    });
  });
}
