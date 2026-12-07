# 3D assets (Blender Python, `make model`, glTF)

This file covers three folders: `map-src/**` (build scripts), `front/scripts/**` (skins, optimizer, zone bake) and `front/public/assets/**` (shipped assets). Blender scripts only build assets; they hold no game rule.

## Key files

| Path | Role |
|---|---|
| `map-src/CampusCove/build_*.py` | One versioned build script per asset, building or site |
| `map-src/CampusCove/lib_common.py` | Shared builders (`box`, `join`, `gable_roof`, `make_mat`, `Collisions`), AI model import (`import_ai_model`, `import_ai_apple_tree`, `add_ai_eyes`) |
| `map-src/CampusCove/lib_kit.py` | Building block kit that detects z-fighting and holes before export (`docs/BUILD_KIT.md`) |
| `map-src/CampusCove/lib_buildings.py`, `lib_interior.py`, `lib_site.py` | Building, interior and site pieces |
| `map-src/CampusCove/lib_skin.py` | Skinning for any body plan |
| `map-src/CampusCove/campuscove_image.py`, `campuscove_shape.py`, `clean_ai_mesh.py`, `check_ai_image.py`, `install_ai_decor.py` | The `make model` chain: concept image, shape, cleanup, concept checks, install |
| `map-src/CampusCove/texture_parts.py`, `make_texture.py` | Recolourable parts, `make texture` |
| `map-src/CampusCove/out/` | Local exports, git-ignored, may be older than the committed assets |
| `front/scripts/skins/` | Characters: `stylized.py`, `stylized_base.py` (bodies and faces), `wear.py` (clothes), `sculpt_bake.py` (hair), `clips.py` and `anim.py` (clips) |
| `front/scripts/optimize-assets.mjs`, `lightmap.mjs` | `out/` to `front/public/assets/`, lightmaps to WebP |
| `front/scripts/bake-zone.mjs`, `apply-*.mjs` | Zone bake; wiring of a site into the town (collisions, manifest) |
| `front/scripts/check-topography.mjs` | `npm run topo:check`: walk height against the drawn ground |
| `front/public/assets/world.manifest.json` | The world contract read by the front and the socket |
| `front/public/assets/zones/<zone>.json` | Zone dressing, edited in `/admin/editor` |
| `front/public/assets/variants.json`, `decor/categories.json` | Variants per item; decor categories of the editor |
| `DA3D/` | Art direction references, notes only in git |

## Pipeline

1. A versioned script builds the asset in Blender and exports to `map-src/CampusCove/out/`.
2. `cd front && npm run assets:optimize -- <category>` writes `front/public/assets/<category>/` with collisions.
3. An `apply-*.mjs` script or the zone file wires it into the world.
4. The asset is checked in the editor and in the game.

## Rules: modular assets

Use the `blender-asset` skill. Every new or rebuilt 3D asset is assembled from reusable pieces, never modelled as one block, so a piece can be reused or sold later without rework.

- Buildings: walls, floors, roofs, doors, windows, stairs and trims each come from their own parameterised builder (size, material) and stay separate named nodes in the export. A building is a composition of those pieces; the next building reuses the builders instead of copying geometry.
- Characters and NPCs: an outfit is a set of wear pieces, one per slot, built in `front/scripts/skins/wear.py` and shipped as `public/assets/wear/<slot>/<key>/`, the same format as player clothes. Never bake clothes into an NPC.
- Props and decor: a piece used in more than one place (lantern, crate, fence segment, sign) is one shared builder (`lib_common.py` or a kit module), not redrawn in each build script.
- Where a new model comes from: decor, props, plants and food items reuse an existing asset first (`front/public/assets/decor/`, `items/`), otherwise they are generated with `make model`. Clothes reuse a piece of `wear/` or are built in `front/scripts/skins/wear.py`, never with `make model`: a garment must fit and follow the body skeleton. A Blender script draws by hand only what the AI pipeline does badly: building pieces (walls, floors, roofs, doors, windows, stairs, trims) and thin, flat or simple parts (glass panes, planks, rails, fence segments, plain boxes), which come from the shared builders above. Before building anything, list each new piece with its source (existing asset, `make model` or builder) and a one-line reason.
- A new job or location ships its own asset pack in the same change, even when nothing of it is sold yet: the outfit of its NPCs (wear pieces), its building pieces with an interior players can walk into, its consumables (food items under its own group) and a decor category for the editor. The location opens with a first dressing from that pack, placed in its zone file, so it never looks empty; the user reworks it in the editor.
- One object, one model: the same item (for example an apple) uses one `model.glb` everywhere it appears.
- Variants through materials, not new models: a green and a red apple, a wooden and a metal wall, the same shirt in another colour, texture or pattern are one model with swappable materials. Build the model with named material slots so the front can change colour or texture at load time. Clothes follow the same rule so outfits can be customised later (colour already exists as `slotHexes`; texture and style come next).
- The list of variants lives in one shared file, `front/public/assets/variants.json` (item key -> variant key -> colour and texture per material slot), created with the first item that needs it. Blender scripts read it to build previews, the front reads it to apply a variant, and the backend refers to variants by the same keys. JSON, not TS, because the Python build scripts must read it too.
- Touching an existing asset: the parts you change follow this rule; the rest is not rewritten unless asked.
- Decor categories: every folder in `front/public/assets/decor/` is listed in exactly one category of `front/public/assets/decor/categories.json` (the mall editor's Decor folders; a unit test fails otherwise). When a model made with `make model` (or any new decor) is added there, put its key in the category it fits; when none fits, create a new category for it.
- Recolourable parts: every library texture and decor model map is split into its parts (bricks / mortar, planks / gaps, tiles / grout) by `map-src/CampusCove/texture_parts.py`, so the mall editor recolours a part as a whole. `make texture` and `make model` run it (name the parts with `PARTS=bricks,mortar`, largest part first; `make model` writes `parts.json` next to its `model.glb` in `out/ai/<slug>/`, copy both into `decor/<key>/`), and a rerun keeps the part names already given; after adding or changing a texture or decor model any other way, run `make texture-parts`. Outputs: `textures/<key>/mask.png` + `parts` in `texture.json`, `decor/<key>/parts.json` + `parts_<material>.png`. A map with one colour family gets no parts.
- Variety before building: when a new asset holds an array of items (fruit tree, shelf, crate, stall, bookcase, fridge) or is a new plant or natural piece (tree, bush, flower bed, rock), or when the user asks for more variety on an existing one, write a short variety plan before any build script. A single small piece (one rock, one plant) or a tweak to an existing asset does not need one.
  - The plan states a pick for each technical choice: randomness (seeded per instance or fixed hand-picked versions, rolled by the build script, the editor or the server), how many versions to ship, triangle budget.
  - It asks the user, with AskUserQuestion, only the product questions: layout (rows, messy, stacked, clustered, placement rules), item mix (which items, min / max count, empty or full states), visual variants (colours, materials, sizes).
  - Refine it round by round from the answers until the user explicitly validates it. Nothing is built before that.
  - The validated plan is saved in `design-plans/<asset>.md` (like `shelf-slots.md`) in the same change as the asset, so a later rebuild starts from it instead of asking again.
  - The questions happen in the main session before any work is handed to an agent, since agents cannot ask the user.

## Rules: smooth textures on `make model` assets

- Every model that comes from `make model` is built with the palette projection (`L.import_ai_model(..., palette=N)` in its build script, N = 4 to 8 colours; the silhouette `mask.png` comes from `ai_mask.py`), never with the raw concept image. The raw projection keeps the painted shading, noise, gradients and baked highlights of the picture, which reads as dirty patches in game and breaks the flat, soft look of the rest of the town.
- After a build, render the pieces and look at them before installing: flat colour areas, no blotches, no fake depth painted on the surface. If a piece still shows depth or noise, lower N, or rework the colours, instead of shipping it.
- Colour follows the material: metal pieces stay neutral grey (saturation 0.6, no tint), non-metal pieces (wood, plastic, paper, fabric) get a real colour, and the palette is lightened (`brightness`) when the concept image is dark or grey. Other colours of the same shape are variants, never separate models: one model with a named material, its `parts.json` and mask (`texture_parts.py model <decor folder> Box,Ribbon`), and one entry per colour in `variants.json` (`items.<key>.<variant>.<material>.parts` or `.color`). A zone item picks one with `"variant": "coral"` (the game recolours a copy of the material, see `createPropObject`; a unit test checks that every variant a zone names exists).
- Anything with thin parts (chains, wire, rails) is built in pieces: the thin part from a builder, the body from `make model`, since the mesh reduction can loop forever on them. A `make model` clean-up that runs more than a few minutes is stuck: kill it and rebuild the piece in parts.

## Rules: `make model` inputs and outputs

- Input: a prompt (`make model "a lantern"`) or the path of an image (`make model path/to/photo.png`, png, jpg, jpeg or webp, no space in the path). An image skips the concept step: it is padded to a square with a margin and resized to 1024 px in `ref.png`.
- Texture: a prompt gives a wood mesh (`DC_Wood`) and the builder projects `ref.png` later. An image (or `TEXTURE=ref`) also generates the `back` and `side` views from it (`ref_views.py`, `EXTRA_VIEWS="back side"`, empty to keep the front only) and bakes them into `model.glb` as an `AI_Ref` atlas (`ref_atlas.py`, `bake_ref_atlas.py`): faces looking at -Y read the front, +Y the back, +-X the side (mirrored on +X). The views come from Qwen-Image-Edit-2511 (4-bit, mflux) with the Lightning and Multiple-Angles LoRAs, about 3 minutes each, prompt `<sks> <angle> eye-level shot medium shot`: `back view` shows the face opposite to the one in the photo, `front-right quarter view` stands for the side (a 45 degree turn, the only side prompt that turned both the teapot and the sneaker test objects; `right side view` and `front view` copied or invented the object). Models and LoRAs must already be in the Hugging Face cache (`ref_views.py` never downloads). The back view is checked against the reference (`view_drift.py`): same proportions within 20 % and a silhouette that mirrors the reference by 85 % (scale does not matter, each view is cropped to its subject); otherwise try another `SEED=`. The side view is not checked, so look at it. A generated side or back view can still invent details, so look at `ref_back.png` and `ref_side.png` as well as `ref.png`.
- Folder: `out/ai/<slug>/`. The slug is cut at 40 characters, so two long prompts can collide: `ai_meta.py` refuses a folder whose `meta.json` holds another input, and `SLUG=name` sets the name by hand (needed when the prompt has no letters or digits). Every run deletes the previous `ref*`, `mask*`, `atlas`, `raw`, `model` and `collision` files first, so a failed step never leaves an old model behind, and ends by writing `meta.json` (input, seed, view, height, triangles, shape settings, texture).
- Every image, generated or given, is refused when its subject touches the image edge (the object is cut), in `ai_mask.py`.
- Install: `make model-install "<prompt or image path>" KEY=lantern CATEGORY=lighting` copies `model.glb`, `collision.json`, `parts.json` and `parts_*.png` into `front/public/assets/decor/<KEY>/` and lists the key in that category. It never overwrites a folder and never lists a key twice. It makes no `preview.png` and does not cover items (`items/<group>/<key>/`).
- Tests: `make model-test` (cleanup, atlas faces and UVs, views check, meta, install).

## Rules: `make model` anti-patterns

The texture is the concept image (`ref.png`) projected flat along one axis, and Hunyuan only rebuilds the shape. So a model is only as good as its concept image. Look at every `ref.png` before the 3D step and regenerate with another `SEED=` when one of these shows:

- Wrong anatomy: extra or missing legs, two heads, more than two eyes, a fifth leg made of a tail, legs fused into one block, a beak and a snout on the same head.
- Wrong view: a model textured from its images (`TEXTURE=ref`) starts from a strict front view (`VIEW=front`, the default then), because the generated back view is checked against a mirror of the reference and a three-quarter or ambiguous reference (two spouts, one on each side) fails that check or gives a back that does not match; a reference you supply yourself must be a front or strict profile view too. Anything rigged or animated (animals) is made with `VIEW=side` (strict profile facing right, legs apart); a three-quarter image projected sideways shifts the face onto the neck and turns the body along the depth axis.
- Extra objects: ground disc, soil, pot, grass tuft, shadow, fence, a second animal, text. Add "no soil, no pot" style words or regenerate.
- Painted details that must move, be recoloured or stay readable on their own (fruit on a tree, eyes, buttons): the mesh will not have them as geometry, and small ones vanish in the projection. Model them as separate pieces (apple trees: `lib_common.import_ai_apple_tree`; animal eyes: `lib_common.add_ai_eyes` finds the pupil in `ref.png` and places a glossy eye on both sides of the head).
- Flat 2D illustration: Hunyuan needs shading to read the volume; the `side` view asks for a 3D render.
- Rim light, outlines and white highlights along the silhouette: they get stretched over the faces seen side-on. Animals project a posterized image (`palette=<colours>` in `project_ref_image`: the rembg silhouette `mask.png`, edge pixels replaced by the interior, each pixel snapped to a small k-means palette), so a stretched face only repeats a body colour.
- Too few triangles or the turbo shape model: decimating an animal to about 1200 triangles gives visible facets and breaks the colour patches. Animals are made with `SHAPE=hunyuan3d-dit-v2-0 STEPS=30 OCTREE=384` and 3000 to 6000 triangles.

- Hard skin weights: an animal is never skinned with one-hot weights per region or "nearest leg inside a radius": the cut at the top of the leg folds the thigh into shards. Skin it with `lib_skin.skin_mesh` (long edges split, weld, bone regions, contacts between limbs handed to the body, gaussian spread along the surface limited to related bones, 4 influences). It refuses a joint that would tear or two limbs that would move as one, and `make animal-skin-test` covers a worm, fish, bird, tiger, octopus and every shipped animal. Details in `docs/animation/playbook.md` §1.2.

For animals, `make model ... VIEW=side CHECK=quadruped` (or `CHECK=biped`) also checks the concept image automatically (one subject, wider than tall, the right number of legs on the ground) and stops before the 3D step when it fails; `make model-checked` retries with the next seeds. After the 3D step `build_barnyard.py` refuses a body that is not lengthwise along the view. Clip rules (hock and bird ankle fold point-backward, the foot goes forward) are in `docs/animation/playbook.md`.

## Decisions

Each line is a standing constraint. The full story and status are in `.claude/rules/roadmap.md` under the named section.

- **Look.** Textured low-poly, simple shapes, slightly bevelled edges, soft pastel colours, base colour and roughness only (`docs/ASSETS_STYLE_GUIDE.md` §1). Believable, not goofy, not too colourful (2026-11-19).
- **AI or builder, said up front (2026-11-09).** `make model` is for rich organic shapes. Thin, flat or simple parts and every building piece come from shared builders. Each piece of a plan is labelled with its source and a one-line reason.
- **Everything is made locally (2026-11-10).** No bought pack, no paid or cloud tool, no hand rigging, no hand keying. `make model` runs on this machine only.
- **A reference before every asset (2026-12-07).** Before building or generating an asset, find a reference model or picture on Fab, Sketchfab or a similar library. Free references only, whatever their licence: a reference is looked at, never shipped. With no reference found, stop and tell the user, who will look for one. Reason: a reference gives a better result than a description alone.
- **Concept images before a new look (2026-11-17).** Four or five generated directions in `docs/mockups/<topic>/`; the user picks from pictures. Favour tintable, selectable variants over one fixed look.
- **A new zone starts with an artifact (`global.md`).** No script or asset before an explicit go.
- **A zone ships with its pack and a first dressing (2026-11-10).** The dressing goes in the zone file, never in the build script; the user reworks it in the editor.
- **Characters (2026-11-07, 2026-11-08).** One shared 21-bone skeleton for both bodies, every face, build, hair and garment. Target look: stylized low-poly with believable proportions. Faces are drawn on the head surface, hair is big clean volumes. Roadmap: Character creator.
- **Sculpted haircuts (2026-11-10).** Each haircut keeps its low-poly mesh and rig, wrapped onto a sculpt from an original concept image, locks baked into a normal map. Faces stay drawn.
- **Animals.** Rig and clips reuse a CC0 Quaternius animal when one fits (chicken); the six farm animals carry their own rig from `build_barnyard.py`. All are skinned by `lib_skin.py` (2026-11-17). Roadmap: Farm animals.
- **Animation is code (2026-11-10).** Clips are phase functions in the build scripts, written by the `animator` agent from `docs/animation/`.
- **Regeneration keeps keys and paths (2026-11-11).** An asset rebuilt with `make model` ships at the same key, reviewed on a before and after sheet.
- **No price tags (2026-11-14).** No tag board, tag post mesh, `tag` or `priceTags` field in any build script or zone file (`global.md`).
- **Shop furniture is decor props (2026-11-10)**, not baked into the interior.
- **Houses (2026-11-14).** Inner doorways at least 1.0 m; every room reachable by a walker 0.95 m wide. The house build checks both.
- **Compression.** Models ship with Draco. Morph targets will need meshopt, since Draco cannot carry them. Lightmaps are baked as JPEG and shipped as WebP q85 at full size.
- **Blender sessions.** Inspect and iterate in a dedicated scene of the live Blender file through the MCP, then keep a headless script for the reproducible batch. Preview renders run headless: EEVEE through the MCP is very slow.
- **References are inspiration only.** Nothing from `DA3D/`, a store or a reference file enters `front/public/assets/`. The repository is public.

## Budgets

| Type | Triangles |
|---|---|
| Decor piece | about 600; shipped median 476, largest 1,368 |
| Job tool | 500 to 700 |
| Animal | 3,000 to 6,000 |
| House exterior | about 1,100 |
| House interior | about 5,200 |
| Work building | interior up to about 12,000, exterior under about 2,500 |
| Executive home interior (B lots) | 9,000 |
| Villa interior (A lots) | 12,000 ceiling |

Material prefixes: `IN_` interior, `EX_` exterior, `DC_` decor, `TW_` town.

## Never do

- Never copy a mesh, texture or material from a reference, a store asset or another game.
- Never buy or import an asset pack.
- Never build or generate an asset without a reference.
- Never use `make model` for clothes, building pieces or thin, flat, simple parts.
- Never bake clothes into an NPC or a character.
- Never ship a second model of the same object, or a new model for a colour or material variant.
- Never project the raw concept image on a model; use the palette path.
- Never use a three-quarter concept image for anything rigged; use `VIEW=side`.
- Never skin with one-hot weights; use `lib_skin.skin_mesh`.
- Never decimate an animal to about 1,200 triangles or use the turbo shape model for it.
- Never add a price tag in any form.
- Never place dressing in a build script.
- Never start a zone before the artifact has an explicit go.
- Never edit a shipped file by hand: change the script and rebuild.
- Never trust `out/`: after `assets:optimize -- <category>`, run `git status` on that category and restore every folder you did not rebuild on purpose.
- Never run `read_homefile` in the live Blender or touch the user's own scenes.
- Never commit a file of `DA3D/` other than its `.md` notes.

## Sources of inspiration

| Source | Used for | Limit |
|---|---|---|
| Just Create Studios (justcreate3d.studio) | Target look of the characters: proportions, clean locks, soft shading | Style reference only; no pack bought, no character copied |
| `apocalypse_free.blend` (given by the user, not in the repository) | Simple clean head, drawn face, hair as big volumes | Licence unknown: inspiration only, no mesh copied |
| Quaternius animal packs, `docs/quaternius/` | Animal skeletons and clips | CC0; our own mesh on their rig |
| `DA3D/` (a town model from Fab comes next) | Next art direction: map, buildings, lights, mood | Inspiration only; store assets may not be redistributed |
| Fab, Sketchfab and similar free libraries | A reference for each new asset | Free only, any licence; looked at, never shipped; files stay in `DA3D/` |
| `houses/house_01/preview.png`, `decor/wooden_chair/preview.png` | In-house reference for an exterior and a piece of furniture | None |
| `docs/research/luxury-suburban-houses` | Cove Heights houses | Research notes |
| `docs/mockups/robot-concepts/` | The five sport robot directions | Our own concept images |
| Named real-world styles | Colonial villa, Lowcountry house, shingle harbor house, neoclassical police station, Irish pub, Storage Wars warehouse, smartwatch | Style only |
| Kit Kat Club cabaret | Tone of the pub's secret cellar | Suggestive humour only: clothed characters, no nudity, no explicit scene, no adult-toy or fetish model |

A new reference gets a `.md` note in `DA3D/`: where it comes from, its licence and what to take from it.

## Docs, skills, agents

- Docs: `docs/ASSETS_STYLE_GUIDE.md`, `BUILD_KIT.md`, `OPEN_WORLD.md`, `CHARACTER.md`, `ANIMALS.md`, `GATED_COMMUNITY.md`, `MALL.md`, `MALL_EDITOR.md`, `docs/animation/` (skeleton contracts and playbook), `front/scripts/skins/README.md`, validated plans in `design-plans/`.
- Skills: `blender-asset`, `threejs-asset-pipeline`, `level-design`.
- Agents: `animator` (skeletons and clips), `topographer` (relief and walk height), `civil-architect` (site layouts, roads, lots).

## Checks

- `make model-test`, `make animal-skin-test`, `make texture-test`.
- `cd front && npm run skins:check`, `npm run wear:check`, `npm run topo:check`, `npm run test:unit` (decor categories, no price tags).
