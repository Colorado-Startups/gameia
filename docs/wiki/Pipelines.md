# Non-PRC Open-Weight Pipelines

Backed by [`@colorado-startups/character-kit/registry`](https://github.com/Colorado-Startups/character-kit) (`v1.3.0` `OSS_CREATIVE_STACK`, `OPTIONAL_PAID_ADAPTERS`, `getOssTool`, and `validateOssModelList`).

| Category | Chosen Tooling | License | Origin Check | Paid Optional Add-on (Default `false`) |
|---|---|---|---|---|
| 3D Modeling | Blender 3D + MCP | `GPL-3.0-or-later` / `Apache-2.0` | Netherlands (Non-PRC) | Meshy 3D (`meshy3d: false`) |
| Rigging | Blender Rigify | `GPL-3.0-or-later` | Netherlands (Non-PRC) | None |
| 2D Textures | ComfyUI + `FLUX.1 [schnell]` | `Apache-2.0` | Germany / Global | Hosted GPU SaaS |
| Text to Mesh | `Shap-E` / Procedural GLB | `MIT` | United States | Meshy 3D (`meshy3d: false`) |
| Web 3D Stage | Three.js + PlayCanvas | `MIT` | Global | None |
| Game Engines | Godot + MCP, Bevy | `MIT` / `Apache-2.0` | Global | None |
| Vector UI | OSS Rive Runtime | `MIT` | United States | Rive Paid Editor (`riveEditor: false`) |
| Voice & SFX | Kokoro-82M + WebAudio | `Apache-2.0` | Global | ElevenLabs (`false`), Suno (`false`) |

## Hard-Blocked Exclusions

| Model / Stack | Reason Excluded | Enforced By |
|---|---|---|
| `TRELLIS`, `UniRig`, `OmniGen2`, `Hunyuan3D`, `TripoSF` | PRC origin or MSRA/VAST NC terms | `validateOssModelList` / `validateBlueprint` |
| `FLUX.1 [dev]` | Non-commercial weights license | `validateOssModelList` (`flux-1-dev`) |
| `piper1-gpl` | GPL-3.0 copy-left risk for distribution | `validateOssModelList` (`piper1-gpl`) |
