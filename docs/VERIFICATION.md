# V2 verification
- Node.js 24: 18/18 engine and backend tests passed.
- TypeScript check passed, Vite production build passed.
- Chromium: 6/6 browser tests passed, including actual graph calculations, 390px viewport, saved snapshots, local API execution and V2 registration/queued execution.
- MySQL server not available; both SQL schemas and V2 adapter supplied, live integration test pending.
- Gemini live call not made; a key and model are required. AI adapter behavior unit-tested. Offline keyword classifier is explicitly deterministic.
- REA global setup not applied; user's Windows computer was unavailable. Reference inspected using official docs and repository.
- Hosted preview is static/browser-only, no public backend or real user data.
