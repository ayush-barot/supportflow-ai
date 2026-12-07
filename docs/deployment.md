# Deployment checklist

This project is prepared for a single-instance HTTPS portfolio demo, not a production service for real customer data.

## Railway

1. Create a project from the GitHub repository and add a PostgreSQL service.
2. Set the web service DATABASE_URL to a reference to the PostgreSQL service's DATABASE_URL. The backend normalizes PostgreSQL URLs to psycopg.
3. Set APP_ENV=production, RUN_MIGRATIONS=1, and a random JWT_SECRET with at least 32 characters. Generate secrets locally; never commit them.
4. Optionally set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) in the hosting secret settings. Do not publish administrator credentials.
5. Initially leave OPENAI_API_KEY unset. Verify the FAQ demo before enabling a restricted API key with provider-side usage limits. Set OPENAI_MODEL to a model accessible to your API account.
6. Deploy one web instance using the repository Dockerfile. The host supplies PORT. Generate an HTTPS domain.
7. Verify /health, /docs, registration, login, chat, history, ticket resolution, workspace isolation, the public widget and persistence after restart. Test PWA installation on a supported device.
8. If enabling OpenAI, use fictional questions and check that the response mode is ai, not faq_fallback. Review API usage and logs.

Do not expose database ports, secrets, or real customer information. Back up the database before schema changes. Monitor failures, resource usage and spending. Review proxy IP handling and shared rate limiting before multiple instances. Hosting and API fees depend on the selected provider and plan; review pricing before provisioning.

## Rollback
Keep database backups. Roll back application revisions only when compatible with the current database schema; the baseline and workspace migrations intentionally reject destructive downgrades.

## Release gate
Latest CI, actual Docker startup, HTTPS smoke tests, live provider verification (if enabled), and PWA/device checks must be confirmed before describing them as passed. Do not claim a deployed URL before the host returns one and it is tested.
