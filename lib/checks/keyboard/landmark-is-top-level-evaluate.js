import { getRole, implicitRole, getExplicitRole } from '../../commons/aria';
import { getAriaRolesByType } from '../../commons/standards';

function landmarkIsTopLevelEvaluate(node, options, virtualNode) {
  const landmarks = getAriaRolesByType('landmark');
  let { parent } = virtualNode;
  const nodeRole = getRole(virtualNode);

  this.data({ role: nodeRole });

  while (parent) {
    let role = getExplicitRole(parent);
    if (role === 'document' || role === 'application') {
      return true;
    }
    if (!role && parent.props.nodeName !== 'form') {
      role = implicitRole(parent);
    }
    // allow aside inside main
    // @see https://github.com/dequelabs/axe-core/issues/2651
    if (
      role &&
      landmarks.includes(role) &&
      !(role === 'main' && nodeRole === 'complementary')
    ) {
      return false;
    }
    parent = parent.parent;
  }
  return parent === null ? true : undefined;
}

export default landmarkIsTopLevelEvaluate;
