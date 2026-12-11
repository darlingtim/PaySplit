// src/docs/docs.controller.ts
import { Controller, Get, Header } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

@ApiExcludeController()
@Controller()
export class DocsController {
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  getDocsHome(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PaySplit API — Documentation Hub</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 820px; margin: 48px auto; padding: 0 20px; color: #111827; line-height: 1.6; }
    h1 { margin-bottom: 4px; }
    .subtitle { color: #4b5563; margin-top: 0; }
    .cta { display: inline-block; background: #111827; color: #fff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-right: 10px; }
    .cta.secondary { background: #f3f4f6; color: #111827; border: 1px solid #d1d5db; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-top: 28px; }
    .card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 16px; text-decoration: none; color: inherit; }
    .card:hover { border-color: #111827; }
    .card h3 { margin: 0 0 6px; font-size: 16px; }
    .card p { margin: 0; font-size: 14px; color: #4b5563; }
    code { background: #f3f4f6; padding: 2px 6px; border-radius: 4px; font-size: 13px; }
  </style>
</head>
<body>
  <h1>PaySplit API</h1>
  <p class="subtitle">Automated salary splitting &amp; double-entry ledger API. Base path: <code>/api/v1</code></p>

  <p>
    <a class="cta" href="/docs">Open Interactive API (/docs)</a>
    <a class="cta secondary" href="/docs-json">OpenAPI JSON (/docs-json)</a>
    <a class="cta secondary" href="/health">System Health (/health)</a>
  </p>

  <h2>Documentation Sections</h2>
  <div class="grid">
    <a class="card" href="/docs#/Auth">
      <h3>Auth &amp; Sessions</h3>
      <p>Register, verify email, login, and reset passwords.</p>
    </a>
    <a class="card" href="/docs#/Users">
      <h3>Users &amp; Settings</h3>
      <p>Profile setup, notifications, and data export.</p>
    </a>
    <a class="card" href="/docs#/KYC">
      <h3>Identity &amp; KYC</h3>
      <p>Regional verification (BVN/NIN) and liveness checks.</p>
    </a>
    <a class="card" href="/docs#/Salary%20Account">
      <h3>Salary Account</h3>
      <p>Dedicated virtual salary account provisioning &amp; balance.</p>
    </a>
    <a class="card" href="/docs#/Wallets">
      <h3>Wallets</h3>
      <p>Savings/goal wallets and ledger movements.</p>
    </a>
    <a class="card" href="/docs#/Beneficiaries">
      <h3>Beneficiaries</h3>
      <p>Bank resolution and external payout recipients.</p>
    </a>
    <a class="card" href="/docs#/Split%20Rules">
      <h3>Split Rules &amp; Engine</h3>
      <p>Priority rules, previews, Run Now, and executions.</p>
    </a>
    <a class="card" href="/docs#/Transactions">
      <h3>Dashboard &amp; Statements</h3>
      <p>Activity feed, receipts, and CSV/PDF statements.</p>
    </a>
    <a class="card" href="/docs#/Admin">
      <h3>Admin Panel</h3>
      <p>Platform overview, user inspection, and test salary pay-ins.</p>
    </a>
  </div>
</body>
</html>`;
  }
}