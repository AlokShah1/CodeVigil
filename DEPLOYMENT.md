# Deployment / Operations Notes

## Required services
- MongoDB (private network only)
- Redis (private network only)
- Node.js 20+ for API and worker
- Static hosting for `client/dist` (or serve behind reverse proxy)

## Required env/secrets
Set all values in `.env.example`. Use long random secrets for JWT/CSRF in a managed secret store (not committed). In production `COOKIE_SECURE=true` and HTTPS is required.

## Egress restriction (worker)
The worker performs outbound calls only to GitHub API and OSV.dev. The code includes allowlist + DNS/private-IP blocking + redirect blocking, but **you must enforce network egress** with one of:
- an egress proxy allowing only `api.github.com` and `api.osv.dev` (443), or
- Kubernetes/VM/firewall policy denying other destinations including private/link-local/metadata IPs (IPv4+IPv6).
Fail closed if egress policy is not in place.

## Staging/uploads
- API writes uploads to `STAGING_DIR` (shared volume with worker). Worker reads assigned input and uses `WORKER_TMP_DIR` for extraction/workspace.
- Files are deleted after success/failure/cancel/timeout; cleanup failures are logged.
- Do not store source files in MongoDB.

## Retention & deletion
- Scan metadata/findings retained per policy (`SCAN_RETENTION_DAYS` default 30) — implement a scheduled cleanup job in production (not included as a cron in this repo).
- Users can delete individual scans or all scans/account from Settings/API. Backups expire per your platform policy; document backup retention.

## Health/metrics
- `GET /api/v1/health` liveness/readiness-lite.
- Structured logs (pino) redact secrets/cookies/file contents. Add external metrics/alerts in production for queue depth, scan duration/failures, external API errors, cleanup failures.

## Known limitations
- GitHub scans support public repos only; truncated trees produce partial coverage.
- Secret detection is pattern/entropy based (false positives/negatives possible).
- Dependency parsing covers package.json/lock/shrinkwrap and pinned requirements.txt; yarn/pnpm lockfiles are reported as inconclusive.
- Config rules are a small explainable starter set.
- Rate limits/quotas are in-memory/process-local for HTTP limiter; use shared store for multi-instance production.
