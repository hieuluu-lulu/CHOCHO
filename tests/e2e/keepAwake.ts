import { spawn } from 'node:child_process';

/**
 * Keeps a Mac's display awake for as long as the tests run. Playwright's WebKit takes no mouse
 * clicks while the display sleeps, on any page, so every test that clicks would time out when the
 * suite is started and left alone. `caffeinate` ends by itself when this process does. On other
 * systems, and where there is no `caffeinate`, nothing happens.
 */
export default function keepAwake(): void {
  if (process.platform !== 'darwin') return;
  const awake = spawn('caffeinate', ['-d', '-u', '-w', String(process.pid)], {
    detached: true,
    stdio: 'ignore',
  });
  awake.on('error', () => {
    // No caffeinate: the suite runs as it always did.
  });
  awake.unref();
}
