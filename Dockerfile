FROM node:22-slim AS frontend
WORKDIR /build/frontend
COPY frontend/ ./
RUN npm install --no-audit --no-fund && npm run build
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app.py main.py security.py alembic.ini ./
COPY migrations ./migrations
COPY static ./static
COPY --from=frontend /build/static/web ./static/web
RUN useradd --create-home --uid 10001 supportflow && chown -R supportflow:supportflow /app
USER supportflow
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
