# Gameia (`ga-MAY-uh`)

![Gameia Portrait](https://coloradostartups.org/art/avatars/gameia.png)

> Mother Gaia (`ga-MAY-uh`): open-source Character App Factory on [`@colorado-startups/character-kit`](https://github.com/Colorado-Startups/character-kit) (`v1.4.0`), forging AI-connected 3D games across GitHub, Cloudflare Free Tier Workers (plus opt-in cardless Workers AI), Linux desktop apps, and Store companions.

```mermaid
flowchart LR
  S0["Sample Mode ($0)"] --> S1["1 Connect AI Desktop"]
  S1 --> S2["2 GitHub Repo"]
  S2 --> S3["3 Cloudflare Edge (/mcp)"]
  S3 --> S4["4 Pairing Check"]
  S4 --> S5["5 Play & Forge"]
  S5 --> E["Public Apache-2.0 Engine + Free Linux App"]
  S5 --> P["Optional Private $99 Store Wrapper (-app)"]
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
| Kit Base | `v1.4.0` | `@colorado-startups/character-kit` |
| Starter Archetypes | `5` | `directory`, `calendar`, `community`, `workflow`, `custom` |
| AI Client Connectors | `14` | Shared `registry/ai-clients.json` |
| Default OSS Pipelines | `13` | `100%` non-PRC open-source / open-weight (`$0`) + `3` optional community-capped (`ltx-2.5`, `fish-audio-drama-3`, `stable-audio-open`) |
| Optional Paid BYO Adapters | `5` | Disabled (`false`) by default (`meshy3d`, `riveEditor`, `elevenLabs`, `suno`, `briaFibo2`) |
| Opt-in Workers AI | `10,000` Neurons/day | Cardless `$0` `env.AI` binding (`workersAi.enabled: false` by default) |
| Worker Crons | `0` | Stays inside Cloudflare Free Tier limits |
| Linux Price | `$0` | Free OSS AppImage & `.deb` (`Apache-2.0`) |
| Store Companion Price | `$99` | Optional Store companion wrapper (`-app`, Mac & Windows) |

## Non-PRC Open-Weight Stack vs Optional Paid Add-ons

| Stage | Default OSS Engine (`$0`, Enabled) | License / Origin | Optional Paid BYO / Community Adapter (`false` by default) |
|---|---|---|---|
| 3D Modeling, MCP & Bake | `blender-3d`, `blender-mcp`, `gltf-transform`, `meshoptimizer`, `ktx2-basis` | `GPL-3.0` / `Apache-2.0` / `MIT` (`NL` / Global) | `meshy3d` (`BYO key`) |
| Rigging & Skinning | `blender-rigify` | `GPL-3.0` (`NL`) | Manual rig SaaS |
| Concept & PBR Textures | `comfyui-flux2-klein-4b`, `material-maker` | `Apache-2.0` / `MIT` (`DE` / `FR`) | `briaFibo2` (`2,000` free calls/mo w/ card, `$0.04`/call overage, `<$2M` cap) |
| Video & Cutscenes | `comfyui-mochi-1` | `Apache-2.0` (`US`) | `ltx-2.5` (community-capped, explicit opt-in) |
| 3D & 2D Web Stage | `threejs-webgl`, `pixijs-2d` | `MIT` (Non-PRC) | Hosted proprietary runtime |
| Native Game Runtime | `godot-mcp` | `MIT` (Non-PRC) | Closed engine subscriptions |
| Audio & Voice | `kokoro-webaudio` | `Apache-2.0` / WebAudio | `fish-audio-drama-3`, `stable-audio-open`, `elevenLabs`, `suno` |

## Quick CLI

```bash
node src/cli.mjs archetypes
node src/cli.mjs bootstrap --dry-run
node src/cli.mjs forge --id solforge --name "Solforge" --archetype workflow --dry-run
npm test
```

## Navigation & Session Handoff

| Resource | Status | Purpose |
|---|---|---|
| [Live `$0` Demo](https://gameia-demo.coloradostartups.workers.dev/) | Live | Mother Gaia 3D Forge UI + `/mcp` Worker (`8` tools, `0` crons) |
| [GitHub Visual Wiki](https://github.com/Colorado-Startups/gameia/wiki) | Synced | Live visual wiki synced from [`docs/wiki/`](docs/wiki/Home.md) |
| [Board #45](https://github.com/orgs/Colorado-Startups/projects/45) | Synced | Completed (`#4` to `#7`) & Next-Session Queue (`#8` to `#12`) |
| [Issues](https://github.com/Colorado-Startups/gameia/issues) | Tracked | Open v0.1.0 / v2 roadmap issues, bugs, and CI tasks |
| [Blueprint](blueprints/gameia.yaml) | Verified | Declarative Mother Gaia factory config |

### Next Session Pickup Queue ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45))

| Issue | Priority Scope |
|---|---|
| [`#8`](https://github.com/Colorado-Startups/gameia/issues/8) | Cut `v0.1.0` public release & verify free Linux packages (`AppImage` & `.deb`) |
| [`#9`](https://github.com/Colorado-Startups/gameia/issues/9) | Live creative bridges (`blender-3d`, `comfyui-flux-schnell`, `godot-mcp`) |
| [`#10`](https://github.com/Colorado-Startups/gameia/issues/10) | Interactive onboarding wizard (AI Desktop, GitHub repo, Cloudflare Worker) |
| [`#11`](https://github.com/Colorado-Startups/gameia/issues/11) | Interactive 3D stage upgrade (PBR lighting, archetype switcher, GLB inspector) |
| [`#12`](https://github.com/Colorado-Startups/gameia/issues/12) | Optional BYO paid adapter execution (`meshy3d`, `riveEditor`, `elevenLabs`, `suno`) |
