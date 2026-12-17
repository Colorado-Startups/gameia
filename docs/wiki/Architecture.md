# Gameia Architecture

```mermaid
flowchart LR
  subgraph Input["1. Declarative Input"]
    A["5 Starter Archetypes"]
    B["blueprints/<id>.yaml"]
  end
  subgraph Core["2. @colorado-startups/character-kit v1.4.0"]
    G["/game · Triage Deck · Wax Seal Approval · GLB/CSP"]
    S["/scaffold · Blender Export · Workers AI Opt-in"]
    R["/registry · 13 OSS Tools · Workers AI · 14 AI Clients"]
    W["/worker · Dual-Spec /mcp · Guarded AI Client"]
    P["/pack · 14 AI Client Bundles"]
  end
  subgraph Output["3. Forged Outputs"]
    O1["<app>/ · Public Engine + Free Linux"]
    O2["<app>-app/ · Private $99 Store Companion"]
  end
  A --> S
  B --> S
  G --> O1
  W --> O1
  P --> O1
  S --> O1
  S --> O2
```

## Conformance Budgets

| Gate | Limit | Verifier |
|---|---|---|
| Stage Geometry | `<= 25,000` triangles (`character.glb`), `<= 8 MiB`, `--no-draco` | `validateGlbBuffer`, `inspectGlbArrayBuffer` |
| HTML & Script Budgets | `0` inline scripts or handlers; each `game/public/*.{js,mjs}` `< 15,360` B | `assertStrictCspHtml`, `tests/game.test.mjs` |
| Client List Hygiene | `0` static `>= 8` AI client lists in tracked code; generated under gitignored `game/public/generated/` | `/api/clients`, `scripts/package-packs.mjs --public` |
| Endpoint Security | Same-origin CSRF guard, `15/min` rate limit, `4096 B` request cap, `https:` public-only SSRF check | `worker/src/index.mjs` (`/api/verify-mcp`) |
| Desktop Isolation | `main` window grants `character-kit:default`; `approve-*` grants `character-kit:approve` only | `desktop-linux/src-tauri/capabilities/` |
| Worker Auth & Schedule | Public `Sample Mode` read/dryRun only; `0` crons per generated app | `createMcpWorkerHandler`, `wrangler.jsonc` |
