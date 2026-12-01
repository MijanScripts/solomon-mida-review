# MIDA Review

A fully static, frontend-only site (no backend). Vanilla HTML/CSS/JS, bundled with Vite.

## Requirements
- Node.js 18 or newer

## Run locally
```bash
npm install
npm run dev
```
Open the URL printed in the terminal (usually http://localhost:5173).

## Build for production
```bash
npm run build
```
Output is written to `dist/`. Preview it with `npm run preview`, or upload the contents of `dist/` to any static host (Netlify, GitHub Pages, Vercel, S3, etc.).

## Structure
- `index.html` – page markup (all pages, hash-routed)
- `src/styles.css` – all styles (light/dark theme, responsive layout)
- `src/stack-labels.js` – mobile table label helper
- `src/main.js` – routing, cost chart/table, poll logic

## Notes
- Fonts (Archivo, Source Sans 3) load from Google Fonts, as in the original; offline they fall back to system fonts.
- Poll votes are stored in the browser's `localStorage` only (demo behaviour, as in the original). A shared poll would need a server, which is outside this frontend-only export.
