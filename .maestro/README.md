# Maestro black-box flows

These YAML flows exercise the sales demo in a browser with visible, accessibility-friendly labels.

1. Build the site: `node build.mjs`
2. Serve it: `python3 -m http.server 4173 --bind 127.0.0.1 --directory public`
3. Run active flows: `maestro test .maestro`

Pending flows for unimplemented work live in `test/pending/maestro/` and are tagged `pending`. Do not run them as part of the default suite.

CI parses every `.maestro/**/*.yaml` file and does not need a device or emulator.
