# FlowForge Studio v2 (working title)

**Live demo:** [Open FlowForge Studio](https://flowforge-studio-bay.vercel.app/) · GitHub → Vercel automatically deploys successful changes to `main`.

**Version 2:** [new features and setup](docs/V2.md). The original browser pipeline remains available.
An original visual automation and data workflow lab inspired by node-based editors, designed as a learning project for software engineering, data science and AI.

The current interface uses a neutral professional editor with light and charcoal-black dark themes, compact panels, restrained blue actions and a searchable workspace. Switch themes using the sun/moon button; your choice is remembered locally. Try the live demo for the latest design.

![Earlier desktop design (before the professional UI refresh)](docs/FlowForge-Desktop.png)

## Run on Windows / Linux / macOS
Requires Node.js 22+ (tested on Node 24). No database or key is needed for the browser sandbox.
1. Extract this ZIP into a new folder, open the folder in Codex or VS Code, then open a terminal.
2. Run `npm ci`. Run `npm run build`. Run `npm start`.
3. Visit http://127.0.0.1:4000. Select **Run workflow** for the default student-score pipeline. Expected averages: Python 90, SQL 93, Statistics 84.
4. For live development, run `npm run server` in one terminal and `npm run dev` in another. Vite proxies the API. Open the address shown by Vite.

Click **Workspace** in the top breadcrumb (or **Workflows** in the toolbar) to open the workflow dashboard, resume the current draft, search saved snapshots, start a blank workflow, import JSON, or choose a template. Switching preserves the current draft as a local snapshot when storage permits. Local saves stay in the browser; export JSON for a portable backup.

The editor auto-saves locally in browser storage, with manual save and JSON import/export. Add nodes by clicking or dragging from the sidebar, connect ports, select a node to edit fields, and run. Condition has T/F ports. Switch to Local API server mode to persist a workflow and runs to disk; server AI requires a configured model/key. Blank or invalid graphs are rejected rather than silently executed. The hosted static demo runs in browser sandbox only.

## Architecture
```
React + TypeScript / React Flow canvas
         | nodes, edges, parameter JSON
         v
Validated directed acyclic graph
         | Kahn topological sort; one predecessor per non-trigger
         v
Sequential executor -> whitelisted node handlers -> result rows & per-step log
         | optional HTTP API (Express, Zod)
         v
Local file store OR MySQL (mysql2)
         | optional Gemini adapter (server-side only)
```

The core graph runtime lives in `shared/engine.js`, independent of the UI. It validates node and edge IDs, checks input cardinality and condition ports, rejects cycles, sorts nodes, propagates branch skips/failures, and executes deterministic handlers in graph order. Runtime limits: 50 nodes, 100 edges, 1,000 records, 200 KB CSV, 500 KB server request. In V2, Merge records nodes accept multiple predecessors; other non-trigger nodes accept exactly one. Branch skips propagate, and merge executes on available successful inputs.

## Workflow demos
- Student score pipeline: trigger → data input → filter → grouped average → results.
- Score decision: conditional true/false branch with skipped branch logs.
- Sample API insights: approved sample connector → filter → aggregation → results. The default connector returns bundled sample records; it is not a general internet proxy.

V2 adds multi-stream merge, deterministic feedback classification, and a server AI feedback template.

The AI Summary node can run on the local backend after Gemini credentials and a supported model name are configured. It will fail safely without credentials. The browser mode never sends data externally. The app does not execute arbitrary JavaScript, make user-defined HTTP requests, or offer public multi-user accounts.

## MySQL setup (optional)
1. Create a local MySQL 8 database called `flowforge`, and a restricted database user. Apply `server/schema.sql` to that database.
2. Copy `.env.example` to `.env` and set `DATABASE_URL=mysql://user:password@127.0.0.1:3306/flowforge`.
3. Restart `npm start`. GET /api/health should report storage "mysql".
The default local-file store works without MySQL. The SQL adapter is implemented; this environment had no running MySQL instance, so its integration needs a live local check.

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in .env for server-side summarization. Use sample/non-sensitive data only and check the provider's cost/privacy terms. Do not commit .env. The live Gemini path requires your key and has not been verified against a paid API.

## Tests
```bash
npm test
npx tsc --noEmit
npm run build
npx playwright install chromium
npm run test:browser
```
18 Node tests (including queue persistence, authentication, account isolation and HTTP) and 6 Chromium browser tests passed in the build environment. Browser tests validate real output, branching, server execution, and 390px layout. Actual screenshots are in docs/. If your Playwright browser uses a custom executable, set BROWSER_EXECUTABLE to its absolute path.

## Deploy
Static frontend: Build with npm run build, use output directory dist; the public/static demo uses the browser engine and storage only. On Vercel choose Vite, build command npm run build, output directory dist. The Node Express backend is a separate local/private service, not a Vercel static route. Do not publish it as-is: it is single-user development software with origin restrictions and one active run. A public backend needs authenticated multi-user ownership, per-user quotas, durable job queue/worker, secret management, monitored deployment and more security testing. The sample HTTP connector deliberately rejects arbitrary destinations.

## Reference and attribution
Original implementation. Reference material: [Node-RED documentation](https://nodered.org/docs/getting-started/local), [Node-RED source](https://github.com/node-red/node-red), [React Flow](https://reactflow.dev/learn), [REA](https://github.com/morluto/rea). No Node-RED or n8n source code or branding was copied; dependency licenses remain under their original terms. REA is useful for locally authorized behavior analysis but was not necessary for the open-source reference. REA was not installed on your Windows computer. Setup guidance: https://rea.tools/. The working title is not intended to imply affiliation; select and clear your own public brand.

## Next milestones
- Add merge nodes, input type contracts and bounded parallel scheduling.
- Add read-only allowlisted actual HTTP connectors and safe credential references.
- Test MySQL live; introduce auth and per-user data isolation.
- Add a durable background queue (Redis + BullMQ), cancellation, retry and cron.
- Validate Gemini live with consent and rate limits.
- Add workflow sharing, CI and public deployment after review.

## Resume evidence
This is a prototype to study and extend. Explain the graph algorithm, test cases, persistence and limits in an interview. Disclose AI-assisted development and credit references. Avoid claiming live AI, production users, third-party integrations or deployment metrics before verifying them.
