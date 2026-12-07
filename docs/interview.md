# Interview preparation

Explain and demonstrate the actual implementation, including AI-assisted development. Be prepared to navigate the code rather than memorizing claims.

- Why FastAPI? Typed request validation, OpenAPI documentation and streaming responses.
- Why PostgreSQL and SQLAlchemy? Relational ownership, transactions, indexes, and migration-managed schema.
- How is authentication implemented? PBKDF2 password hashing and short-lived signed JWTs. Authorization is checked server-side.
- How does streaming work? Fetch reads JSON events framed as SSE. Upstream errors reset partial text and return a labeled FAQ fallback. Completed responses are saved before the done event.
- How are tenants isolated? Server-side queries constrain FAQ and administrative access by business ID; messages belong to authenticated users. Explain the remaining limits of application-level isolation.
- What happens without OpenAI? Matching FAQ answers are returned, and unmatched questions generate support tickets in the authenticated portal.
- What did tests cover? Authentication, tickets, tenant isolation, PostgreSQL migrations, mocked AI streaming and a Chromium workflow. Check the current Actions result before saying a test passed.
- What would you improve? Semantic retrieval, invite and recovery flows, distributed throttling, monitoring, explicit retention controls and production-grade isolation.

## Suggested demo
Create a fictional business, publish an FAQ, create a customer, ask a matching question, create a ticket, resolve it as owner, demonstrate the widget, then show tests and API docs.

## Resume wording (after verifying the latest build)
AI-Powered Customer Support System | Python, FastAPI, React, TypeScript, PostgreSQL, SQLAlchemy, JWT, OpenAI API, Pytest, Docker
- Built an AI-assisted support application with REST APIs, FAQ-grounded response streaming, conversation history and ticket escalation.
- Designed business-scoped knowledge bases, customer accounts, administrative analytics and PostgreSQL migrations with SQLAlchemy and Alembic.
- Implemented authentication, request throttling, an embeddable public FAQ widget and automated API/database tests with GitHub Actions.

Add live deployment and browser-test claims only after verification. Do not claim real users or measured business impact without evidence.
