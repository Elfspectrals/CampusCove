import { execFileSync } from 'node:child_process'

/** The last password reset token written by the mail log of the e2e backend container, or undefined. */
export function lastResetToken(): string | undefined {
  const log = execFileSync('docker', ['exec', 'campuscove-e2e-backend', 'tail', '-n', '40', 'storage/logs/laravel.log'], {
    encoding: 'utf8',
  })
  return [...log.matchAll(/reset-password\?token=([A-Za-z0-9]{64})/g)].at(-1)?.[1]
}
