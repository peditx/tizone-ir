# Partizone — Parsa Alemahmoud

Cinematic, two-state portfolio site for **Parsa Al-Mahmoud** (video editor & director), to be deployed at **tizone.ir**. Built with Vite + React + TypeScript, i18next (فارسی / English), Tailwind CSS and the Web Animations API.

## Run locally

1. `npm install`
2. `npm run dev` → http://localhost:3000
3. `npm run lint` — type check
4. `npm run build` — production build into `dist/`
5. `npm run preview -- --port 4173` — serve the production build (also registers the service worker)

## Notes

- Persian typeface is **Dana FaNum**, bundled locally in `public/fonts/` (no CDN dependency).
- PWA: `public/manifest.webmanifest` + `public/sw.js`, registered only in production (`src/main.tsx`).
- Icons are generated from `public/icon.svg` into `public/*.png`.
- Showreel and project thumbnails currently use the original cinematic media from `src/mediaEngine.ts`. Replace `VIDEO_URL` / plate URLs with Parsa's own videos and stills when available.
- Project copy is taken from the live tizone.ir portfolio (music video, brand commercial, short film "Echoes"); its project embeds still use placeholder Aparat IDs.
