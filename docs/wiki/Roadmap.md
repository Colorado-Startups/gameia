# Gameia Roadmap & Session Handoff

```mermaid
flowchart LR
  V1["v1 Foundation & v0.1.0 Core Done<br/>Issues #4-#7, #10, #11 · 14/14 tests"] --> R0["#8 Cut v0.1.0<br/>Linux x64 & arm64 AppImage + .deb"]
  V1 --> BR["#9 Live Tool Bridges<br/>Blender · ComfyUI · Godot"]
  V1 --> BYO["#12 Optional BYO<br/>Meshy · Rive · ElevenLabs · Suno · Bria"]
  V1 --> GL["#17 Multi-Mesh GLB<br/>Scene-node transforms"]
  classDef emerald fill:#059669,color:#fff,stroke:#047857;
  classDef cobalt fill:#2563EB,color:#fff,stroke:#1e40af;
  class V1 emerald;
  class R0,BR,BYO,GL cobalt;
```

## Completed Milestones ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45))

| Issue | Milestone | Verified Outcome |
|---|---|---|
| [`#4`](https://github.com/Colorado-Startups/gameia/issues/4) | `2.1` Core Forge Engine | CLI, `blueprints/gameia.yaml`, `5` archetypes (`2603a30`, PR `#1`) |
| [`#5`](https://github.com/Colorado-Startups/gameia/issues/5) | `2.2` 3D Forge UI & Pipelines | `gameia.glb` (`8` tris), `9` non-PRC OSS + `4` disabled BYO adapters (`117577d`, PR `#2`) |
| [`#6`](https://github.com/Colorado-Startups/gameia/issues/6) | `2.3` Worker, Packs & Linux | `0`-cron `/mcp` Worker, `14` AI packs, Linux shell, [Live Demo](https://gameia-demo.coloradostartups.workers.dev/) (`28534e14`, PR `#3`) |
| [`#7`](https://github.com/Colorado-Startups/gameia/issues/7) | `2.4` Wiki & Ecosystem | `Brand` PR `#290`, `Website` PR `#336`, synced Wiki (`49828549373`) |
| `v1.4.0` Sync | Blender/SoulCraft Stack & Workers AI | Adopted `@colorado-startups/character-kit@^1.4.0`, `13` OSS defaults, opt-in `briaFibo2: false`, opt-in `workersAi` |
| [`#11`](https://github.com/Colorado-Startups/gameia/issues/11) | `v0.1.0` Interactive 3D Stage | WebGL PBR stage, `3` lighting + `3` camera presets, `5` archetype themes, live GLB inspector (`6d8ceb0`, PR `#16`) |
| [`#10`](https://github.com/Colorado-Startups/gameia/issues/10) | `v0.1.0` Guided Onboarding Wizard | 5-step wizard, `/api/clients`, SSRF-guarded `/api/verify-mcp`, `--workers-ai`, Tauri 2 capabilities (`248c063`, PR `#18`) |
| `3.x` & `4.x` | Store Companion & Dogfood | Store companion Board `#46` & Dogfood Board `#47` |

## Active & Next-Session Queue (Open Issues)

| Repo & Board | Issue | Next Action |
|---|---|---|
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#8`](https://github.com/Colorado-Startups/gameia/issues/8) | Verify `x64` & `arm64` Linux builds, tag `v0.1.0`, deploy `gameia-demo` |
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#9`](https://github.com/Colorado-Startups/gameia/issues/9) | Upgrade `pipelines/oss/index.mjs` to live Blender, ComfyUI, and Godot MCP execution |
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#12`](https://github.com/Colorado-Startups/gameia/issues/12) | Wire opt-in BYO paid runtime execution behind credential checks |
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#17`](https://github.com/Colorado-Startups/gameia/issues/17) | Support multi-mesh and scene-node transforms in WebGL stage preview |
| Store Companion ([Board #46](https://github.com/orgs/Colorado-Startups/projects/46)) | `#5`, `#6`, `#7` | Verify unsigned Mac/Windows CI artifacts; Apple/MS portals (`#6`) paused; Windows ARM64 |
| Dogfood ([Board #47](https://github.com/orgs/Colorado-Startups/projects/47)) | `#4`, `#5` | Automate full install-to-deploy customer test & `5`-archetype conformance matrix |
