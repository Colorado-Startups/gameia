# Gameia Architecture

```mermaid
flowchart LR
  subgraph Input["1. Declarative Input"]
    A["5 Starter Archetypes"]
    B["blueprints/<id>.yaml"]
  end
  subgraph Core["2. @colorado-startups/character-kit v1.3.0"]
    G["/game · Boss Audits · XP · GLB/CSP"]
    S["/scaffold · Templates · Validator"]
    R["/registry · OSS Stack · 14 AI Clients"]
    W["/worker · Dual-Spec /mcp"]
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
| Stage Geometry | `<= 25,000` triangles (`character.glb`) | `validateGlbBuffer` |
| HTML Security | `0` inline scripts or handlers | `assertStrictCspHtml` |
| Worker Auth | Public `Sample Mode` read/dryRun only; mutations gated | `createMcpWorkerHandler` |
| Worker Schedule | `0` crons per generated app | `wrangler.jsonc` |
