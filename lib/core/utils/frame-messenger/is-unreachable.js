export function isUnreachable(frame) {
  const { origin } = window.location;
  const { allowedOrigins } = axe._audit;
  if (
    window.originAgentCluster !== true ||
    window.origin !== origin ||
    !allowedOrigins?.every(allowedOrigin => allowedOrigin === origin) ||
    frame.contentDocument !== null
  ) {
    return false;
  }

  try {
    return new URL(frame.src).origin !== origin;
  } catch {
    return false;
  }
}
