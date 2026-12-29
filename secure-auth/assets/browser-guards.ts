// Call on cookie-authenticated mutations where a strict Origin policy applies.
// Build trustedOrigins from server configuration at startup, e.g.
// [new URL(config.publicAppUrl)]. Keep the framework's CSRF middleware.
export function hasTrustedOrigin(
  origin: string | null | undefined,
  trustedOrigins: readonly URL[],
): boolean {
  return trustedOrigins.some(
    (url) =>
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.origin === origin,
  );
}

// Adapt these IDs and local routes together. Pass the destination ID through
// the sign-in transaction and enforce authorization on the destination itself.
const destinations = new Map([
  ["account", "/account"],
  ["settings", "/settings"],
]);

export function postLoginPath(destinationId: unknown): string {
  if (typeof destinationId !== "string") return "/";
  return destinations.get(destinationId) ?? "/";
}
