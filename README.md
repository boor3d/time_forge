# Time Forge

## Windows quick start
Double-click **TimeForge.cmd** inside this folder. No npm build needed.
- **1** starts the local editor with design chat. Requires Python 3.10+. In the chat, pick **Claude** or **Codex**. If it isn't ready, press the Install or Sign in button there and finish in the window that opens. Claude needs a paid Claude plan (the free plan doesn't include Claude Code), Codex uses your ChatGPT login. You can switch between them mid-conversation. Leave the terminal open. Enter sends a message, Shift+Enter starts a new line. Only Apply changes the watch. The tab holds your conversation in memory. The last 12 entries (up to 1,600 characters each) accompany your current design. You can keep editing while the model answers. Its proposal then changes only the fields it touched. A message that fails returns to the box so you can send it again. New chat clears that context. Download under Export stores parameters only.
- **What the chat can do.** The model sees every setting with its limits and current value, the design checks, saved versions and what you are looking at. It can change any setting, and it can also use the studio: turn the view, hide parts, explode or cut open the watch, start from a preset, save or load a version, undo and export. Design changes wait for Apply. View changes, saved versions, undo and exports happen straight away. If its answer would not work, for example because a setting is hidden by another one, it gets one chance to correct it.
- **Engraving** covers the caseback ring, the centre of a solid caseback, the case side, the ring around the dial and the crown cap. It is lettering on the surface of the visual model, not a cut in the STL.
- **Select area** lets you draw a box on the watch, in 3D or on a drawing. It opens a separate chat for that area that can only change the settings of the parts inside the box. The part buttons in the chat add or remove parts. Click a numbered box or its chat to return to it. Areas and their chats last until you close the tab. groups.json assigns each setting to a part.
- **2 / 3** start or resume Codex in the project. **4 / 5** start or resume Claude Code in the project. Use **7** for Claude subscription login. If prompted for login, finish it and select the desired session again. Coding agents can modify files with their own permission controls. They do not see unsaved browser edits. Save the design JSON into this folder and name it in your prompt to work with it. Rebuild the standalone page with `py -3 build.py` after editing sources.
- **8** opens the offline editor. No sign-in needed.

Install [Codex CLI](https://developers.openai.com/codex/cli/) or [Claude Code](https://code.claude.com/docs/en/setup) and restart the launcher. Choose a provider account login instead of entering API keys. The launcher clears common API credentials for this process only. Check subscription limits, extra usage and custom provider settings in each native client. No credentials go into this repository. Native sessions and editor conversations are independent.

The current Atelier 3D editor lives at the repository root. Open Atelier3D.html directly or run `py -3 studio.py` on Windows for the optional local integrations. Run `python build.py` after rebuilding the renderer or changing the UI to refresh the standalone editor. Earlier BP-01 source and Atelier v1 are under archive/.

# Atelier 2 • BP-01 3D Studio

Open Atelier3D.html in a current WebGL 2 browser for local design. No install or internet required for the standalone file. If a preview window blocks scripts, save the file first and open in a browser. For the local Codex bridge or direct STL rendering, run studio.py as described below. You can open version 1 design JSON files.

## Workflow
The panel on the right has four steps. You can move between them in any order.
1. **Start** picks a style, reopens a saved design or opens a design file. A style changes the look and keeps your sizes and text.
2. **Design** edits one part at a time. Click a part of the 3D watch or its name in the panel. Settings are grouped under headings such as Size or Text, and settings that do not apply stay hidden. For example, a custom colour appears after you choose Custom.
3. **Check** lists design problems with a link to the part that fixes each one, plus the main measurements. The number on the step is how many problems are left.
4. **Export** has every file you can make, with what each one is for.

**Chat** opens the design chat beside the watch. **Save** (Ctrl+S) keeps the design under Start in this browser.

## Edit the watch
- **Hide**, **Only this** and **Reset** act on the selected part. Pictures and GLB follow what is shown, and Export says when parts are hidden, exploded or cut.
- **Bracelet** shows the whole bracelet or strap with its clasp, sized by the wrist setting. **Short bracelet** leaves only the first links so you can focus on the watch. Back and Explode do this by themselves.
- **Run** starts the watch: hands, wheels, balance and rotor turn at their real relative speeds. **Night** turns the lights out so only the luminous paint glows.
- **Cutaway** slices the watch from the crown side. **Measure** gives the distance in mm between two points you click, always as assembled.
- **Undo** and **Redo** hold 100 steps (Ctrl+Z, Ctrl+Shift+Z).
- **Saved designs** under Start lists what differs from the current design. The current design is also restored when you reopen the editor. Use Download under Export for a file you can move or back up.
- **Design checks** point out problems such as low contrast or a GMT bezel without a GMT hand. The case diameter limits the crystal, lug span and strap width, and the editor says when it holds one back.
- Case SCAD and Fit STL include crown size and position, guards and pushers. They leave out lug curve, crystal shape and all styling.

Design files from earlier versions still open. Missing settings use the defaults.

## Inspect the watch
Drag to orbit, scroll or pinch to zoom and right-drag to pan. Studio restores the camera. Front, Crown and Back are inspection presets. Move Light to turn the simulated studio reflections. Explode separates the design layers and shows a Spread slider to adjust that separation. Click it again to reassemble. Changing a preset preserves your physical dimensions. Open the Front, Dial, Section and Gears drawings for flat views and gear ratios.

The view sharpens for a moment after you stop moving: up to 96 frames are averaged into soft shadows, contact shading and clean edges. Slower graphics hardware uses 32. PNG always waits for the finished image.

PNG captures the current transparent view. GLB exports the styled model with its current separation, converted from mm to meters. The viewing environment is separate, so lighting can vary by viewer. The solid STL and SCAD wrist blanks are independent manufacturing studies. Their proportions follow the dimension controls, with simplified lugs, crown and case. They exclude the decorative features. The caseback display is an artistic indication of gears. The Gears drawing shows the working arrangement. The band is a partial length study without a clasp. Fit, optical effects, contact, physical finish and water resistance are unverified.

The GLB is about 27 MB because every link and movement part is modelled. Hide parts or use the short bracelet for a smaller file.

## Build the watch for real
The case, dial and hands are built around a bought movement, chosen under Movement. The default is the Sellita SW200-1. Its published sizes, their source and what still needs the maker's own drawing are in movements.js. The Section drawing, the design checks and all manufacturing files come from one set of parts in construct.js.

**Manufacturing package** under Export is a zip with one folder per supplier:
- a specification with fits, clearances when tolerances add up, colours, assembly order, tests, steps to production and a list of open items
- a STEP assembly and a STEP file for each part, in mm
- one drawing page per part with tolerances and the sizes to measure, plus an inspection sheet with blank columns for five samples
- a parts list, and print artwork for the dial and bezel with the lettering turned into outlines

**CAD engine.** The page alone writes simple shapes: square lugs, no crown hole, no grips or lettering, and plain blanks for the end links and clasp. Press **Set up** under Export once to install OpenCascade (the cadquery-ocp package) in `.time-forge/cad` in your home folder. It needs 64-bit Python 3.10 to 3.14, downloads about 200 MB and uses about 1.1 GB. After that the package has the finished shapes, and every pair of parts is checked for collisions in a fit report. Delete that folder to remove it.

Other movements: Sellita SW330-2 (GMT), SW260-1 (small seconds), SW510 (chronograph), Miyota 9015 and Seiko NH35. **Own design** keeps the movement study from the Gears drawing, which has no plates, bridges or shock protection and cannot be made.

A metal bracelet comes as real parts: end links, rows of links on pins, and a folding clasp that a bought one of the same size can replace. Rubber, leather, NATO and mesh bands are bought by size, so the parts list has an order line for them. Dive and GMT bezels have a click spring, a ratchet and a retaining wire. Lettering on the caseback, case side and crown is cut into the finished shapes.

Not in the files: bezel fluting, the date magnifier, the lettering on the ring around the dial, and dial feet for the SW260-1 and SW510. Each package lists what your design is missing. Tolerances are starting values for suppliers to confirm. Water rating and strength are calculated, never tested. BP01-Fit.stl is older than the current crown height, so render a new one from Export.

## Source
model.js is the editable 3D source. It uses watchparts.js for the selectable parts, shapes.js for geometry helpers, bracelet.js for the bracelet, straps and clasps, movement.js for our own movement seen through the back (laid out from caliber.js), bought.js for the bought movements (laid out from Sellita's SW200-1 documentation), render.js for the studio lighting and progressive renderer, plan.js for the 2D drawings and inspect.js for picking, cutaway and measuring. editor.js is the settings panel. fields.json lists every setting and groups.json maps each one to its part, so add new settings to both and the chat can use them. layout.json sets the part families and the headings inside each part. Settings it does not list appear under More. If a setting only matters when another one is set, add it to `shown` in editor.js. assistant.js holds the chat's list of studio actions, and engraving.js the engraved lettering. caliber.js is the movement as data: wheel positions, tooth shapes, angles at any time and collisions. movements.js lists the movements you can buy. construct.js turns a design into parts, band.js adds the bracelet and clasp, step.js writes the simple STEP files, cad.py builds the finished ones, package.js, artwork.js and zip.js make the manufacturing package and drawings.js draws the section, gears and part pages. engine.js is bundled with Three.js 0.169.0 and its license is included. To rebuild after editing the renderer run npm install three@0.169.0 esbuild then npx esbuild model.js --bundle --minify --outfile=engine.js. studio.py serves ui.html with the engine, SCAD template and fields embedded. The packaged standalone copy is a snapshot.

# Atelier • BP–01
Unzip this folder first. Use Python 3.10+ on a personal desktop. No Python packages required.

## Start
In this folder run `python3 studio.py` on macOS/Linux or `py studio.py` on Windows. The terminal prints a private loopback URL and opens the editor. Keep the terminal running. Ctrl+C stops it. Never forward the port. If using the offline Atelier.html, open it directly. It cannot call local programs.

## How the chat calls a model
Each message makes one headless call to the CLI you picked, `claude -p` or `codex exec`, using that CLI's own login and plan limits. Neither gets any tools or access to your files. API keys in the environment are ignored so nothing is billed per call. Use `--claude` or `--codex` with a path to run a CLI from somewhere else. The Codex details:

Install the current Codex CLI from https://developers.openai.com/codex/cli/ and run `codex login` with ChatGPT. Verify with `codex login status`. Run the editor in the same operating system and account. Use `python3 studio.py --codex "/absolute/path/to/codex"` for a trusted custom executable. Windows users can substitute py for python3. Check CLI only checks login status. It does not run inference.

Try “Set diameter to 39.5 mm, use Atlantic and Rubber, preserve all other fields.” Select Send. Inspect every difference and choose Apply or Discard. Undo and save the result. The CLI runs once per message from a temporary directory with read-only sandbox, ephemeral mode and structured output. The bridge removes common API key environment variables, skips user configuration, requires a ChatGPT login status and sends the request, last 12 chat entries, field definitions and parameter values via stdin. The service needs internet and uses plan allowance. Authentication or organization settings can prevent this. Do not enter confidential information. If the CLI cannot start, check that it is current, that its own login directory is writable, and that normal codex exec works. The editor remains usable manually.

## Design and output
Switch tabs to reveal case or train parameters. Drag to pan, zoom with +/−, and use Fit. Save a JSON snapshot before closing. Open restores one snapshot. No autosave. SVG exports the full selected elevation at nominal scale, independent of zoom. Turn dimensions off for artwork. The drawing is schematic. SCAD exports the dimension-driven body, lugs, crown, guards and temporary strap holes. Dial finishes and bracelet styling are drawing-only. Install https://openscad.org/ on PATH or set OPENSCAD to the executable path for Fit STL. Alternatively open the SCAD in OpenSCAD, press F6 and export STL. A default 40 mm STL is included. Slice in mm and verify dimensions before printing. Solid mock-up only, no working internals.

## Movement assumptions
The four meshes are shown separately. The center makes one turn per hour. The 4 Hz Swiss lever target assumes 15 teeth and 2 beats per tooth. The two middle pairs need equal distances for coaxial seconds. Ideal hours equal drum turns times barrel teeth divided by center pinion teeth. These are geometric checks only. They apply to Own design only.
