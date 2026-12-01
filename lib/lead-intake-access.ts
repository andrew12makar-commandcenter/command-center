// Who can open what. A "caller" (for example a teammate phoning leads) signs in with her own
// login but is not a workspace member: she only gets the Three-Way Scaled Business section.
// The database enforces the same line (migration 0010); this file only decides what the app shows.

export type AccessKind = 'member' | 'caller' | 'none';

export const CALLER_HOME = '/app/leads/offers/generator';
export const NO_ACCESS_PATH = '/app/no-access';

// Exact paths only, so a new page under /app/leads/offers/ is never opened to callers by accident.
const CALLER_PATHS = new Set([
  CALLER_HOME,
  '/app/leads/offers/call-sheet',
  '/app/commonwealth-demo',
  NO_ACCESS_PATH,
]);

export function callerMayOpen(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return CALLER_PATHS.has(path);
}

export const CALLER_SECTION = 'Three-Way Scaled Business';

export function sectionOpenTo(kind: AccessKind, sectionTitle: string): boolean {
  if (kind === 'member') return true;
  if (kind === 'caller') return sectionTitle === CALLER_SECTION;
  return false;
}

export const isAdminRole = (role: string | null | undefined) => role === 'owner' || role === 'admin';
