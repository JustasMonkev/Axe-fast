import isInitiatorMatches from './is-initiator-matches';

export default function metaViewportMatches(node, virtualNode, context) {
  return (
    isInitiatorMatches(node, virtualNode, context) &&
    virtualNode.attr('name').toLowerCase() === 'viewport'
  );
}
