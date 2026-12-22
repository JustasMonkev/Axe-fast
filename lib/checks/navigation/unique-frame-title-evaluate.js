import { accessibleTextVirtual, sanitize } from '../../commons/text';

function uniqueFrameTitleEvaluate(node, options, vNode) {
  this.data({
    name: sanitize(accessibleTextVirtual(vNode)).toLowerCase(),
    url: getFrameUrl(vNode)
  });
  return true;
}

function getFrameUrl(vNode) {
  if (!vNode.attr('src') || vNode.hasAttr('srcdoc')) {
    return null;
  }
  const url = vNode.actualNode?.src;
  return url && !/^(about|javascript):/i.test(url) ? url : null;
}

export default uniqueFrameTitleEvaluate;
