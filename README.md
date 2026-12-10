# CodeVigil

Security scanner for public GitHub repositories and uploaded project files. It reports exposed-secret signals, vulnerable dependency matches (OSV.dev), and basic insecure configuration patterns.

## Structure
- `server/` Express API + BullMQ worker/scanner
- `client/` React + Vite UI

## Quick start (local)
1. Copy `.env.example` to `.env` and fill values (real random secrets required outside tests).
2. Start MongoDB and Redis.
3. Install deps:
   - `cd server && npm install`
   - `cd client && npm install`
4. Run:
   - API: `cd server && npm run dev`
   - Worker: `cd server && npm run worker`
   - Client: `cd client && npm run dev`

The client dev server proxies `/api` to `http://localhost:4000`.

## What it does
- Auth: register/login/logout/refresh/me with HttpOnly JWT access + rotating refresh sessions (server-side records) and signed session-bound CSRF double-submit token.
- Scans: public GitHub repo URL, `.env` file, or `.zip` project upload.
- Queue/worker: BullMQ durable jobs, status phases, cancel flag, timeouts/limits, cleanup.
- Scanners: secret regex+entropy heuristics (redacted), dependency parsing + OSV batch lookups, small config ruleset.
- Reports: server-side JSON/PDF exports (PDFKit), redacted.

## Verification
- Server tests: `cd server && npm test` (Vitest + Supertest; uses mongodb-memory-server)
- Client build: `cd client && npm run build`
- Lint/typecheck: not configured (JS codebase; no ESLint/TS setup added)

## Security notes / limits (important)
- Only public GitHub repos are scanned. No PAT/private repo scanning.
- Raw secrets and full source files are never stored; findings/evidence are redacted.
- ZIP extraction uses `yauzl` with path/size/ratio/entry/symlink/nested-archive checks.
- GitHub/OSV calls use an application-level safe fetch (allowlist + DNS/IP checks + no redirects). **Deployment must still enforce egress** via firewall/proxy/network policy (see `docker-compose.yml` / DEPLOYMENT.md). Docker network separation alone is not sufficient.
- A clean/partial scan is not proof of security. Findings can be false positives or inconclusive.

## Docker (dev-oriented baseline)
`docker-compose.yml` provides API, worker, Redis, Mongo. It sets non-root, read-only root FS, dropped caps, and worker limits, but you must add real egress enforcement in production.
