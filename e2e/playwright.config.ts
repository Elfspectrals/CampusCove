import { setDefaultResultOrder } from 'node:dns'
import { defineConfig, devices } from '@playwright/test'

// API calls from Node on IPv4 too: Docker Desktop's IPv6 (::1) forwarding can hang after the machine sleeps.
setDefaultResultOrder('ipv4first')

// The stack of docker-compose.e2e.yml, never the dev one: tests create accounts and spend coins.
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // One session per account in the socket and 10 logins a minute in the API: files run one at a time.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:5273',
    locale: 'en-US',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/, use: { launchOptions: { args: ['--host-resolver-rules=MAP localhost 127.0.0.1'] } } },
    {
      name: 'chromium',
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        // software WebGL, so the 3D game also renders headless without a GPU;
        // localhost on IPv4, since Docker Desktop's IPv6 (::1) forwarding can hang after the machine sleeps
        launchOptions: { args: ['--enable-unsafe-swiftshader', '--host-resolver-rules=MAP localhost 127.0.0.1'] },
      },
    },
  ],
})
