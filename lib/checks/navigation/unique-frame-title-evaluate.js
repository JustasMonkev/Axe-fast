import { accessibleTextVirtual, sanitize } from '../../commons/text';

function uniqueFrameTitleEvaluate(node, options, vNode) {
  this.data({
    name: getFrameName(vNode).toLowerCase(),
    url: getFrameUrl(vNode)
  });
  return true;
}

export function getFrameName(vNode) {
  return sanitize(
    vNode.actualNode
      ? accessibleTextVirtual(vNode)
      : vNode.attr('aria-label') || vNode.attr('title')
  );
}

function getFrameUrl(vNode) {
  if (!vNode.attr('src') || vNode.hasAttr('srcdoc')) {
    return null;
  }
  const url = vNode.actualNode?.src;
  return url && !/^(about|javascript):/i.test(url) ? url : null;
}

export default uniqueFrameTitleEvaluate;
