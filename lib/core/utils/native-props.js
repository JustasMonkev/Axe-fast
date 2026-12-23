export function getNativeProp(node, name) {
  const { Element, HTMLFormElement } = window;
  const isForm = HTMLFormElement && node instanceof HTMLFormElement;
  const { prototype } = (isForm ? HTMLFormElement : Element) ?? {};
  return prototype && name in prototype
    ? Reflect.get(prototype, name, node)
    : node[name];
}

export function getNodeName(node) {
  const { nodeName } = node;
  return typeof nodeName === 'object'
    ? getNativeProp(node, 'nodeName')
    : nodeName;
}

export function getNodeType(node) {
  const { nodeType } = node;
  return typeof nodeType === 'object'
    ? getNativeProp(node, 'nodeType')
    : nodeType;
}

export function getRelative(node, name) {
  const nodeName = getNodeName(node);
  return nodeName === 'FORM' || nodeName === 'form'
    ? getNativeProp(node, name)
    : node[name];
}

export function callNative(node, name, ...args) {
  return typeof node[name] === 'function'
    ? node[name](...args)
    : getNativeProp(node, name).apply(node, args);
}
