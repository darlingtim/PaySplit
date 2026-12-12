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
  <title>PaySplit API — Architecture & Route Documentation</title>
  <style>
    :root {
      --bg: #0b0f17;
      --surface: #111827;
      --surface-2: #1a2234;
      --border: #253047;
      --text: #e5e7eb;
      --muted: #9ca3af;
      --accent: #10b981;
      --accent-soft: rgba(16, 185, 129, 0.14);
      --blue: #38bdf8;
      --amber: #f59e0b;
      --red: #f87171;
      --purple: #a78bfa;
      --code-bg: #070a10;
      --sidebar-w: 290px;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      display: flex;
      min-height: 100vh;
    }

    /* Sidebar */
    aside {
      width: var(--sidebar-w);
      background: var(--surface);
      border-right: 1px solid var(--border);
      position: fixed;
      top: 0;
      bottom: 0;
      left: 0;
      overflow-y: auto;
      padding: 20px 16px 40px;
      z-index: 40;
      transition: transform 0.2s ease;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
    }
    .brand-logo {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: linear-gradient(135deg, var(--accent), #059669);
      display: grid;
      place-items: center;
      font-weight: 800;
      color: #042f2e;
    }
    .brand h1 { font-size: 1.1rem; font-weight: 700; }
    .brand span { font-size: 0.72rem; color: var(--accent); display: block; }

    .search-box {
      width: 100%;
      padding: 8px 11px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--code-bg);
      color: var(--text);
      font-size: 0.85rem;
      margin-bottom: 16px;
      outline: none;
    }
    .search-box:focus { border-color: var(--accent); }

    .nav-group { margin-bottom: 18px; }
    .nav-group-title {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--muted);
      margin-bottom: 6px;
      padding-left: 8px;
      font-weight: 700;
    }
    .nav-link {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 8px;
      border-radius: 6px;
      color: var(--text);
      text-decoration: none;
      font-size: 0.83rem;
      transition: background 0.15s;
    }
    .nav-link:hover { background: var(--surface-2); }
    .nav-method {
      font-size: 0.65rem;
      font-weight: 700;
      min-width: 42px;
      text-align: center;
      padding: 1px 4px;
      border-radius: 4px;
    }

    /* Main Content */
    main {
      margin-left: var(--sidebar-w);
      flex: 1;
      padding: 36px 44px 80px;
      max-width: 1080px;
    }

    .mobile-bar {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 54px;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 0 16px;
      align-items: center;
      justify-content: space-between;
      z-index: 50;
    }
    .menu-btn {
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 6px 12px;
      border-radius: 6px;
      cursor: pointer;
    }

    .hero {
      background: linear-gradient(145deg, var(--surface), var(--surface-2));
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 28px;
      margin-bottom: 30px;
    }
    .hero h2 { font-size: 1.9rem; margin-bottom: 8px; }
    .hero p { color: var(--muted); margin-bottom: 16px; }
    .pill-row { display: flex; flex-wrap: wrap; gap: 10px; }
    .pill {
      background: var(--code-bg);
      border: 1px solid var(--border);
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 0.8rem;
      color: var(--text);
    }
    a.pill { text-decoration: none; }
    a.pill:hover { border-color: var(--accent); }
    .pill strong { color: var(--accent); }

    h3.section-title {
      font-size: 1.35rem;
      margin: 38px 0 14px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .grid-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 14px;
      margin-bottom: 24px;
    }
    .info-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 16px;
    }
    .info-card h4 { color: var(--accent); font-size: 0.95rem; margin-bottom: 6px; }
    .info-card p { font-size: 0.85rem; color: var(--muted); }

    /* Endpoint Card */
    .endpoint {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 20px;
    }
    .ep-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-bottom: 10px;
    }
    .badge {
      font-size: 0.74rem;
      font-weight: 800;
      padding: 3px 9px;
      border-radius: 6px;
      letter-spacing: 0.04em;
    }
    .GET { background: rgba(56, 189, 248, 0.15); color: var(--blue); }
    .POST { background: rgba(16, 185, 129, 0.16); color: var(--accent); }
    .PATCH { background: rgba(245, 158, 11, 0.16); color: var(--amber); }
    .DELETE { background: rgba(248, 113, 113, 0.16); color: var(--red); }

    .ep-path {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.95rem;
      font-weight: 600;
    }
    .guard-tag {
      margin-left: auto;
      font-size: 0.73rem;
      padding: 3px 8px;
      border-radius: 6px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--purple);
    }
    .guard-tag.kyc { color: var(--amber); border-color: rgba(245, 158, 11, 0.35); }
    .guard-tag.public { color: var(--accent); }

    .ep-desc { font-size: 0.92rem; margin-bottom: 10px; }
    .ep-usecase {
      background: var(--accent-soft);
      border-left: 3px solid var(--accent);
      padding: 9px 12px;
      border-radius: 0 8px 8px 0;
      font-size: 0.85rem;
      margin-bottom: 12px;
    }

    .code-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 10px;
    }
    .code-block {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      overflow: hidden;
    }
    .code-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 10px;
      background: #0f1522;
      border-bottom: 1px solid var(--border);
      font-size: 0.74rem;
      color: var(--muted);
    }
    .copy-btn {
      background: transparent;
      border: 1px solid var(--border);
      color: var(--text);
      font-size: 0.7rem;
      padding: 2px 7px;
      border-radius: 4px;
      cursor: pointer;
    }
    .copy-btn:hover { border-color: var(--accent); color: var(--accent); }
    pre {
      padding: 12px;
      overflow-x: auto;
      font-size: 0.78rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      color: #d1d5db;
    }

    .upcoming-badge {
      font-size: 0.72rem;
      background: rgba(167, 139, 250, 0.16);
      color: var(--purple);
      padding: 3px 9px;
      border-radius: 999px;
    }

    @media (max-width: 920px) {
      .mobile-bar { display: flex; }
      aside { transform: translateX(-100%); top: 54px; }
      aside.open { transform: translateX(0); }
      main { margin-left: 0; padding: 74px 18px 60px; }
      .code-grid { grid-template-columns: 1fr; }
      .guard-tag { margin-left: 0; }
    }
  </style>
</head>
<body>

<div class="mobile-bar">
  <strong>PaySplit API Docs</strong>
  <button class="menu-btn" onclick="document.getElementById('sidebar').classList.toggle('open')">Menu</button>
</div>

<aside id="sidebar">
  <div class="brand">
    <div class="brand-logo">P</div>
    <div>
      <h1>PaySplit API</h1>
      <span>v1 • Live on Render</span>
    </div>
  </div>

  <input type="text" id="searchInput" class="search-box" placeholder="Filter routes (e.g. kyc, wallet, split)..." oninput="filterRoutes()" />

  <div class="nav-group">
    <div class="nav-group-title">Overview</div>
    <a class="nav-link" href="#architecture">Core Architecture & Rules</a>
    <a class="nav-link" href="#journey">End-to-End Flow</a>
  </div>

  <div class="nav-group">
    <div class="nav-group-title">Auth & Profile</div>
    <a class="nav-link" href="#auth-register"><span class="nav-method POST">POST</span> /auth/register</a>
    <a class="nav-link" href="#auth-verify"><span class="nav-method POST">POST</span> /auth/verify-email</a>
    <a class="nav-link" href="#auth-login"><span class="nav-method POST">POST</span> /auth/login</a>
    <a class="nav-link" href="#auth-me"><span class="nav-method GET">GET</span> /auth/me</a>
    <a class="nav-link" href="#auth-forgot"><span class="nav-method POST">POST</span> /auth/forgot-password</a>
    <a class="nav-link" href="#auth-reset"><span class="nav-method POST">POST</span> /auth/reset-password</a>
  </div>

  <div class="nav-group">
    <div class="nav-group-title">KYC & Eligibility</div>
    <a class="nav-link" href="#kyc-start"><span class="nav-method POST">POST</span> /kyc/start</a>
    <a class="nav-link" href="#kyc-liveness"><span class="nav-method POST">POST</span> /kyc/liveness</a>
    <a class="nav-link" href="#kyc-status"><span class="nav-method GET">GET</span> /kyc/status</a>
  </div>

  <div class="nav-group">
    <div class="nav-group-title">Salary Account</div>
    <a class="nav-link" href="#salary-provision"><span class="nav-method POST">POST</span> /salary-account/provision</a>
    <a class="nav-link" href="#salary-get"><span class="nav-method GET">GET</span> /salary-account</a>
    <a class="nav-link" href="#salary-date"><span class="nav-method PATCH">PATCH</span> /salary-account/expected-date</a>
  </div>

  <div class="nav-group">
    <div class="nav-group-title">Wallets</div>
    <a class="nav-link" href="#wallets-create"><span class="nav-method POST">POST</span> /wallets</a>
    <a class="nav-link" href="#wallets-list"><span class="nav-method GET">GET</span> /wallets</a>
    <a class="nav-link" href="#wallets-one"><span class="nav-method GET">GET</span> /wallets/:id</a>
    <a class="nav-link" href="#wallets-update"><span class="nav-method PATCH">PATCH</span> /wallets/:id</a>
    <a class="nav-link" href="#wallets-delete"><span class="nav-method DELETE">DEL</span> /wallets/:id</a>
    <a class="nav-link" href="#wallets-move"><span class="nav-method POST">POST</span> /wallets/:id/move-to-salary</a>
  </div>

  <div class="nav-group">
    <div class="nav-group-title">Beneficiaries</div>
    <a class="nav-link" href="#ben-banks"><span class="nav-method GET">GET</span> /beneficiaries/banks</a>
    <a class="nav-link" href="#ben-resolve"><span class="nav-method POST">POST</span> /beneficiaries/resolve-account</a>
    <a class="nav-link" href="#ben-create"><span class="nav-method POST">POST</span> /beneficiaries</a>
    <a class="nav-link" href="#ben-list"><span class="nav-method GET">GET</span> /beneficiaries</a>
    <a class="nav-link" href="#ben-one"><span class="nav-method GET">GET</span> /beneficiaries/:id</a>
    <a class="nav-link" href="#ben-update"><span class="nav-method PATCH">PATCH</span> /beneficiaries/:id</a>
    <a class="nav-link" href="#ben-delete"><span class="nav-method DELETE">DEL</span> /beneficiaries/:id</a>
  </div>

  <div class="nav-group">
    <div class="nav-group-title">Split Rules</div>
    <a class="nav-link" href="#rules-create"><span class="nav-method POST">POST</span> /split-rules</a>
    <a class="nav-link" href="#rules-list"><span class="nav-method GET">GET</span> /split-rules</a>
    <a class="nav-link" href="#rules-one"><span class="nav-method GET">GET</span> /split-rules/:id</a>
    <a class="nav-link" href="#rules-update"><span class="nav-method PATCH">PATCH</span> /split-rules/:id</a>
    <a class="nav-link" href="#rules-activate"><span class="nav-method PATCH">PATCH</span> /split-rules/:id/activate</a>
    <a class="nav-link" href="#rules-pause"><span class="nav-method PATCH">PATCH</span> /split-rules/:id/pause</a>
    <a class="nav-link" href="#rules-resume"><span class="nav-method PATCH">PATCH</span> /split-rules/:id/resume</a>
    <a class="nav-link" href="#rules-delete"><span class="nav-method DELETE">DEL</span> /split-rules/:id</a>
  </div>

  <div class="nav-group">
    <div class="nav-group-title">Splits & Webhooks</div>
    <a class="nav-link" href="#splits-preview"><span class="nav-method POST">POST</span> /splits/run-now/preview</a>
    <a class="nav-link" href="#splits-run"><span class="nav-method POST">POST</span> /splits/run-now</a>
    <a class="nav-link" href="#splits-history"><span class="nav-method GET">GET</span> /splits/history</a>
    <a class="nav-link" href="#splits-detail"><span class="nav-method GET">GET</span> /splits/:id</a>
    <a class="nav-link" href="#webhooks-pay"><span class="nav-method POST">POST</span> /webhooks/payments</a>
  </div>

  <div class="nav-group">
    <div class="nav-group-title">Milestone 4 (Roadmap)</div>
    <a class="nav-link" href="#roadmap-m4">History, Receipts & Admin</a>
  </div>
</aside>

<main>
  <section class="hero">
    <h2>PaySplit Backend API</h2>
    <p>
      An automated, rule-based salary distribution engine built with <strong>NestJS</strong>, <strong>TypeScript</strong>, <strong>PostgreSQL (Supabase)</strong>, and <strong>Prisma 8</strong>. When confirmed salary arrives in a user's dedicated virtual collection account, PaySplit executes active priority rules to allocate funds into purpose-based Wallets and external Beneficiaries—backed by a balanced double-entry ledger.
    </p>
    <div class="pill-row">
      <div class="pill"><strong>Base URL:</strong> [suspicious link removed]</div>
      <div class="pill"><strong>Money Unit:</strong> Integer Minor Units (kobo)</div>
      <div class="pill"><strong>Percentage Unit:</strong> Basis Points (1000 = 10%)</div>
      <div class="pill"><strong>Auth:</strong> Bearer JWT + KycApprovedGuard</div>
    </div>
    <div class="pill-row" style="margin-top: 12px;">
      <a class="pill" href="/docs">Interactive API</a>
      <a class="pill" href="/docs-json">OpenAPI JSON</a>
      <a class="pill" href="/health">System Health</a>
    </div>
  </section>

  <h3 class="section-title" id="architecture">Core Architecture & Business Rules</h3>
  <div class="grid-cards">
    <div class="info-card">
      <h4>1. Double-Entry Ledger</h4>
      <p>Every movement posts balanced <code>DEBIT</code> and <code>CREDIT</code> entries in <code>BigInt</code> kobo. Balances are derived from ledger entries, never mutated directly. Failed/reversed transfers create <code>REVERSAL</code> counter-entries.</p>
    </div>
    <div class="info-card">
      <h4>2. KYC Gating</h4>
      <p>Users can configure Wallets, Beneficiaries, and <code>DRAFT</code> rules after email verification, but <code>KycApprovedGuard</code> blocks salary account provisioning, rule activation, <code>Run Now</code>, and Wallet-to-Salary moves until KYC is <code>APPROVED</code>.</p>
    </div>
    <div class="info-card">
      <h4>3. Deterministic Priority Engine</h4>
      <p>Max <strong>one rule per destination</strong>. Active rules run in ascending priority (<code>1</code> highest to <code>10</code> lowest). Percentage rules always calculate from the <strong>original confirmed salary base</strong>. Underfunded rules are marked <code>SKIPPED_INSUFFICIENT_FUNDS</code> without partial fulfillment.</p>
    </div>
    <div class="info-card">
      <h4>4. Provider-Agnostic & Idempotent</h4>
      <p>Paystack (sandbox) and regional KYC providers sit behind clean ports (<code>PaymentProvider</code>, <code>VerificationProvider</code>). Duplicate webhooks and retries are neutralized via unique <code>idempotencyKey</code> and <code>sourceTransactionId</code> checks.</p>
    </div>
  </div>

  <h3 class="section-title" id="journey">Recommended End-to-End Integration Flow</h3>
  <div class="info-card" style="margin-bottom: 24px;">
    <p>
      <strong>1.</strong> <code>POST /auth/register</code> → <strong>2.</strong> <code>POST /auth/verify-email</code> → <strong>3.</strong> <code>POST /auth/login</code> (grab JWT) →
      <strong>4.</strong> <code>POST /kyc/start</code> &amp; <code>/kyc/liveness</code> (until <code>APPROVED</code>) → <strong>5.</strong> <code>POST /salary-account/provision</code> →
      <strong>6.</strong> Create <code>/wallets</code> &amp; <code>/beneficiaries</code> → <strong>7.</strong> Create <code>/split-rules</code> &amp; <code>PATCH /:id/activate</code> →
      <strong>8.</strong> Receive salary via Paystack webhook (auto-split) or trigger <code>POST /splits/run-now</code>.
    </p>
  </div>

  <!-- AUTHENTICATION -->
  <h3 class="section-title">Authentication & Profile</h3>

  <article class="endpoint" id="auth-register" data-search="register signup create account email password">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/auth/register</span>
      <span class="guard-tag public">Public</span>
    </div>
    <p class="ep-desc">Creates a new PaySplit user account and issues an email verification token.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> First step of onboarding. User submits name, email, and matching password. Cannot access profile/KYC setup until email is verified.</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (cURL)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>curl -X POST [suspicious link removed] \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Ada",
    "lastName": "Okafor",
    "email": "ada@example.com",
    "password": "StrongPassword123!",
    "confirmPassword": "StrongPassword123!"
  }'</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (201 Created)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "message": "Registration successful. Please verify your email.",
  "userId": "c7a1f3b2-...",
  "email": "ada@example.com"
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="auth-verify" data-search="verify email token otp onboarding">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/auth/verify-email</span>
      <span class="guard-tag public">Public</span>
    </div>
    <p class="ep-desc">Validates the unexpired email verification token and marks the user's email as verified.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Unlocks login, dashboard access, and configuration of Wallets, Beneficiaries, and Draft Split Rules.</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (JSON)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "email": "ada@example.com",
  "token": "6-digit-or-uuid-token"
}</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (200 OK)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "verified": true,
  "nextStep": "PROFILE_AND_KYC_SETUP"
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="auth-login" data-search="login signin jwt token session">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/auth/login</span>
      <span class="guard-tag public">Public</span>
    </div>
    <p class="ep-desc">Authenticates verified users and returns a signed JWT access token.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Obtain the <code>accessToken</code> required in <code>Authorization: Bearer &lt;token&gt;</code> for all protected endpoints.</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (cURL)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>curl -X POST [suspicious link removed] \
  -H "Content-Type: application/json" \
  -d '{ "email": "ada@example.com", "password": "StrongPassword123!" }'</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (200 OK)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "c7a1f3b2-...",
    "email": "ada@example.com",
    "kycStatus": "NOT_STARTED"
  }
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="auth-me" data-search="profile me current user onboarding status">
    <div class="ep-header">
      <span class="badge GET">GET</span>
      <span class="ep-path">/api/v1/auth/me</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Returns the authenticated user's profile, country, phone, email verification, and KYC status.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Frontend/mobile apps call this on app launch to determine which onboarding prompt or restricted-action banner to show.</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (cURL)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>curl [suspicious link removed] \
  -H "Authorization: Bearer $TOKEN"</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (200 OK)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "id": "c7a1f3b2-...",
  "firstName": "Ada",
  "lastName": "Okafor",
  "country": "NG",
  "emailVerified": true,
  "kycStatus": "APPROVED"
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="auth-forgot" data-search="forgot password reset email">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/auth/forgot-password</span>
      <span class="guard-tag public">Public</span>
    </div>
    <p class="ep-desc">Initiates password reset by generating an expiring reset token for the user's email.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Account recovery when a user forgets their password. Returns a generic success message to prevent email enumeration.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "email": "ada@example.com" }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "message": "If an account exists, reset instructions were sent." }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="auth-reset" data-search="reset password token">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/auth/reset-password</span>
      <span class="guard-tag public">Public</span>
    </div>
    <p class="ep-desc">Consumes a valid password-reset token and updates the user's hashed password.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Completes password recovery and invalidates the single-use reset token.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "token": "reset-token", "newPassword": "NewStrongPassword123!" }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "message": "Password updated successfully." }</pre></div>
    </div>
  </article>

  <!-- KYC -->
  <h3 class="section-title">KYC & Financial Eligibility</h3>

  <article class="endpoint" id="kyc-start" data-search="kyc bvn nin nigeria international identity verification">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/kyc/start</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Submits country, phone number, and regional identity credentials (BVN or NIN for Nigeria; configured fields for international).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Routes verification to the regional <code>VerificationProvider</code> adapter. Users in Nigeria provide either BVN or NIN (not both required initially).</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (JSON)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "country": "NG",
  "phoneNumber": "+2348012345678",
  "idType": "BVN",
  "idNumber": "22233344455"
}</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (200 OK)</span></div>
        <pre>{
  "status": "IN_PROGRESS",
  "nextStep": "COMPLETE_LIVENESS"
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="kyc-liveness" data-search="kyc liveness selfie verification approved">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/kyc/liveness</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Submits liveness/selfie verification payload to complete regional KYC.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Common liveness stage required before overall KYC status can transition to <code>APPROVED</code> and unlock <code>KycApprovedGuard</code> endpoints.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "selfieImageUrl": "https://..." }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "status": "APPROVED", "eligibleForFinancialActions": true }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="kyc-status" data-search="kyc status check eligibility">
    <div class="ep-header">
      <span class="badge GET">GET</span>
      <span class="ep-path">/api/v1/kyc/status</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Returns normalized KYC status (<code>NOT_STARTED</code>, <code>IN_PROGRESS</code>, <code>PENDING_REVIEW</code>, <code>ACTION_REQUIRED</code>, <code>APPROVED</code>, <code>REJECTED</code>, <code>REVERIFICATION_REQUIRED</code>) and clear next-step guidance.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Poll or display verification progress and masked identity summary on the dashboard/settings screen.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "status": "APPROVED", "maskedId": "*******4455", "nextStep": null }</pre></div>
    </div>
  </article>

  <!-- SALARY ACCOUNT -->
  <h3 class="section-title">Salary Account</h3>

  <article class="endpoint" id="salary-provision" data-search="salary account provision dedicated virtual account dva paystack">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/salary-account/provision</span>
      <span class="guard-tag kyc">JwtAuthGuard + KycApprovedGuard</span>
    </div>
    <p class="ep-desc">Provisions a dedicated virtual collection account via Paystack for receiving the user's monthly salary.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Called once KYC is <code>APPROVED</code> so the user gets a bank account number to share with their employer or payroll team.</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (cURL)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>curl -X POST [suspicious link removed] \
  -H "Authorization: Bearer $TOKEN"</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (201 Created)</span></div>
        <pre>{
  "provisioned": true,
  "provider": "PAYSTACK",
  "accountName": "Ada Okafor",
  "accountNumber": "9912345678",
  "bankName": "Wema Bank (Paystack Test)",
  "currency": "NGN",
  "availableBalanceMinor": 0
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="salary-get" data-search="salary account details balance expected date">
    <div class="ep-header">
      <span class="badge GET">GET</span>
      <span class="ep-path">/api/v1/salary-account</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Retrieves the user's dedicated salary account details, ledger-derived available balance, pending outgoing balance, and next expected salary date.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Populates the Dashboard salary card and "Copy Account Details" modal.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block">
        <div class="code-head"><span>Response (200 OK)</span></div>
        <pre>{
  "provisioned": true,
  "accountNumber": "9912345678",
  "bankName": "Wema Bank (Paystack Test)",
  "availableBalanceMinor": 15000000,
  "pendingOutgoingMinor": 0,
  "expectedSalaryDay": 25,
  "nextExpectedSalaryDate": "2026-12-25"
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="salary-date" data-search="expected salary date day 1 31">
    <div class="ep-header">
      <span class="badge PATCH">PATCH</span>
      <span class="ep-path">/api/v1/salary-account/expected-date</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Sets or updates the expected monthly salary day (<code>1..31</code>). Shorter months automatically clamp to the last calendar day (e.g., 31 → Feb 28/29).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Informational estimate displayed on Dashboard & Splits. Never triggers a split by itself—splits only execute on confirmed salary funds.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "expectedSalaryDay": 25 }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "expectedSalaryDay": 25, "nextExpectedSalaryDate": "2026-12-25" }</pre></div>
    </div>
  </article>

  <!-- WALLETS -->
  <h3 class="section-title">Wallets (Internal Savings & Goal Destinations)</h3>

  <article class="endpoint" id="wallets-create" data-search="create wallet category target amount">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/wallets</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Creates a categorized internal Wallet starting at <code>0</code> balance. Supported categories: <code>SAVINGS</code>, <code>EMERGENCY</code>, <code>RENT</code>, <code>BILLS</code>, <code>EDUCATION</code>, <code>TRAVEL</code>, <code>INVESTMENT</code>, <code>OTHER</code>.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Allowed even before KYC approval so users can plan goals. Optional <code>targetAmountMinor</code> is informational and never locks funds.</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (JSON)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "name": "House Rent",
  "category": "RENT",
  "targetAmountMinor": 150000000,
  "description": "Annual apartment rent"
}</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (201 Created)</span></div>
        <pre>{
  "id": "wal-9f8e...",
  "name": "House Rent",
  "category": "RENT",
  "availableBalanceMinor": 0,
  "targetAmountMinor": 150000000
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="wallets-list" data-search="list wallets balances target progress">
    <div class="ep-header">
      <span class="badge GET">GET</span>
      <span class="ep-path">/api/v1/wallets</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Lists all user Wallets with ledger-derived balances, pending debits, and target progress percentage.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Renders the Wallets overview and destination picker when creating a Split Rule.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>[{ "id": "wal-9f8e...", "name": "House Rent", "availableBalanceMinor": 30000000, "targetProgressPercent": 20 }]</pre></div>
    </div>
  </article>

  <article class="endpoint" id="wallets-one" data-search="wallet detail activity">
    <div class="ep-header">
      <span class="badge GET">GET</span>
      <span class="ep-path">/api/v1/wallets/:id</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Returns detailed Wallet totals (available, total allocated, total moved to salary) and the last 10 ledger activities.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Powers the Wallet detail page, showing target progress and recent inflows/outflows.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "wal-9f8e", "availableBalanceMinor": 30000000, "totalAllocatedMinor": 30000000, "recentActivity": [] }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="wallets-update" data-search="update wallet edit target">
    <div class="ep-header">
      <span class="badge PATCH">PATCH</span>
      <span class="ep-path">/api/v1/wallets/:id</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Updates Wallet name, category, description, or target amount (pass <code>null</code> to remove the target).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Adjusting a savings target or renaming a Wallet without affecting its ledger balance or linked Split Rule.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "targetAmountMinor": 200000000 }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "wal-9f8e", "targetAmountMinor": 200000000, "targetProgressPercent": 15 }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="wallets-delete" data-search="delete wallet balance guard">
    <div class="ep-header">
      <span class="badge DELETE">DELETE</span>
      <span class="ep-path">/api/v1/wallets/:id</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Deletes a Wallet. Blocked with <code>400 Bad Request</code> if balance &gt; 0 or pending transactions exist.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Clean up unused Wallets; forces users to move funds back to their Salary Account before deleting.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl -X DELETE [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "deleted": true, "id": "wal-9f8e" }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="wallets-move" data-search="move to salary wallet internal transfer idempotency">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/wallets/:id/move-to-salary</span>
      <span class="guard-tag kyc">JwtAuthGuard + KycApprovedGuard</span>
    </div>
    <p class="ep-desc">Moves eligible funds from a Wallet back to the user's Salary Account as an internal double-entry movement (zero fee, idempotent).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> User needs cash they previously saved in a Wallet. Rejects amounts exceeding available Wallet balance.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "amountMinor": 5000000, "idempotencyKey": "move-2026-12-12-01" }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (201 Created)</span></div><pre>{ "reference": "W2S-...", "status": "SUCCESS", "amountMinor": 5000000, "feeMinor": 0 }</pre></div>
    </div>
  </article>

  <!-- BENEFICIARIES -->
  <h3 class="section-title">Beneficiaries (External Bank Recipients)</h3>

  <article class="endpoint" id="ben-banks" data-search="list banks nigeria paystack">
    <div class="ep-header">
      <span class="badge GET">GET</span>
      <span class="ep-path">/api/v1/beneficiaries/banks</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Fetches supported Nigerian banks and bank codes from Paystack.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Populates the bank dropdown in the Add/Edit Beneficiary form.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>[{ "name": "Guaranty Trust Bank", "code": "058" }, { "name": "Access Bank", "code": "044" }]</pre></div>
    </div>
  </article>

  <article class="endpoint" id="ben-resolve" data-search="resolve account number bank nuban lookup">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/beneficiaries/resolve-account</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Resolves a 10-digit NUBAN account number + bank code via Paystack to confirm the legal account name.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Lets the user verify the recipient's account name before saving a Beneficiary.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "accountNumber": "0123456789", "bankCode": "058" }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "accountNumber": "0123456789", "accountName": "NGOZI OKAFOR", "bankCode": "058" }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="ben-create" data-search="create beneficiary recipient family">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/beneficiaries</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Resolves account name, registers a Paystack transfer recipient, and saves the Beneficiary (categories: <code>FAMILY</code>, <code>PERSONAL</code>, <code>RENT</code>, <code>UTILITIES</code>, <code>EDUCATION</code>, <code>BILLS</code>, <code>OTHER</code>).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Saves an external recipient for future split rules. Does not initiate any transfer; returns masked account number.</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (JSON)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "name": "Mom",
  "category": "FAMILY",
  "bankName": "Guaranty Trust Bank",
  "bankCode": "058",
  "accountNumber": "0123456789",
  "narration": "Monthly upkeep"
}</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (201 Created)</span></div>
        <pre>{
  "id": "ben-4b1a...",
  "name": "Mom",
  "category": "FAMILY",
  "maskedAccountNumber": "******6789",
  "accountName": "NGOZI OKAFOR"
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="ben-list" data-search="list beneficiaries masked">
    <div class="ep-header"><span class="badge GET">GET</span><span class="ep-path">/api/v1/beneficiaries</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Lists active (non-deleted) Beneficiaries with masked account numbers.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Renders the Beneficiaries list and destination selector for Split Rules.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>[{ "id": "ben-4b1a...", "name": "Mom", "maskedAccountNumber": "******6789" }]</pre></div>
    </div>
  </article>

  <article class="endpoint" id="ben-one" data-search="beneficiary detail">
    <div class="ep-header"><span class="badge GET">GET</span><span class="ep-path">/api/v1/beneficiaries/:id</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Returns details for a single Beneficiary with masked account number.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Displays Beneficiary profile, narration, and actions to create/reconfigure its split rule.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "ben-4b1a", "name": "Mom", "bankName": "Guaranty Trust Bank", "maskedAccountNumber": "******6789" }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="ben-update" data-search="update beneficiary revalidate">
    <div class="ep-header"><span class="badge PATCH">PATCH</span><span class="ep-path">/api/v1/beneficiaries/:id</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Updates Beneficiary metadata. If <code>bankCode</code> or <code>accountNumber</code> changes, automatically re-resolves the account and updates the Paystack recipient code.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Safely update a recipient's bank details without breaking historical ledger records.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "narration": "Updated monthly support" }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "ben-4b1a", "narration": "Updated monthly support" }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="ben-delete" data-search="delete beneficiary soft delete">
    <div class="ep-header"><span class="badge DELETE">DELETE</span><span class="ep-path">/api/v1/beneficiaries/:id</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Soft-deletes a Beneficiary (<code>isDeleted = true</code>) so past split executions and ledger history remain intact.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Remove a recipient from active lists while preserving auditability of past payouts.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl -X DELETE [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "deleted": true, "id": "ben-4b1a" }</pre></div>
    </div>
  </article>

  <!-- SPLIT RULES -->
  <h3 class="section-title">Split Rules</h3>

  <article class="endpoint" id="rules-create" data-search="create split rule fixed percentage priority">
    <div class="ep-header">
      <span class="badge POST">POST</span>
      <span class="ep-path">/api/v1/split-rules</span>
      <span class="guard-tag">JwtAuthGuard</span>
    </div>
    <p class="ep-desc">Creates a split rule in <code>DRAFT</code> status. Enforces <strong>one rule per destination</strong> (returns <code>409 Conflict</code> if the Wallet or Beneficiary already has a rule). Priority is <code>1</code> (highest) to <code>10</code> (lowest).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Configure how salary should be routed. Use kobo for <code>FIXED</code> (e.g., <code>10000000</code> = ₦100,000) or basis points for <code>PERCENTAGE</code> (e.g., <code>1500</code> = 15%).</div>
    <div class="code-grid">
      <div class="code-block">
        <div class="code-head"><span>Request (JSON)</span><button class="copy-btn" onclick="copyCode(this)">Copy</button></div>
        <pre>{
  "name": "Rent Allocation",
  "destinationType": "WALLET",
  "destinationId": "wal-9f8e...",
  "allocationMethod": "PERCENTAGE",
  "allocationValue": 2000,
  "priority": 1
}</pre>
      </div>
      <div class="code-block">
        <div class="code-head"><span>Response (201 Created)</span></div>
        <pre>{
  "id": "rule-7c2d...",
  "name": "Rent Allocation",
  "allocationMethod": "PERCENTAGE",
  "allocationValue": 2000,
  "priority": 1,
  "status": "DRAFT"
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="rules-list" data-search="list split rules priority filter status">
    <div class="ep-header"><span class="badge GET">GET</span><span class="ep-path">/api/v1/split-rules?status=ACTIVE</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Lists user split rules sorted by ascending priority (tie-breaker: earlier <code>createdAt</code>). Optional <code>status</code> filter (<code>DRAFT</code>, <code>ACTIVE</code>, <code>PAUSED</code>).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Displays the ordered execution plan on the Split Rules screen.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>[{ "id": "rule-7c2d...", "priority": 1, "status": "ACTIVE", "allocationValue": 2000 }]</pre></div>
    </div>
  </article>

  <article class="endpoint" id="rules-one" data-search="split rule detail">
    <div class="ep-header"><span class="badge GET">GET</span><span class="ep-path">/api/v1/split-rules/:id</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Fetches a single split rule configuration.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Opens the rule review/reconfiguration screen.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "rule-7c2d", "name": "Rent Allocation", "priority": 1, "status": "ACTIVE" }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="rules-update" data-search="update split rule edit allocation priority">
    <div class="ep-header"><span class="badge PATCH">PATCH</span><span class="ep-path">/api/v1/split-rules/:id</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Updates rule name, allocation method/value, or priority (1..10).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Reconfigure an existing destination's rule from its detail view without creating a duplicate rule.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "allocationValue": 2500, "priority": 2 }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "rule-7c2d", "allocationValue": 2500, "priority": 2 }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="rules-activate" data-search="activate split rule kyc">
    <div class="ep-header"><span class="badge PATCH">PATCH</span><span class="ep-path">/api/v1/split-rules/:id/activate</span><span class="guard-tag kyc">JwtAuthGuard + KycApprovedGuard</span></div>
    <p class="ep-desc">Promotes a <code>DRAFT</code> rule to <code>ACTIVE</code> so it participates in automatic and manual splits.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Explicit user confirmation step after reviewing a rule; blocked until KYC is <code>APPROVED</code>.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl -X PATCH [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "rule-7c2d", "status": "ACTIVE" }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="rules-pause" data-search="pause split rule">
    <div class="ep-header"><span class="badge PATCH">PATCH</span><span class="ep-path">/api/v1/split-rules/:id/pause</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Pauses an <code>ACTIVE</code> rule so future splits skip it.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Temporarily skip an allocation for the next pay cycle without deleting the rule.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl -X PATCH [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "rule-7c2d", "status": "PAUSED" }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="rules-resume" data-search="resume split rule kyc">
    <div class="ep-header"><span class="badge PATCH">PATCH</span><span class="ep-path">/api/v1/split-rules/:id/resume</span><span class="guard-tag kyc">JwtAuthGuard + KycApprovedGuard</span></div>
    <p class="ep-desc">Resumes a <code>PAUSED</code> rule back to <code>ACTIVE</code>.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Re-enable a paused rule (still requires active KYC eligibility).</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl -X PATCH [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "rule-7c2d", "status": "ACTIVE" }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="rules-delete" data-search="delete split rule">
    <div class="ep-header"><span class="badge DELETE">DELETE</span><span class="ep-path">/api/v1/split-rules/:id</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Soft-deletes a split rule and clears its destination link so a new rule can be created later while keeping execution history intact.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Permanently remove an instruction without erasing past split records.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl -X DELETE [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "deleted": true, "id": "rule-7c2d" }</pre></div>
    </div>
  </article>

  <!-- SPLITS & WEBHOOKS -->
  <h3 class="section-title">Split Execution & Webhooks</h3>

  <article class="endpoint" id="splits-preview" data-search="preview run now manual split dry run">
    <div class="ep-header"><span class="badge POST">POST</span><span class="ep-path">/api/v1/splits/run-now/preview</span><span class="guard-tag kyc">JwtAuthGuard + KycApprovedGuard</span></div>
    <p class="ep-desc">Dry-runs active rules against currently available unallocated salary funds without moving money.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Shows the user which rules will execute, which will be skipped for insufficient funds, and the expected remainder before confirming <code>Run Now</code>.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl -X POST [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block">
        <div class="code-head"><span>Response (200 OK)</span></div>
        <pre>{
  "availableSalaryMinor": 60000000,
  "expectedRemainingMinor": 19000000,
  "items": [
    { "ruleName": "Tithe", "requestedAmountMinor": 6000000, "willExecute": true }
  ]
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="splits-run" data-search="run now execute split manual idempotency">
    <div class="ep-header"><span class="badge POST">POST</span><span class="ep-path">/api/v1/splits/run-now</span><span class="guard-tag kyc">JwtAuthGuard + KycApprovedGuard</span></div>
    <p class="ep-desc">Executes active split rules against available unallocated salary funds. Supports <code>idempotencyKey</code> to prevent double execution.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Manual trigger when a user adds/activates rules after salary has already landed, or wants to split remaining unallocated salary.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (JSON)</span></div><pre>{ "idempotencyKey": "run-now-2026-12-12-001" }</pre></div>
      <div class="code-block">
        <div class="code-head"><span>Response (201 Created)</span></div>
        <pre>{
  "id": "exec-101",
  "reference": "SPL-...",
  "triggerType": "MANUAL",
  "salaryAmountMinor": 60000000,
  "allocatedWalletsMinor": 20000000,
  "transferredOutMinor": 21000000,
  "remainingSalaryMinor": 19000000,
  "status": "SUCCESS",
  "items": []
}</pre>
      </div>
    </div>
  </article>

  <article class="endpoint" id="splits-history" data-search="split history executions">
    <div class="ep-header"><span class="badge GET">GET</span><span class="ep-path">/api/v1/splits/history</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Lists all past automatic and manual split executions in reverse chronological order.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Renders the Split History table showing salary used, wallet allocations, beneficiary payouts, remainder, and overall status.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>[{ "id": "exec-101", "triggerType": "AUTOMATIC", "status": "PARTIALLY_COMPLETED" }]</pre></div>
    </div>
  </article>

  <article class="endpoint" id="splits-detail" data-search="split execution detail breakdown skipped">
    <div class="ep-header"><span class="badge GET">GET</span><span class="ep-path">/api/v1/splits/:id</span><span class="guard-tag">JwtAuthGuard</span></div>
    <p class="ep-desc">Returns the full per-rule item breakdown for a specific split execution, including requested vs. actual amounts and skip/failure reasons.</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Lets users inspect exactly why a rule succeeded, is pending transfer confirmation, or was skipped for insufficient funds.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Request (cURL)</span></div><pre>curl [suspicious link removed] -H "Authorization: Bearer $TOKEN"</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "id": "exec-101", "items": [{ "ruleName": "Rent", "status": "SKIPPED_INSUFFICIENT_FUNDS", "reason": "..." }] }</pre></div>
    </div>
  </article>

  <article class="endpoint" id="webhooks-pay" data-search="webhook paystack charge.success transfer.success transfer.failed reversal">
    <div class="ep-header"><span class="badge POST">POST</span><span class="ep-path">/api/v1/webhooks/payments</span><span class="guard-tag public">HMAC-SHA512 Verified</span></div>
    <p class="ep-desc">Receives signed Paystack webhooks (<code>x-paystack-signature</code>). On <code>charge.success</code>, credits the user's Salary Account and triggers automatic split execution. Reconciles <code>transfer.success</code>, <code>transfer.failed</code>, and <code>transfer.reversed</code> (posting <code>REVERSAL</code> ledger counter-entries).</p>
    <div class="ep-usecase"><strong>Use Case:</strong> Provider-driven event endpoint ensuring automatic splits and async Beneficiary payout statuses stay accurate without duplicate runs.</div>
    <div class="code-grid">
      <div class="code-block"><div class="code-head"><span>Paystack Event Payload</span></div><pre>{ "event": "charge.success", "data": { "reference": "PAY-123", "amount": 60000000, "customer": { "email": "ada@example.com" } } }</pre></div>
      <div class="code-block"><div class="code-head"><span>Response (200 OK)</span></div><pre>{ "received": true, "processed": "PAY_IN_SUCCESS" }</pre></div>
    </div>
  </article>

  <!-- MILESTONE 4 ROADMAP -->
  <h3 class="section-title" id="roadmap-m4">
    Milestone 4 — Planned Routes
    <span class="upcoming-badge">In Progress</span>
  </h3>
  <div class="grid-cards">
    <div class="info-card">
      <h4>Ledger History & Receipts</h4>
      <p>Paginated/filterable <code>GET /api/v1/transactions</code>, transaction detail views, and downloadable CSV/PDF statements &amp; receipts.</p>
    </div>
    <div class="info-card">
      <h4>Transactional Emails</h4>
      <p>Automated email alerts for welcome/verification, KYC status, salary received, disbursement receipts, and failed transfers.</p>
    </div>
    <div class="info-card">
      <h4>Admin Operations (<code>/api/v1/admin/*</code>)</h4>
      <p>Separate admin auth, platform metrics, user/transaction inspection, and eligible-user <strong>Test Salary Pay-In</strong> trigger.</p>
    </div>
  </div>
</main>

<script>
  function filterRoutes() {
    const q = document.getElementById('searchInput').value.trim().toLowerCase();
    document.querySelectorAll('.endpoint').forEach((card) => {
      const text = (card.innerText + ' ' + (card.dataset.search || '')).toLowerCase();
      card.style.display = text.includes(q) ? 'block' : 'none';
    });
  }

  function copyCode(btn) {
    const pre = btn.closest('.code-block').querySelector('pre');
    navigator.clipboard.writeText(pre.innerText).then(() => {
      const orig = btn.innerText;
      btn.innerText = 'Copied!';
      setTimeout(() => (btn.innerText = orig), 1400);
    });
  }
</script>
</body>
</html>`;
  }
}