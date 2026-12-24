# Repository instructions

## Project overview

- This repository is a static, browser-only wiki for the jbo project. It is served directly from the repository root; there is no package manifest, build step, or framework.
- The application is plain HTML, CSS, and ES5-style jQuery/JavaScript.
- [`index.html`](../index.html) defines the layout and loads jQuery, jQuery Terminal, Marked, and `app.js`.
- [`app.js`](../app.js) owns hash routing, markdown loading, navigation, the virtual filesystem/shell, snippet execution, themes, and the optional v86 Linux console.
- Documentation content lives in [`pages/`](../pages/) and is rendered as Markdown by Marked.
- Browser-only assets include the files in [`themes/`](../themes/) and [`v86/`](../v86/).

## Before editing

- Read the relevant files in `index.html`, `app.js`, `pages/manifest.json`, and the target Markdown page before making a change.
- Preserve the existing vanilla JavaScript style. Use `var`, `function`, jQuery, and callback-style code consistently unless a narrowly scoped change clearly warrants modern syntax.
- Keep changes small and compatible with the static/GitHub Pages deployment model. Do not introduce a package manager or build system unless the request explicitly requires one.
- Do not alter the large binary assets under `v86/` unless the task specifically requires it.

## Page and navigation changes

- Keep page definitions synchronized:
  - Add or remove a page in [`pages/manifest.json`](../pages/manifest.json) when navigation should change.
  - Store page Markdown in `pages/<slug>.md`.
  - Use `slug`, `title`, and `group` fields consistently with existing entries.
- Hash routes use `#/slug`; `app.js` loads `pages/<slug>.md` by default and prefers the `file` field in the manifest.
- When changing page structure or titles, update navigation and cross-links as needed. Use relative Markdown links where possible.
- Preserve the distinction between documentation accuracy and the wiki shell/VFS behavior.

## Application behavior

- `app.js` is executed inside `$(function () { ... })`.
- `resolvePath()` defines virtual path behavior relative to `/workspace`. Keep shell commands consistent with the existing VFS and return useful terminal errors.
- Changes to virtual files require updates to both the VFS initializers and the relevant shell/VFS synchronization logic.
- The Run button executes code differently depending on mode:
  - with v86 active, it writes the snippet to `/workspace/.wiki-run.jbo` and invokes `jbo --run`;
  - otherwise, it calls `runJboSnippet()` for a limited in-browser interpreter.
- `/workspace/.dshrc` belongs only to the browser's simulated shell; do not copy or execute it in v86. The VM startup uses `/workspace/.shrc`.
- Preserve the existing hash-change and theme-change behavior.
- Theme styles must continue to use the CSS variables defined in both [`themes/dark.css`](../themes/dark.css) and [`themes/light.css`](../themes/light.css).
- External CDN dependencies are intentionally loaded in `index.html`; do not assume npm-installed libraries are available.

## Styling

- Keep global layout and shell styles in `index.html` unless they belong naturally in a theme.
- Shared theme variables belong in `themes/dark.css` and `themes/light.css`.
- When changing markup or themes, update both theme files and verify both options remain usable.
- Do not make layout changes that hide or overlap the sidebar, content area, or terminal console.

## Validation

There is no automated test suite or lint configuration.

For most changes:

1. Start a local static server from the repository root:
   ```bash
   python3 -m http.server 4173
   ```
2. Open `http://localhost:4173/` and verify normal navigation, direct hash routes, both themes, and browser console errors.
3. For content changes, verify the target page renders through Marked and check links and code blocks.
4. For manifest changes, verify every listed page appears in the correct navigation group and loads.
5. For shell or VFS changes, test `help`, `ls`, `cd`, `pwd`, `cat`, `open`, `jbo`, `clear`, and `v86` as applicable.
6. For v86 changes, verify the emulator loads, the Linux prompt appears, and `/workspace` receives the VFS files.

Use the smallest relevant validation command, for example:

```bash
python3 -m json.tool pages/manifest.json >/dev/null
curl --fail http://localhost:4173/
curl --fail http://localhost:4173/pages/<slug>.md
```
