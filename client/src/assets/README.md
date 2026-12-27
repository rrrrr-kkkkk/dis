# Lumi Assets

This directory is the single source of truth for Lumi's original UI assets.

Place the supplied asset files in their corresponding directories, retaining the original filenames and contents:

- `icons/` — original SVG icons
- `illustrations/` — original SVG and PNG illustrations
- `brand/` — original logos and favicon
- `tokens/` — original `tokens.css`

Preserve the original `README.txt` if supplied. Do not replace original icons, illustrations, fonts or design tokens with online alternatives. Keep SVG icon colour as `currentColor` and use the supplied CSS variables for themes, spacing, radius and timing.

The asset directories are populated from the supplied design pack. Missing assets are omitted from the interface rather than replaced with unrelated visual elements.
