# DA3D: art direction references

This folder holds the 3D models and pictures that set the next art direction of the game: the map, the buildings, the lights and the mood.

## What goes here

- Reference models: `.glb`, `.gltf` (with its `.bin` and textures), `.blend`, `.fbx`.
- Screenshots, renders and mood pictures.
- One `.md` note per reference: where it comes from, its licence, and what to take from it (shapes, palette, light, density).

## Rules

- References are inspiration only. No mesh, texture or material from this folder is copied into `front/public/assets/`; the game assets keep being built by our own scripts.
- Only the `.md` notes are committed. Every other file stays on this machine (see `.gitignore`): the repository is public, and assets from stores such as Fab may not be redistributed.
- A new zone or look based on these references still starts with an artifact validated by the user (see `.claude/rules/global.md`).
