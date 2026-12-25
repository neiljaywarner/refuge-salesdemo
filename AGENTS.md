# Refuge Sales Demo — Agent Guidelines

1. **Public Repo & Honesty Hygiene:** Keep `noindex, nofollow` and the "Demo, not live yet" banner intact. Never commit secrets, PII, personal email addresses (only role addresses `sales@refugesite.com` and `support@refugesite.com` are allowed), private partner names, or production repository links.
2. **Single Source of Truth (`src/proposed_offer.json`):** Read proposed pricing, disclaimers, roadmap buckets, and coming-soon copy from `src/proposed_offer.json` in `build.mjs`; never duplicate those strings in templates or `src/site.js`.
3. **Strict CSP (`style-src 'self'`):** Never add inline `style="..."` attributes in HTML or `.style.` DOM mutations in `src/site.js`; use CSS classes and custom properties in `src/style.css`.
4. **Concise Modern Dart (`contact/`):**
   - Keep `contact/pubspec.yaml` at `sdk: ^3.10.0` or higher and enforce `prefer_expression_function_bodies: true` in `contact/analysis_options.yaml`.
   - Use expression bodies (`=>`) for single-expression Jaspr components and helpers.
   - Use Dart 3.10+ dot shorthands (such as `.text(...)`), switch expressions, and collection `if`/`for` wherever the static context type allows.
   - Format `contact/` at `page_width: 100` and verify `dart analyze --fatal-infos --fatal-warnings`.
5. **Verification:** Run `npm test` (which rebuilds `public/`, validates honesty/CSP/accessibility checks, and analyzes `contact/` when `dart` is installed on `PATH` — Dart is required to run the `contact/` analysis check, otherwise `test/analyze.mjs` skips it) and keep `public/` clean and in sync (`git diff --exit-code public/`).
6. **Local Ollama Routing:** See [`docs/local-ollama-workflow.md`](docs/local-ollama-workflow.md) for loopback-only (`http://127.0.0.1:11434`) model routing (`devstral`, `gemma3:27b`, `qwen2.5-coder:32b`/`7b`) and zero-secret prompt guardrails.
