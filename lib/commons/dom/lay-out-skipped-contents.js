import cache from '../../core/base/cache';
import getNodeFromTree from '../../core/utils/get-node-from-tree';
import { isNotRendered } from './is-hidden-for-everyone';

export default function layOutSkippedContents() {
  cache.get('skippedContents')?.splice(0).forEach(layOutContainer);
}

function layOutContainer(container) {
  const vNode = getNodeFromTree(container);
  if (!vNode || !canLayOut(vNode)) {
    return;
  }

  try {
    const range = document.createRange();
    range.selectNode(container);
    range.getBoundingClientRect();
  } catch {
    return;
  }
}

function canLayOut(container) {
  const vNodes = [container];
  for (const vNode of vNodes) {
    if (isNotRendered(vNode)) {
      continue;
    }
    if (changesWithLayout(vNode)) {
      return false;
    }
    for (const child of vNode.children) {
      if (child.props.nodeType === 1) {
        vNodes.push(child);
      }
    }
  }
  return true;
}

function changesWithLayout(vNode) {
  const value = vNode.getComputedStylePropertyValue('content-visibility');
  return (
    value === 'hidden' ||
    /\d/.test(vNode.getComputedStylePropertyValue('columns')) ||
    vNode.props.nodeName === 'object' ||
    (isImage(vNode) && isOutOfFlow(vNode)) ||
    (value === 'auto' &&
      (/auto|scroll/.test(vNode.getComputedStylePropertyValue('overflow')) ||
        isInSkippedContents(vNode)))
  );
}

function isImage({ props }) {
  return ['img', 'video'].includes(props.nodeName) || props.type === 'image';
}

function isOutOfFlow(vNode) {
  while (
    vNode &&
    !/absolute|fixed/.test(vNode.getComputedStylePropertyValue('position'))
  ) {
    vNode = vNode.parent;
  }
  return !!vNode;
}

function isInSkippedContents({ parent }) {
  while (
    parent &&
    parent.getComputedStylePropertyValue('content-visibility') !== 'auto'
  ) {
    parent = parent.parent;
  }
  return !!parent;
}
