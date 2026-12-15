# Hosting (git import, no settings needed)

`main` is a static HTML/CSS/JS prototype (`index.html`, `css/`, `js/`). No build step.

| Host | How | Settings |
|---|---|---|
| **Vercel** | Add New → Project → import `ceoraynuc/tds` | none (already live: https://tds-two-zeta.vercel.app) |
| **Netlify** | Import from Git | none (publish directory = repo root) |
| **Railway** | New Project → Deploy from GitHub repo | none: no build step; `npm start` serves the folder on `$PORT`. Settings → Networking → Generate Domain |
| **Wasmer** | Deploy → Import from GitHub | none (`package.json` at the root; `Staticfile` says `root: .`) |
| **GitHub Pages** | Settings → Pages → Deploy from branch `main` / root | — |

Local: `npm install && npm start` → http://localhost:3000
The full-stack version (Next.js + Postgres, see `backend/ARCHITECTURE.md`) is not built yet; it will need a database on the host.
