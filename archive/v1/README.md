# Atelier • BP–01
Unzip this folder first. Use Python 3.10+ on a personal desktop. No Python packages required.

## Start
In this folder run `python3 studio.py` on macOS/Linux or `py studio.py` on Windows. The terminal prints a private loopback URL and opens the editor. Keep the terminal running. Ctrl+C stops it. Never forward the port. If using the offline Atelier.html, open it directly. It cannot call local programs.

## Optional ChatGPT assistance
Install the current Codex CLI from https://developers.openai.com/codex/cli/ and run `codex login` with ChatGPT. Verify with `codex login status`. Run the editor in the same operating system and account. Use `python3 studio.py --codex "/absolute/path/to/codex"` for a trusted custom executable. Windows users can substitute py for python3. Check CLI only checks login status. It does not run inference.

Try “Set diameter to 39.5 mm, use Atlantic and Rubber, preserve all other fields.” Select Propose changes. Inspect every difference and choose Apply or Discard. Undo and save the result. The CLI runs once per proposal from a temporary directory with read-only sandbox, ephemeral mode and structured output. The bridge removes common API key environment variables, skips user configuration, requires a ChatGPT login status and sends the request, field definitions and parameter values via stdin. The service needs internet and uses plan allowance. Authentication or organization settings can prevent this. Do not enter confidential information. If the CLI cannot start, check that it is current, that its own login directory is writable, and that normal codex exec works. The editor remains usable manually.

## Design and output
Switch tabs to reveal case or train parameters. Drag to pan, zoom with +/−, and use Fit. Save a JSON snapshot before closing. Open restores one snapshot. No autosave. SVG exports the full selected elevation at nominal scale, independent of zoom. Turn dimensions off for artwork. The drawing is schematic. SCAD exports the dimension-driven body, lugs, crown, guards and temporary strap holes. Dial finishes and bracelet styling are drawing-only. Install https://openscad.org/ on PATH or set OPENSCAD to the executable path for Fit STL. Alternatively open the SCAD in OpenSCAD, press F6 and export STL. A default 40 mm STL is included. Slice in mm and verify dimensions before printing. Solid mock-up only, no working internals.

## Movement assumptions
The four meshes are shown separately. The center makes one turn per hour. The 4 Hz Swiss lever target assumes 15 teeth and 2 beats per tooth. The two middle pairs need equal distances for coaxial seconds. Ideal hours equal drum turns times barrel teeth divided by center pinion teeth. These are geometric checks only. No donor movement, actual gear tooth design, escapement, automatic works, physical testing, machining tolerances or production release is included.
