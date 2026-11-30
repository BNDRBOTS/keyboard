# Keyboard

## Railway deployment

Deploy the Next.js service with the default build (`npm run build`) and start (`npm start`) commands. Railway supplies the port through `PORT`.

For persistent chat history, add a PostgreSQL service and set `DATABASE_URL` on the app service to a reference to the PostgreSQL service's `DATABASE_URL` (for example, `${{Postgres.DATABASE_URL}}`, using your actual service name). Provision the schema once against that database using a PostgreSQL SQL client:

```sql
CREATE TABLE IF NOT EXISTS messages (
  id serial PRIMARY KEY,
  session_id varchar(64) NOT NULL,
  role varchar(16) NOT NULL,
  content text NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_session_idx ON messages (session_id, created_at);
```

Use an appropriate Railway database connection URL for where your SQL client runs; the private URL is only reachable within Railway. Keep the URL and credentials secret. `/api/health` checks database connectivity, not whether the schema exists. Without a working database and schema, chat can still respond, but history cannot be saved or cleared. If Railway uses a healthcheck, use `/` when running without a database; `/api/health` returns 500 when the database is unavailable.

Optionally set `OPENAI_API_KEY` for cloud responses; without it, chat uses the local fallback. `OPENAI_BASE_URL` and `OPENAI_MODEL` can be set for an OpenAI-compatible provider.
