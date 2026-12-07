# Architecture

Browser/PWA -> React TypeScript -> FastAPI -> SQLAlchemy -> PostgreSQL.
FastAPI optionally calls OpenAI and relays SSE response chunks. A separate public iframe widget returns explicitly published FAQ answers only.

## Data model
Business owns Users and FAQs. User owns Messages and Tickets. Admin authorization is scoped by business ownership; history is scoped by authenticated account ID. Tickets and analytics join through User. Application-level isolation is covered by SQLite and PostgreSQL tests; this is not database row-level security.

## API map
- POST /businesses: create workspace and owner.
- POST /auth/register, /auth/login; GET /me: account authentication.
- POST /chat, /chat/stream; GET /history: customer support.
- GET/POST /faqs; PATCH /faqs/{id}/visibility: knowledge management.
- GET/POST /tickets; PATCH /tickets/{id}: support escalation and resolution.
- GET /analytics: workspace metrics.
- GET /widget/{workspace}, GET /widget/{workspace}/config, POST /widget/{workspace}/ask: public FAQ widget.
- GET /health: database connectivity probe.

## Tradeoffs
Keyword retrieval rather than embeddings; recent account history is bounded and supplied only when the current question matches a FAQ. Process-local throttling and eight-second polling simplify a single-instance demo. JWT is held in frontend memory. No email verification, password recovery, shared limiter, billing, or independent security audit. These are future production requirements, not implemented claims.
