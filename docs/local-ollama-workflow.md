# Local Ollama Workflow (`#36`)

Use local Ollama models on Apple Silicon (`http://127.0.0.1:11434`) for bounded first-draft summaries, triage, and test drafts so hosted quota stays focused on architecture, tricky bugs, and final review.

## Recommended Model Routing

| Model | Best Fit | Notes |
| :--- | :--- | :--- |
| `devstral` | First-draft unit tests and small bounded refactors | Always verify imports, runtime assumptions, and test assertions |
| `qwen2.5-coder:32b` | Second-opinion code review and small bounded refactors | Verify assertion counts and imports before committing |
| `gemma3:27b` | CI / Maestro log summaries, CodeRabbit minor-nit triage, status notes | Best for prose/triage rather than complex server logic |
| `qwen2.5-coder:7b` | Fast verbose log compression when RAM is constrained | Log compression only; avoid using for test generation |

## Quick Usage (Loopback Only)

```bash
# Check installed local models
curl -s http://127.0.0.1:11434/api/tags

# Summarize a verbose CI or Maestro log
curl -s http://127.0.0.1:11434/api/generate \
  -d '{"model":"gemma3:27b","prompt":"Summarize this test log in 3 bullets: ...","stream":false}'

# Draft a bounded node:test case via the OpenAI-compatible loopback endpoint
# Save under test/widget/*.test.mjs (or add to server/contact.test.mjs) so npm test discovers it;
# a standalone new server/*.test.mjs file is not auto-discovered by npm test.
curl -s http://127.0.0.1:11434/v1/chat/completions -H 'Content-Type: application/json' \
  -d '{"model":"devstral","messages":[{"role":"user","content":"Draft a Node.js node:test case for test/widget/ that tests server/contact.mjs ..."}]}'
```

## Guardrails

- **Treat local output as a first draft:** Always run `npm test` (which runs `test.mjs`, `test/widget/*.test.mjs`, and `test/pending/*.test.mjs`, plus `node --test <file>` for any standalone file) and in `contact/`, `dart format --output=none --set-exit-if-changed .` and `dart analyze --fatal-infos --fatal-warnings` before committing.
- **Zero secrets in prompts:** Never paste `.env` contents, webhook URLs, Resend keys, personal email addresses, or private links into prompts.
- **Keep hosted models for high-leverage work:** Use hosted models for multi-file architecture, security-sensitive server changes, and final merge decisions.
- **Rate budgets still apply:** Local Ollama saves model tokens, not external CodeRabbit review budgets.
