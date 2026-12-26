import {defineConfig} from '@playwright/test';
const port = Number(process.env.LUMI_TEST_PORT ?? 5173);
const origin = `http://127.0.0.1:${port}`;
export default defineConfig({testDir:'tests/e2e',use:{baseURL:origin,browserName:'chromium',channel:process.env.LUMI_BROWSER_CHANNEL},webServer:{command:`node node_modules/vite/bin/vite.js --host 127.0.0.1 --port ${port} --strictPort`,url:origin,reuseExistingServer:!process.env.CI}});
