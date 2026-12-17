# Non-PRC Open-Weight Pipelines

Backed by [`@colorado-startups/character-kit/registry`](https://github.com/Colorado-Startups/character-kit) (`v1.4.0` `OSS_CREATIVE_STACK`, `WORKERS_AI_REGISTRY`, `OPTIONAL_PAID_ADAPTERS`, `getOssTool`, and `validateOssModelList`).

| Category | Chosen Tooling | License | Origin Check | Opt-In / Paid Add-on (Default `false`) |
|---|---|---|---|---|
| 3D Modeling & Export | `blender-3d`, `blender-mcp`, `gltf-transform`, `meshoptimizer`, `ktx2-basis`, `blender-export-glb.py` | `GPL-3.0-or-later` / `Apache-2.0` / `MIT` | Netherlands / Global (Non-PRC) | Meshy 3D (`meshy3d: false`) |
| Rigging | Blender Rigify | `GPL-3.0-or-later` | Netherlands (Non-PRC) | None |
| 2D Textures & PBR | `comfyui-flux2-klein-4b`, `material-maker` | `Apache-2.0` / `MIT` | Germany / France | `briaFibo2: false` (`2,000` free calls/mo w/ card, `$0.04`/call overage, `<$2M` cap) |
| Video & Cutscenes | `comfyui-mochi-1` | `Apache-2.0` | United States | `ltx-2.5` (`allowCommunityCapped: true`) |
| Web 3D & 2D Stage | `threejs-webgl`, `pixijs-2d` | `MIT` | Global | None |
| Game Engines | Godot + MCP (`godot-mcp`) | `MIT` | Global | None |
| Voice & SFX | `kokoro-webaudio` + `createGameAudioBus` | `Apache-2.0` | Global | `fish-audio-drama-3`, `stable-audio-open`, `elevenLabs`, `suno` |
| Edge Inference | Cloudflare Workers AI (`env.AI`) | Free Tier (`10,000` Neurons/day) | Cardless Cloudflare binding | Opt-in (`workersAi.enabled: false` default) |

## Hard-Blocked Exclusions & Deferred PRC Weights

| Model / Stack | Policy Status | Enforced By |
|---|---|---|
| `23` PRC API/cloud domains (`PRC_BLOCKED_DOMAINS`) | Permanently hard-blocked (zero data egress) | `validateBlueprint` / `isBlockedPrcHost` |
| PRC open-weight models (`qwen`, `hunyuan`, `wan`, `ming-image`, `deepseek`, etc.) | Held off / deferred by owner policy | `validateOssModelList` / `validateWorkersAiModelId` |
| `FLUX.1 [dev]` & `piper1-gpl` | Non-commercial / copy-left distribution risk | `validateOssModelList` |

## Dynamic Client Packaging & CLI Opt-In

- `node scripts/package-packs.mjs --public` writes `dist/server.json`, `dist/ai-clients.json`, and gitignored `game/public/generated/ai-clients.json` for Linux offline `.deb` / `AppImage` bundles.
- `node src/cli.mjs forge --id <slug> --name "<Name>" --archetype workflow --workers-ai` enables the optional `$0` Cloudflare Workers AI `env.AI` binding cleanly.
