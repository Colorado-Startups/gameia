# Gameia (`ga-MAY-uh`) Wiki

<img src="https://coloradostartups.org/art/avatars/gameia.png" alt="Gameia (ga-MAY-uh) Portrait" width="120">

> Mother Gaia (Gameia) is an open-source AI-powered **Hero Agent** studio ([`Colorado-Startups/brand@v6.1.0`](https://github.com/Colorado-Startups/brand/releases/tag/v6.1.0), Decisions 147 and 151 to 154; [`61797e5`](https://github.com/Colorado-Startups/brand/commit/61797e565d68f7ef5d9a32f456411a9963139d07), Decisions 155 and 156; docs head [`f52e518`](https://github.com/Colorado-Startups/brand/commit/f52e51812b95cf82a4bac42d84e92ac3d1a900e5)) that creates complete Colorado Startups character apps with zero paid SaaS dependencies, `0` Worker crons, opt-in cardless Workers AI (`10,000` Neurons/day), and deterministic `character-kit v1.4.0` conformance.

```mermaid
flowchart TB
  BP["blueprints/<id>.yaml"] --> VAL["validateBlueprint() · Non-PRC Guard"]
  VAL --> ENG["Public Engine Repo (Apache-2.0 · Linux $0)"]
  VAL --> PRO["Optional Private Store Wrapper (-app · $99)"]
  ENG --> W["Cloudflare /mcp Worker (0 crons · /api/clients · /api/verify-mcp)"]
  ENG --> G["Mother Gaia WebGL PBR Stage (Strict CSP · <=25k tris · GLB Inspector)"]
  ENG --> C["5-Step Guided Wizard + 14 AI Client Packs (x64 & arm64 Linux $0)"]
  classDef violet fill:#7C3AED,color:#fff,stroke:#6D28D9;
  classDef cobalt fill:#2563EB,color:#fff,stroke:#1e40af;
  classDef emerald fill:#059669,color:#fff,stroke:#047857;
  classDef amber fill:#D97706,color:#fff,stroke:#B45309;
  class BP,VAL violet;
  class ENG,W,G,C emerald;
  class PRO amber;
```

## Wiki Index & Live Surfaces

| Resource / Page | Visual Focus |
|---|---|
| [[Architecture]] | Dual-repo factory topology, `character-kit v1.4.0` seams, security boundaries |
| [[Pipelines]] | Non-PRC open-weight stack matrix, license audit, excluded models list |
| [[Roadmap]] | Shipped [`v0.1.0`](https://github.com/Colorado-Startups/gameia/releases/tag/v0.1.0) (`#4` to `#8`, `#10`, `#11`) and open queue (`#9`, `#12`, `#17`) |
| [Live `$0` Demo](https://gameia-demo.coloradostartups.workers.dev/) | Deployed Cloudflare Free Tier studio + `/mcp` endpoint |
| [Board #45](https://github.com/orgs/Colorado-Startups/projects/45) · [Issues](https://github.com/Colorado-Startups/gameia/issues) | Live GitHub task tracking (`Done` & `Todo` cards) |
