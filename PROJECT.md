# QR Studio

A **mobile-first, frontend-only** QR code maker and scanner built with React + Vite + Tailwind CSS, later wrapped with Capacitor for Android.

---

## Features

| Feature | Detail |
|---|---|
| **QR Types** | UPI, URL, Text, Wi-Fi, WhatsApp, Email, Phone, Contact (vCard) |
| **Styled QR** | `qr-code-styling` library, error correction level **H** |
| **Scan Check** | `jsQR` — verify generated QR decodes correctly |
| **Exports** | PNG, SVG, PDF |
| **Scanner** | Camera-based QR scanner via `jsQR` |
| **History** | Saved in `localStorage` |
| **Image-style QR** | Embed logo/image inside QR |
| **Android** | Capacitor wrapper (future milestone) |

---

## Tech Stack

- **React 19** + **Vite** + **TypeScript**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- `qr-code-styling` — styled QR generation
- `jsQR` — QR scanning & verification
- `jspdf` — PDF export

---

## Project Structure

```
src/
  components/     # UI components (one file per component)
  pages/          # Route-level pages
  hooks/          # Custom React hooks
  lib/            # Pure utilities (qr, export, scan, history)
  types/          # TypeScript interfaces
```

---

## Development Rules

> **Keep changes small** — touch only the files needed for the task at hand.
> **Keep replies short** — one paragraph max unless detail is explicitly requested.
> **Incremental PRs** — each commit should do one thing and pass lint/build.

---

## Roadmap

1. [ ] Scaffold layout + routing
2. [ ] QR generator form (all 8 types)
3. [ ] Styled QR preview with `qr-code-styling`
4. [ ] PNG / SVG / PDF export
5. [ ] jsQR scan-check on generation
6. [ ] Camera scanner page
7. [ ] History page (localStorage)
8. [ ] Image/logo embed mode
9. [ ] Capacitor Android wrapper
