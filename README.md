# SupportFlow AI

AI-assisted customer support application under active development. FastAPI, SQLAlchemy, JWT, optional OpenAI and a same-origin HTML/CSS/JavaScript dashboard.

## Run locally
Python 3.11+. Install dependencies with `pip install -r requirements.txt`, then run `uvicorn main:app --reload`. Open http://localhost:8000 or /docs. Export environment variables using your shell; .env.example is a reference, not automatically loaded.

Set ADMIN_EMAIL and ADMIN_PASSWORD (minimum 12 characters) before startup for admin access. Set a stable random JWT_SECRET for durable sessions. SQLite is the default; DATABASE_URL can configure PostgreSQL. Set OPENAI_API_KEY for optional generative AI. Without a key, answers use explicitly labeled FAQ retrieval. Never commit credentials.

## Development status
Initial single-business prototype: customer authentication, FAQ retrieval, conversation history, tickets, admin dashboard and analytics. Sample FAQ content is fictional. SQLite workflow tests are included. Live OpenAI, PostgreSQL, browser testing and production deployment remain unverified. React, PWA, streaming, migrations, rate limiting and multi-tenant isolation are planned, not implemented. Not ready for real customer data.

Developed with AI assistance; review and understand the implementation before presenting it.
