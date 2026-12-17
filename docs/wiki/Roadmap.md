# Gameia Roadmap & Session Handoff

```mermaid
flowchart LR
  V1["v1 Foundation Done<br/>Issues #4-#7 · 9/9 tests · Live Demo"] --> R0["#8 Cut v0.1.0<br/>Linux AppImage & .deb"]
  V1 --> BR["#9 Live Tool Bridges<br/>Blender · ComfyUI · Godot"]
  V1 --> WIZ["#10 Onboarding Wizard<br/>AI Desktop · GitHub · CF"]
  V1 --> STG["#11 3D Stage Upgrade<br/>PBR · Archetypes · Inspector"]
  V1 --> BYO["#12 Optional BYO<br/>Meshy · Rive · ElevenLabs · Suno"]
  classDef emerald fill:#059669,color:#fff,stroke:#047857;
  classDef cobalt fill:#2563EB,color:#fff,stroke:#1e40af;
  class V1 emerald;
  class R0,BR,WIZ,STG,BYO cobalt;
```

## Completed v1 Milestones ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45))

| Issue | Milestone | Verified Outcome |
|---|---|---|
| [`#4`](https://github.com/Colorado-Startups/gameia/issues/4) | `2.1` Core Forge Engine | CLI, `blueprints/gameia.yaml`, `5` archetypes (`2603a30`, PR `#1`) |
| [`#5`](https://github.com/Colorado-Startups/gameia/issues/5) | `2.2` 3D Forge UI & Pipelines | `gameia.glb` (`8` tris), `9` non-PRC OSS + `4` disabled BYO adapters (`117577d`, PR `#2`) |
| [`#6`](https://github.com/Colorado-Startups/gameia/issues/6) | `2.3` Worker, Packs & Linux | `0`-cron `/mcp` Worker, `14` AI packs, Linux shell, [Live Demo](https://gameia-demo.coloradostartups.workers.dev/) (`28534e14`, PR `#3`) |
| [`#7`](https://github.com/Colorado-Startups/gameia/issues/7) | `2.4` Wiki & Ecosystem | `Brand` PR `#290`, `Website` PR `#336`, synced Wiki (`49828549373`) |
| `v1.4.0` Sync | Blender/SoulCraft Stack & Workers AI | Adopted `@colorado-startups/character-kit@^1.4.0`, `13` OSS defaults, opt-in `briaFibo2: false`, opt-in `workersAi` |
| `3.x` & `4.x` | Store Companion & Dogfood | Store companion Board `#46` & Dogfood Board `#47` |

## Next Session Queue (Open Issues)

| Repo & Board | Issue | Next Action |
|---|---|---|
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#8`](https://github.com/Colorado-Startups/gameia/issues/8) | Tag `v0.1.0` and verify Linux AppImage & `.deb` release artifacts |
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#9`](https://github.com/Colorado-Startups/gameia/issues/9) | Upgrade `pipelines/oss/index.mjs` to live Blender, ComfyUI, and Godot MCP execution |
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#10`](https://github.com/Colorado-Startups/gameia/issues/10) | Build guided AI Desktop -> GitHub -> Cloudflare Worker onboarding wizard |
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#11`](https://github.com/Colorado-Startups/gameia/issues/11) | Upgrade `game/public/` 3D stage with PBR lighting, archetype preview, and GLB inspector |
| `gameia` ([Board #45](https://github.com/orgs/Colorado-Startups/projects/45)) | [`#12`](https://github.com/Colorado-Startups/gameia/issues/12) | Wire opt-in BYO paid runtime execution behind credential checks |
| Store Companion ([Board #46](https://github.com/orgs/Colorado-Startups/projects/46)) | `#5`, `#6`, `#7` | Verify unsigned Mac/Windows CI artifacts; Apple/MS portals (`#6`) paused (`Q6`); Windows ARM64 |
| Dogfood ([Board #47](https://github.com/orgs/Colorado-Startups/projects/47)) | `#4`, `#5` | Automate full install-to-deploy customer test & `5`-archetype conformance matrix |
