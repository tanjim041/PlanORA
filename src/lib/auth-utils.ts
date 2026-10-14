/**
 * Validates and sanitizes the `next` destination path to prevent open redirect vulnerabilities.
 * Allows only relative paths starting with a single '/' and not '//'.
 */
export function sanitizeRedirectPath(path: string | null | undefined): string {
  if (!path) return "/my-day";

  // Prevent protocol-relative URLs (e.g. "//evil.com") and external schemas
  if (
    path.startsWith("/") &&
    !path.startsWith("//") &&
    !path.includes("://") &&
    !path.includes("\\")
  ) {
    return path;
  }

  return "/my-day";
}
