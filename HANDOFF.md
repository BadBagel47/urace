# HANDOFF

Rules version: 1.18
Inventory: 2026-12-16
Project language: English (default for new projects per global rules; waiting for user confirmation in D-001).
Publishing method: Not configured yet (public repo, no GitHub Pages or workflows yet — waiting for user decision in D-002).

## Current state

- 2026-12-16: Initial inventory completed on empty public repo `BadBagel47/urace`. Adopted global agent rules v1.18 (`AGENTS.md`, `HANDOFF.md`, `BACKLOG.md`) and documented the *NO PLATES*-inspired racing/city architecture plan in `docs/plan.md` plus `README.md`.
- No application code exists yet; waiting on user answers to Q4–Q7 (`D-001`, `D-002`) and go-ahead on the proposed runs in `BACKLOG.md`.

## Next steps

1. Get user answers to Q4–Q7 (`D-001`, `D-002`) and run approval for Group A (and optionally B–C).
2. Record choices under Decisions and start implementing approved run groups.

## Documentation map

- [README.md](README.md) – brief project overview.
- [docs/plan.md](docs/plan.md) – full game concept, visual pipeline, modular city architecture, and web/licence guardrails.

## Decisions

None recorded yet. Pending user choices tracked in `BACKLOG.md` (`D-001`, `D-002`).

## One-time actions

- Done (verified 2026-12-16): Dependabot vulnerability alerts (`HTTP 204`), Dependabot security updates, Secret scanning, and Push protection are all already enabled.
- Later (once code is added): enable CodeQL default setup at `https://github.com/BadBagel47/urace/settings/security_analysis` (required for public repos).
- Pending (after D-002): enable GitHub Pages or configure Cloudflare Pages depending on chosen publishing method (coordinate with `BadBagel47/trythis-infra` if a shared domain/account resource is used).

## Environment notes

- 2026-12-16 (cloud session):
  - Repo attached to project via `attach_project_resource`; direct push to `main` verified working (update if push fails).
  - Tools available: Node 22, npm, git, `gh` CLI (authenticated as `BadBagel47`), Chrome Modern Web Guidance skill/plugin, headless browser subagent / Chrome DevTools MCP (note: software WebGL in headless mode can be slow on heavy 3D shaders; real phone/device testing must be done by the user).
  - Cannot read private repo `BadBagel47/trythis-infra` (HTTP 403); questions for `trythis-infra` must be given to the user as ready-to-copy text per global rules section 1.
  - Cannot modify GitHub repository settings via API (HTTP 403); security settings and Pages activation require user action.
  - Public repo `BadBagel47/trythis-design` is readable (no published base design v1 yet as of 2026-12-16).

## Pending adaptation

None (new empty repository; `WEB.md` basics will be built in from the start in `F-001`).
