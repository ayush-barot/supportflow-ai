# SupportFlow AI

A deployed customer-support portfolio MVP built with Python, FastAPI, React, TypeScript, PostgreSQL, SQLAlchemy, JWT and Docker.

**Live demo:** https://supportflow-ai-0mn0.onrender.com/  
**API documentation:** https://supportflow-ai-0mn0.onrender.com/docs  
**Public FAQ widget:** https://supportflow-ai-0mn0.onrender.com/widget/demo

The demo runs on Render with a Neon PostgreSQL database. Free hosting may take a minute or longer to wake up. Use fictional information only. Do not use real customer data or reuse passwords.

## Application Screenshots

### Admin Dashboard

Overview of customer activity, support tickets and ticket resolution metrics.

![SupportFlow AI admin dashboard](docs/SupportFlow_01_Admin_Dashboard.png)

### Chatbot Conversations

Knowledge-base answers and escalation to human support for unmatched questions.

![SupportFlow AI chatbot conversations](docs/SupportFlow_02_Chatbot_Conversations.png)

### Resolved Support Ticket

Example of a high-priority demo ticket with customer follow-up, support replies and resolution.

![SupportFlow AI resolved ticket](docs/SupportFlow_03_Resolved_Ticket.png)

## Try the demo

1. Create a customer account using an email and a unique demo password (at least eight characters). A Gmail username alone is supported in the latest tested source; other email domains require the full address.
2. Open Conversations and ask “What is your refund policy?” to see a knowledge-base response.
3. Ask an unsupported question to create a support ticket automatically.
4. Open Support tickets to follow the request and send a follow-up.
5. The private administrator account can prioritize, reply to and resolve tickets, manage published FAQs and view aggregate statistics. Admin credentials are not public; only an authorized demo operator should access this role.

## Verification status

Manual live demonstration on December 8, 2026, verified customer login, dashboard, FAQ answers, automatic escalation, ticket follow-up, admin login, priority and status changes, resolution, customer visibility of replies, updated analytics, and a newly published FAQ answered by the public widget. These are functional demo checks, not a production security audit.

Latest verified Gmail shorthand CI: https://github.com/ayush-barot/supportflow-ai/actions/runs/48081146016 (passed; live deployment of that change still needs confirmation). CI also covers API workflows, PostgreSQL migrations, workspace isolation, container smoke checks and Chromium browser workflows. The live demo uses FAQ retrieval, not live generative AI. Optional OpenAI integration is implemented and tested with mocked provider responses; real provider use requires an authorized API key and separate verification.

## Run locally
Python 3.11+. Install dependencies with `pip install -r requirements.txt`, then run `uvicorn main:app --reload`. Once the local server is running, open `http://localhost:8000` for the application or `http://localhost:8000/docs` for API documentation. These local addresses only work on your own computer; visitors should use the public live demo linked above. Export environment variables using your shell; .env.example is a reference, not automatically loaded.

Set ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters) before startup for admin access. Set a stable random JWT_SECRET for durable sessions. SQLite is the default; DATABASE_URL can configure PostgreSQL. Set OPENAI_API_KEY for optional generative AI. Without a key, answers use explicitly labeled FAQ retrieval. Never commit credentials.

## Development status
Multi-workspace prototype: customer authentication, FAQ retrieval, conversation history, tickets, admin dashboard and analytics. Sample FAQ content is fictional. SQLite workflow tests are included. PostgreSQL integration and workspace isolation have passed CI in earlier revisions. Live OpenAI and production readiness require separate verification. Basic rate limiting and security headers are implemented; application-level workspace scoping is implemented. Not ready for real customer data.

Developed with AI assistance; review and understand the implementation before presenting it.

## PWA foundation
The responsive web interface includes a manifest, app icon, root-scoped service worker, and offline fallback page. Installability depends on browser support and HTTPS (localhost also works). Authentication and customer APIs require connectivity and are not cached by the service worker. Actual installation and offline behavior still require browser verification. The React frontend is built into static/web; the plain JavaScript interface remains a fallback if it is not built.

## React frontend
Install Node.js 22, then run `cd frontend`, `npm install`, `npm run build`, and return to the repository root before launching Uvicorn. Docker builds the frontend automatically. CI type-checks and builds the frontend before running API tests. The new dashboard has navigation, conversation bubbles, ticket management, FAQ creation and publication, and a ticket resolution chart. Customer overview counts reflect the most recent records returned by the API. Chromium end-to-end tests are included in CI.

## Live chat streaming
The authenticated POST /chat/stream endpoint emits JSON events over SSE (start, delta, reset, done, error). React consumes the response with Fetch and displays incoming text. With a configured OpenAI key, upstream tokens are forwarded as they arrive; without a key, FAQ answers are returned directly. An interrupted upstream stream resets partial text and returns a labeled FAQ fallback. Unknown questions create a support ticket. Completed answers are persisted before the done event. Tests mock provider success and failure; live OpenAI and browser streaming still need verification. The legacy POST /chat endpoint remains available. Up to four recent turns from the authenticated account are supplied to the model as bounded, untrusted conversation context when the current question matches an FAQ. Retrieval remains based on the current question; an unmatched follow-up still escalates. Live provider verification remains pending.

## PostgreSQL and Docker Compose
Copy .env.example to .env, set POSTGRES_PASSWORD to a long random URL-safe value, and set JWT_SECRET to a random string of at least 32 characters. Set administrator credentials if needed. Run `docker compose up --build` and open `http://localhost:8000` on your own computer. PostgreSQL is private to the Compose network and data is persisted in the postgres_data volume. Do not run `docker compose down -v` unless you intend to delete the database. The web port is bound to localhost; a public deployment needs HTTPS and hosting configuration.

Alembic runs at startup when RUN_MIGRATIONS=1; otherwise the prototype uses create_all. The baseline supports a fresh database or adoption of the original matching prototype schema; back up and inspect existing databases first. Destructive baseline downgrade is disabled. Run `alembic upgrade head` with DATABASE_URL exported for manual migrations. CI now includes a disposable PostgreSQL 16 service and tests schema migration, indexes, login, chat/tickets and persistence after application restart. Never point TEST_POSTGRES_URL at a real customer database. Docker runtime and PostgreSQL CI results must be verified before claiming deployment readiness.

## Security foundation
Process-local IP throttling limits login, registration, chat and ticket creation requests per 60-second window. It is bounded in memory and resets on restart; a shared limiter and trusted proxy configuration are required for distributed production deployment. The app uses the ASGI client address rather than directly trusting arbitrary forwarded headers. Security headers include no-store for dynamic responses, anti-framing, MIME-sniffing protection, referrer restrictions and HSTS on production HTTPS requests. Unknown-account login attempts perform password hashing as well. These controls are not a security audit; public exposure, abuse controls, CSP, account recovery, tenant isolation and live AI spending limits still need review.

## Business workspaces
Create a business using a unique workspace slug, name, email and password (12 characters minimum). The owner is administrator only within that workspace. Customers register with its slug. Accounts currently require globally unique emails; one account belongs to one workspace. Existing data migrates to the demo workspace, and the configured demo admin is restored at startup. Enable RUN_MIGRATIONS=1 when upgrading an existing database; back it up first. FAQs and retrieval are scoped to the authenticated workspace, tickets and analytics join through account ownership, and cross-workspace ticket updates are denied. SQLite legacy migrations retain nullable ownership columns for compatibility; PostgreSQL enforces non-null ownership. Application-level isolation is not database row-level security. Business creation is open in this prototype, without email verification or invitation controls. CI includes cross-workspace tests for both SQLite and PostgreSQL. Public demo deployment is complete; security review remains pending.

## Website chatbot
Administrators can explicitly publish FAQs from the knowledge base and copy the widget script from the dashboard. All existing FAQs remain private by default. Public visitors receive only matching published FAQ answers, without accessing accounts, tickets, private FAQs or AI provider credentials. Unknown queries link to the authenticated portal rather than creating anonymous tickets. The iframe is isolated from the host website; embedding requires the hosting site's CSP to allow the script and frame. Public widget traffic has its own IP throttle. The public widget is FAQ-only, not generative AI. The widget was tested in Chromium CI and the public widget page was manually exercised on the live demo; third-party site embedding still needs live verification. Upgrade existing databases with RUN_MIGRATIONS=1.

## Automatic updates and browser verification
The signed-in React dashboard polls conversation history, tickets and administrator metrics every eight seconds while the tab is visible and no foreground operation is running. Polling is cancelled on logout or foreground operations, and failures show a retry status. This is polling, not server push. The chat scrolls to its newest content. CI now runs a Chromium Playwright workflow against a disposable SQLite server, covering customer registration, FAQ chat, escalation, administrator resolution, automatic customer updates, published widget answers and mobile viewport overflow. To run it after building the frontend, install pytest-playwright and Chromium with `python -m playwright install chromium`, then execute `python -m pytest -q browser_tests --browser chromium`. Live AI, cross-browser compatibility and PWA installation remain separate verification tasks.

## Documentation and deployment
- [Architecture and API map](docs/architecture.md)
- [Railway deployment and release checklist](docs/deployment.md)
- [Interview preparation](docs/interview.md)

The Railway configuration uses the existing Docker image and /health endpoint. The container runs as a non-root user and accepts the hosting PORT environment variable. Set database and authentication secrets in the hosting dashboard. No public service is provisioned by committing this configuration.

## Operational ticket workflow
Support owners can prioritize tickets, move them through open / in progress / resolved, filter the queue, and exchange persistent messages with customers. A customer follow-up reopens a resolved ticket. Thread access uses the same business and customer ownership checks as tickets. Existing replies are preserved; only new replies are recorded as thread events. This is an owner-operated support inbox, not yet a multi-agent assignment system. Upgrade using RUN_MIGRATIONS=1. The thread is loaded on demand and automatically refreshed while selected in the ticket page; the ticket list retains automatic polling.

## Messenger experience
The signed-in chat now includes workspace branding, FAQ suggestions, keyboard sending, a streaming preparation state, visible error recovery guidance and direct ticket navigation. The public widget offers only published FAQ suggestions, a loading state, and an authenticated support portal link for escalation. No anonymous ticket creation or actual order tracking is implied by this UI. The public widget remains FAQ-based; live AI requires an authorized API key.

## Simplified sign-in
The main website now uses email and password only. Existing accounts are resolved by globally unique email; their existing workspace and role are preserved. New accounts join the demo workspace by default, or the workspace provided in a support portal link. Explicit workspace login remains supported for API clients. Business creation remains available through the API; it is no longer part of the login form. No database migration is required.
