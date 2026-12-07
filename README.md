# SupportFlow AI

AI-assisted customer support application under active development. FastAPI, SQLAlchemy, JWT, optional OpenAI and a same-origin React/TypeScript dashboard (with a plain JavaScript fallback).

## Run locally
Python 3.11+. Install dependencies with `pip install -r requirements.txt`, then run `uvicorn main:app --reload`. Open http://localhost:8000 or /docs. Export environment variables using your shell; .env.example is a reference, not automatically loaded.

Set ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters) before startup for admin access. Set a stable random JWT_SECRET for durable sessions. SQLite is the default; DATABASE_URL can configure PostgreSQL. Set OPENAI_API_KEY for optional generative AI. Without a key, answers use explicitly labeled FAQ retrieval. Never commit credentials.

## Development status
Initial single-business prototype: customer authentication, FAQ retrieval, conversation history, tickets, admin dashboard and analytics. Sample FAQ content is fictional. SQLite workflow tests are included. Live OpenAI, PostgreSQL, browser testing and production deployment remain unverified. Migrations, rate limiting and multi-tenant isolation are planned, not implemented. Not ready for real customer data.

Developed with AI assistance; review and understand the implementation before presenting it.

## PWA foundation
The responsive web interface includes a manifest, app icon, root-scoped service worker, and offline fallback page. Installability depends on browser support and HTTPS (localhost also works). Authentication and customer APIs require connectivity and are not cached by the service worker. Actual installation and offline behavior still require browser verification. The React frontend is built into static/web; the plain JavaScript interface remains a fallback if it is not built.

## React frontend
Install Node.js 22, then run `cd frontend`, `npm install`, `npm run build`, and return to the repository root before launching Uvicorn. Docker builds the frontend automatically. CI type-checks and builds the frontend before running API tests. The new dashboard has navigation, conversation bubbles, ticket management, FAQ editing, and a ticket resolution chart. Customer overview counts reflect the most recent records returned by the API. Browser end-to-end testing is still pending.

## Live chat streaming
The authenticated POST /chat/stream endpoint emits JSON events over SSE (start, delta, reset, done, error). React consumes the response with Fetch and displays incoming text. With a configured OpenAI key, upstream tokens are forwarded as they arrive; without a key, FAQ answers are returned directly. An interrupted upstream stream resets partial text and returns a labeled FAQ fallback. Unknown questions create a support ticket. Completed answers are persisted before the done event. Tests mock provider success and failure; live OpenAI and browser streaming still need verification. The legacy POST /chat endpoint remains available. No multi-turn model context or automatic agent updates yet.
