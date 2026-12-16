# Gameia (`ga-MAY-uh`)

![Gameia Portrait](https://coloradostartups.org/art/avatars/gameia.png)

> Mother Gaia (`ga-MAY-uh`): open-source Character App Factory on [`@colorado-startups/character-kit`](https://github.com/Colorado-Startups/character-kit) (`v1.2.0`), forging AI-connected 3D games across GitHub, Cloudflare Free Tier Workers, Linux desktop apps, and Store companions.

```mermaid
flowchart LR
  S0["Sample Mode ($0)"] --> S1["1 Connect AI Desktop"]
  S1 --> S2["2 GitHub Repo"]
  S2 --> S3["3 Cloudflare Edge (/mcp)"]
  S3 --> S4["4 Pairing Check"]
  S4 --> S5["5 Play & Forge"]
  S5 --> E["Public Apache-2.0 Engine + Free Linux App"]
  S5 --> P["Optional Private $99 Store Wrapper (-pro)"]
  classDef cobalt fill:#2563EB,color:#fff,stroke:#1e40af;
  classDef emerald fill:#059669,color:#fff,stroke:#047857;
  classDef amber fill:#D97706,color:#fff,stroke:#B45309;
  class S0,S1,S2,S3,S4 cobalt;
  class S5,E emerald;
  class P amber;
```

## Factory Numbers

| Metric | Value | Source |
|---|---:|---|
| Kit Base | `v1.2.0` | `@colorado-startups/character-kit` |
| Starter Archetypes | `5` | `directory`, `calendar`, `community`, `workflow`, `custom` |
| AI Client Connectors | `14` | Shared `registry/ai-clients.json` |
| Default OSS Pipelines | `9` | `100%` non-PRC open-source / open-weight (`$0`) |
| Optional Paid BYO Adapters | `4` | Disabled (`false`) by default (`meshy3d`, `riveEditor`, `elevenLabs`, `suno`) |
| Worker Crons | `0` | Stays inside Cloudflare Free Tier limits |
| Linux Price | `$0` | Free OSS AppImage & `.deb` (`Apache-2.0`) |
| Store Companion Price | `$99` | Private `gameia-pro` wrapper (Mac & Windows) |

## Non-PRC Open-Weight Stack vs Optional Paid Add-ons

| Stage | Default OSS Engine (`$0`, Enabled) | License / Origin | Optional Paid BYO Adapter (`false` by default) |
|---|---|---|---|
| 3D Modeling & Bake | `blender-3d` | `GPL-3.0` / `Apache-2.0` MCP (`NL`) | `meshy3d` (`BYO key`) |
| Rigging & Skinning | `blender-rigify` | `GPL-3.0` (`NL`) | Manual rig SaaS |
| Concept & Textures | `comfyui-flux-schnell` | `GPL-3.0` + `Apache-2.0` (`DE / OSS`) | Cloud GPU SaaS |
| Text / Image to Mesh | `shap-e-mit` | `MIT` (`US`) | `meshy3d` (`BYO key`) |
| 3D Web Stage | `threejs-webgl` | `MIT` (`Non-PRC`) | Hosted proprietary runtime |
| Native Game Runtime | `godot-mcp` + `bevy` | `MIT` / `Apache-2.0` (`Non-PRC`) | Closed engine subscriptions |
| 2D Vector Animation | `rive-oss-runtime` | `MIT` | `riveEditor` (`Pro cloud editor`) |
| Audio & Voice | `kokoro-webaudio` | `Apache-2.0` / WebAudio | `elevenLabs`, `suno` |

## Quick CLI

```bash
node src/cli.mjs archetypes
node src/cli.mjs bootstrap --dry-run
node src/cli.mjs forge --id solforge --name "Solforge" --archetype workflow --dry-run
npm test
```

## Navigation

| Resource | Purpose |
|---|---|
| [Visual Wiki Home](docs/wiki/Home.md) | Live roadmap, architecture diagrams, pipeline matrix |
| [Board #45](https://github.com/orgs/Colorado-Startups/projects/45) | Feature cards (`2.1` to `2.4`) |
| [Issues](https://github.com/Colorado-Startups/gameia/issues) | Bugs, CI checks, and fixes |
| [Blueprint](blueprints/gameia.yaml) | Declarative Mother Gaia factory config |
