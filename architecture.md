# nadiainvite — Architecture

## Overview
A single-page, fully static Persian (RTL) digital wedding invitation that recreates the
reference video (56 s, 720x1280) as an animated web page with the same music, typography,
gold frame and timing.

- **Stack:** React 19 + Vite (static build, no server, no database). Template: web-db-user
  (backend files kept unused). Output: `dist/public`.
- **Hosting:** Manus managed static hosting (root path) **and** GitHub Pages
  `https://mojtabamacan1-web.github.io/nadiainvite/` (pushed to the `gh-pages` branch).
  `vite.config.ts` uses `base: "./"` so the same build works at a root and under a sub-path.

## Key files
| Path | Purpose |
| --- | --- |
| `client/src/components/invitation/Invitation.tsx` | Stage, timeline engine (rAF), audio clock, gate, replay, sound toggle |
| `client/src/components/invitation/invitation.css` | All invitation layout/animation styles (720x1280 canvas) |
| `client/src/index.css` | `@font-face IranNastaliq`, global resets |
| `client/src/assets/fonts/IranNastaliq-Web.woff2` | Nastaliq font (font-store/font-IranNastaliq) |
| `client/src/assets/images/couple.jpg` | Intro photo supplied by the user |
| `client/src/assets/images/frame.webp` | Transparent gold filigree frame (AI-generated) |
| `client/src/assets/images/qr.png` | Navigation QR → Google Maps "تالار فرهنگیان یزد" |
| `client/src/assets/audio/music.mp3` | Music track extracted from the reference video |
| `client/public/manus-routes.json` | Route manifest: `/` |

## Timeline (seconds)
- 0–3.2 intro photo, slow push-in.
- 2.7–3.9 photo blurs (4px) under a cream veil; 3.4–4.4 gold frame fades in.
- 3.9 basmala → 4.6–6.6 names wipe from right → 5.6 surnames → 7.0 heart ornament.
- 8.4 / 11.8 / 15.4 / 19.0 poem lines → 22.6 attribution → 25.4 closing line.
- 31.5–32.3 title fades out, details fade in: 31.8 title, 33.0 date, 34.0 time,
  35.2 venue, 36.2 address, 39.4 QR, 41.4 hint, 43.6 note.
- 55.2–56.05 fade to black → replay button.

## Behaviour
- Tap-to-start gate (required for audio autoplay policies); the music starts with the timeline.
- Clock pauses while the tab is hidden and resumes synced to the audio.
- Sound on/off button; replay restarts audio and timeline.
- `?t=<seconds>` jumps to a timestamp (used for visual QA; silent).
