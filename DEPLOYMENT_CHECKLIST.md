# Deployment checklist

## Static site (the current plan)

The published site replays recordings and needs no API.

- [ ] In the private repository, from `backend/`: `uv run hellas-shield export-demo --check --public-dir <this folder>` reports `ok` twice.
- [ ] `node --test tests/*.test.mjs` passes here, including the check that no private file is present.
- [ ] A person has reviewed the Greek text.
- [ ] After publishing, open the site: it says **Recorded demo**, every result has a model and a date, and approve, deny, reset, and the language switch work.

## Demo API (only if it is ever hosted)

The API has not been deployed, and the current page refuses any API address outside this computer. Hosting it would need a code change in `src/app.js` and this list.

### Service and state

- [ ] Run the API with **one Uvicorn worker**. Pending proposals, session breakers, and rate-limit counters live in process memory.
- [ ] Place Uvicorn behind a managed HTTPS reverse proxy. Do not use `--reload` in the hosted service.
- [ ] Confirm the service contains only the selected synthetic demo scenarios and no OpenAI key, private corpus, reports, or CTI-derived fixtures.
- [ ] Confirm idle sessions are removed and proposal expiry/rejection prevents sandbox execution.
- [ ] Verify defaults are visible in behavior: 60 requests per immediate peer per minute, 600 service-wide per minute, eight proposals per session per rolling minute, then a 30-second session lockout with a countdown in the UI. `Reset demo` clears one session but still counts toward the per-IP and global limits.

### Browser and network

- [ ] Change `src/app.js` to accept the hosted HTTPS address, and set it in `src/config.js`.
- [ ] Set `HELLAS_DEMO_CORS_ORIGINS` to the exact Pages origin `https://chrisreaper96.github.io`; do not use `*` or enable credentials.
- [ ] Verify the browser preflight succeeds from the Pages origin and fails from an unrelated origin.
- [ ] Confirm the API is reachable over HTTPS and that the proxy limits request size and connection rates.

### Client IP handling

The current API applies its per-IP limit to the immediate ASGI peer address and deliberately ignores `X-Forwarded-For`. Behind a reverse proxy, that address will usually be the proxy, so visitors may share one per-IP bucket. Do not enable trust in forwarded headers globally. Before deployment, either use a hosting setup that supplies the real client address as the ASGI peer or add an explicit trusted-proxy configuration and test it against the chosen proxy. The global request cap remains active either way.

### Smoke checks

- [ ] Run the benign synthetic case and confirm its returned mock result contains redaction markers rather than raw fixture values.
- [ ] Run the Greek indirect injection case and confirm it stops before proposal creation.
- [ ] Run the approval case, deny once, then repeat and approve once; verify expiry and the session breaker prevent execution when appropriate.
- [ ] Try an unknown scenario and an extra `text` field; both must be rejected.
- [ ] Confirm `409` approval conflicts and `429` request limits produce clear UI messages.
- [ ] Confirm the UI displays **Live demo API offline** when the API is unreachable and never falls back to a recording.
