[![client static checks](https://github.com/darrenjaworski/multiplayer-chess/actions/workflows/client-static-checks.yml/badge.svg)](https://github.com/darrenjaworski/multiplayer-chess/actions/workflows/client-static-checks.yml)

# Multiplayer chess: client

React + Vite + Redux Toolkit. See the [project plan](../README.md), and `CLAUDE.md` at the repository root for the architecture.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run tsc` | Type-check |
| `npm run lint` | ESLint, plus Prettier's format check |
| `npm test` | Vitest in watch mode |
| `npm run test:report` | Run the tests once |
| `npm run test:coverage` | Run the tests once with a coverage report |

## Configuration

- `VITE_WEBSOCKETS_URL`: the server's address for REST and Socket.IO, for example `http://localhost:8000`. Without it, local play still works.
- `VITE_BASE_PATH`: the sub-path the app is served from. The GitHub Pages deploy sets `/multiplayer-chess/`; it defaults to `/`.
