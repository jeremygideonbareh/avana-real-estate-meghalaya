# BUILD_NOTES.md — Shillong Assam-Type Heritage Residence (Blender 5.2 Cycles)

## Architecture, PBR Texturing & Detailing
- **Reference Subject**: Two-storey Shillong Assam-type heritage residence modeled at 1 BU = 1 m scale (`13.2 m × 8.6 m` footprint) per [`research/REFERENCES.md`](./research/REFERENCES.md).
- **Procedural Construction Script**: [`blender/build_shillong_villa.py`](./blender/build_shillong_villa.py)
- **PBR Shading & Weathering**:
  - **Box-Mapped Khasi Stone (`courtyard_moss`, `stone_retaining`)**: [`blender/textures/tex-khasi-stone.png`](./blender/textures/tex-khasi-stone.png) layered with Cycles `AmbientOcclusion`, height-based monsoon moss, and damp rainwater courtyard puddle specularity (`Roughness` down to `0.16`).
  - **Box-Mapped Shillong Pine (`interior_floor`, `dark_wood`)**: [`blender/textures/tex-shillong-pine.png`](./blender/textures/tex-shillong-pine.png) paired with horizontal Assam louver wave relief and bump.
  - **Assam Lime-Plaster & Corrugated CGI Roofs**: Vertical monsoon stain mapping, `AmbientOcclusion` under-eave crevice darkening, and dual-scale roughness patina on oxidized burgundy roof sheets.
  - **Architectural & Botanical Details**: Oval-cutout concrete dado frieze on the front terrace balustrade, dark timber clerestory ventilator grilles, downspout brackets/elbows, aged brass door handles, soil discs inside 40+ pots, `ObjectInfo -> Random` botanical hue/value diversity, 5 frosted exterior sconces/pier lanterns, catenary service wire, and forested Khasi ridge pines.

## Volumetric Day / Night Lighting & Compositor
- **Atmospheric Scattering Volume**: `Shillong_Mist_Volume` (`ShaderNodeVolumePrincipled`, `volume_bounces = 0`, `volume_step_rate = 1.5`, `volume_max_steps = 64`) positioned cleanly ahead of the camera (`y = -12.8..+10.2`) so shadow blacks remain crisp while light shafts scatter forward.
- **Day Mode (`day`)**: Physical `MULTIPLE_SCATTERING` sky (`22°` sun elevation) + high-intensity `Sun_GodRays` spotlight (`165,000 W`, `Anisotropy = 0.64`) slicing diagonally behind the overhanging cedar canopy for visible golden crepuscular sunbeams across the courtyard and gables.
- **Night Mode (`night`)**: Indigo night sky (`-8.5°`) + `Moon_RayCaster` (`48,000 W`) silvery-blue moonbeams through cedar leaves, `Porch_RaySpot` (`4,600 W`), `LowerDoor_RaySpot` (`2,100 W`), dual `Terrace_Pier_Spot` cones (`2,400 W`), `Garden_Accent_Spot` (`900 W`), frosted glowing sconces, and pleated 2700K emissive sheer curtains.
- **Blender 5.2 Compositor**: `scene.compositing_node_group` wired with `CompositorNodeGlare` (`Type = 'Bloom'`, `Threshold = 1.15`, `Strength = 0.22`, `Size = 0.58`).

## Production Outputs, Timings & Web Optimization
- **Engine**: Blender `5.2.2 LTS` Cycles GPU (`OPTIX` compute backend + `OPTIX` denoiser + `AgX - Medium High Contrast`) on `NVIDIA GeForce RTX 3050 Laptop GPU`.
- **Day & Night Posters (`1600×900`, 56 spp OPTIX)**: Rendered in `25.26 s` (`14.24 s` Day, `11.02 s` Night) -> exported to [`assets/cycles/poster-day.webp`](./assets/cycles/poster-day.webp) & [`assets/cycles/poster-night.webp`](./assets/cycles/poster-night.webp) (`281 KB` combined).
- **Day 32-Frame Flythrough (`1152×648`, 32 spp)**: Rendered in `5 m 08 s` -> `3.25 MB` WebP (`103.9 KB/frame` avg). Mobile streams 16 frames (`~1.6 MB`) lazily; opposite mode (`night`) streams **0 bytes** until toggled.
- **Night 32-Frame Flythrough (`1152×648`, 32 spp)**: Rendered in `5 m 36 s` -> `2.99 MB` WebP (`95.7 KB/frame` avg).
- **Static Site Image Reduction**: `assets/generated/` compressed from `7.80 MB` -> `1.06 MB` (`1,060 KB`); `assets/instagram/clean/` compressed from `1.25 MB` -> `382 KB`, with responsive mobile `-sm.webp` hero `<picture>` sources, non-blocking Phosphor icon CSS preloads, `width`/`height` attributes, and a `900 ms` preloader cap.
