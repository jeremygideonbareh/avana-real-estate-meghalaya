# BUILD_NOTES.md — Shillong Assam-Type Heritage Residence (Blender 5.2 Cycles)

## Architecture & Modeling Summary
- **Reference Subject**: Two-storey Shillong Assam-type heritage residence modeled at 1 BU = 1 m scale (`13.2 m × 8.6 m` footprint) per [`research/REFERENCES.md`](./research/REFERENCES.md).
- **Procedural Construction Script**: [`blender/build_shillong_villa.py`](./blender/build_shillong_villa.py)
- **Scene Composition**:
  - Twin front-facing 25° pitched maroon CGI (corrugated galvanized iron) gable wings with horizontal louvered Assam timber tympanums and positive-pitch central veranda eave with exposed painted rafters.
  - Pierced Assam lime-plaster & timber-batten wall assemblies containing recessed multi-pane casement windows, single-quad architectural glass (Transparent/Glossy mix + full Shadow Ray passthrough), pleated sheer cotton-lace curtains, and furnished interior rooms.
  - Cast-concrete horseshoe curved upper balcony with lathe-turned balusters, 10-step exterior staircase with wrought-iron entry gate, mossy retaining terrace wall, and solid enclosed sunroom foundation.
  - 3-tier wrought-iron flower stand holding 40+ terracotta & teal ceramic pots overflowing with leaf-blade geranium clusters and scarlet/coral/white umbels, bordered by a dense white flowering courtyard shrub and overhanging lacy cedar branches.

## Rendering Hardware & Pipeline
- **Engine**: Blender `5.2.2 LTS` Cycles GPU (`OPTIX` compute backend on `NVIDIA GeForce RTX 3050 Laptop GPU`).
- **Color Management**: `AgX` view transform with `AgX - Medium High Contrast` look.
- **Optimization**: `use_adaptive_sampling = True`, `adaptive_threshold = 0.022`, OPTIX `RGB_ALBEDO_NORMAL` denoising, and `scene.render.use_persistent_data = True`.

## Look-Dev Iteration Ledger
1. **Pass 1–2**: Diagnosed butterfly-inverted roof pitch, low-res sphere foliage, and exposed interior openings. Rebuilt foliage with real curved leaf blades/flower umbels and pulled camera to 28 mm (`16:9`) framing.
2. **Pass 3–5**: Flipped wing gables to front-facing ridges (`rot_y`), enclosed ground wall under right sunroom (`Right_UnderSunroom_SolidWall`), eliminated buried foreground pot intersection on the right driveway, and removed bright point light emitters from transmission rays.
3. **Pass 6 (Sign-Off)**: Replaced refractive window panes with architectural thin glass (`LayerWeight` Facing + Shadow Ray passthrough), added pleated amber Dusk radiance to curtains, and shifted gable roof slopes cleanly beneath the ridge cap with zero overlap seams.

## Production Outputs & Render Time
- **3 Hero Stills (`1600×900`, 64 samples OPTIX)**: Rendered in ~`29.2 s` active Cycles time (`11.17 s` Morning, `9.60 s` Golden Hour, `8.42 s` Shillong Dusk) -> exported to [`assets/cycles/still-morning.webp`](./assets/cycles/still-morning.webp), [`still-golden.webp`](./assets/cycles/still-golden.webp), and [`still-dusk.webp`](./assets/cycles/still-dusk.webp).
- **48-Frame Flythrough (`1280×720`, 36 samples OPTIX)**: Rendered along a smooth NURBS camera arc (`(-2.6, -15.6, 2.35)` to `(8.6, -14.5, 4.10)`) in `7 min 27 s` wall time (`8.11 s`–`10.06 s`/frame warm) -> exported to `assets/cycles/frames/frame_01.webp`..`frame_48.webp`.
- **Web Footprint**: Total payload across all 3 hero stills + 48 flythrough frames = **`9.25 MB` WebP**.
