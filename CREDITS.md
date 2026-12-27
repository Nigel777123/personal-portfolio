# 3D Asset Credits

All 3D scenes and models used in this portfolio are compressed with Draco geometry compression and WebP textures via `@gltf-transform/cli`.

| Asset | File | Notes |
| --- | --- | --- |
| F1 Pit Garage Scene | `public/models/f1_garage.glb` | Source: `f1-pit-garage-free-scene/source/F1_Garage.glb` (Draco + WebP optimized) |
| Formula 1 Race Car (RB22) | `public/models/rb22.glb` | Draco + WebP optimized; decal alpha channels patched at runtime |
| Albert Park Circuit (Melbourne 2018) | `public/models/melbourne.glb` | Source: `albert-park-circuit-melbourne-2018-layout/source/melbourne.glb` (Draco + WebP optimized) |
| Skybox Dome | `public/models/skybox.glb` | Daytime sky dome for the racetrack world |
| Procedural Garage Props | `src/components/garage/GarageProps.tsx` | Helmet stand, driver locker, pit-wall monitors, compound tyre stack, team radio box, headset & door handle built procedurally in Three.js |
