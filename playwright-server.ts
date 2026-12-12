/**
 * Port selection for the dev server that `pnpm e2e` starts for one test run.
 *
 * Each `pnpm e2e` run gets its own port, so a run never attaches to a dev
 * server another agent/worktree left on the default port. `PLAYWRIGHT_PORT`
 * pins a specific port when a caller needs one (for example a CI service or a
 * debugging session); otherwise the port is derived from the process id.
 */
export const DEFAULT_DEV_SERVER_PORT = 4300;
export const DEV_SERVER_PORT_SPAN = 1000;

export function devServerPort(
  env: Record<string, string | undefined> = process.env,
  pid: number = process.pid,
): number {
  const override = env.PLAYWRIGHT_PORT?.trim();
  if (override) {
    const port = Number(override);
    if (!Number.isInteger(port) || port < 1 || port > 65_535) {
      throw new Error(`PLAYWRIGHT_PORT must be an integer between 1 and 65535, got "${override}"`);
    }
    return port;
  }

  return DEFAULT_DEV_SERVER_PORT + (pid % DEV_SERVER_PORT_SPAN);
}
