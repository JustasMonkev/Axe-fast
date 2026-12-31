export function isUnreachable(frame) {
  const { origin } = window.location;
  const { allowedOrigins } = axe._audit;
  if (
    window.originAgentCluster !== true ||
    window.origin !== origin ||
    !allowedOrigins?.every(allowedOrigin => allowedOrigin === origin)
  ) {
    return false;
  }

  try {
    return (
      frame.contentDocument === null && new URL(frame.src).origin !== origin
    );
  } catch {
    return false;
  }
}
