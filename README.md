# Mastra custom gateway model-list reproduction

Saving a code-defined agent’s Editor-owned model list from the standalone Models panel writes a draft, but the stored model reference loses the custom gateway prefix. The agent detail and agent list APIs also omit the gateway in `modelList`, even before any save.

## Reproduce

```sh
git clone https://github.com/develohpanda/mastra-studio-custom-gateway-model-list-repro.git
cd mastra-studio-custom-gateway-model-list-repro
npm ci
npm run repro
```

No build step, API keys, external storage, or model calls are needed. The script calls the stock server handlers directly with one static model-list entry (`primary`), a dummy gateway, and a fresh `InMemoryStore`. Exit 0 means the bug was reproduced. The script checks that the draft did not exist before the POST, confirms the POST changed `maxRetries` from `1` to `2` in storage, then loads that draft through the Editor onto the original code-defined agent.

| Check | Expected | Actual |
| --- | --- | --- |
| Model reference represented by `GET /api/agents/gateway-repro` and `GET /api/agents` before save | `example-gateway/example-provider/example-model` | `example-provider/example-model` (no `gatewayId` field) |
| Draft reference after `POST /api/agents/gateway-repro/models/primary` | `example-gateway/example-provider/example-model` | `example-provider/example-model` |
| Selected gateway after Editor loads the draft | `example-gateway` | `models.dev` |

### Via the Mastra dev server

Run `MASTRA_TELEMETRY_DISABLED=1 npm run dev`, wait for the server to be ready, then run the following in another shell. Use the API URL from startup if the port differs from the default:

```sh
api=http://localhost:4111/api
curl -fsS "$api/agents"
curl -fsS "$api/agents/gateway-repro"
curl -fsS -w '\nHTTP %{http_code}\n' -H 'Content-Type: application/json' \
  -d '{"model":{"provider":"example-gateway","modelId":"example-provider/example-model"},"maxRetries":2}' \
  "$api/agents/gateway-repro/models/primary"
curl -fsS "$api/agents/gateway-repro?status=draft"
```

The POST returns HTTP 200 and `{"message":"Model updated in model list"}`. The prior agent detail response shows `maxRetries: 1`; the draft read shows `maxRetries: 2` but still returns an unqualified model. Run `npm run repro` to distinguish what the GET serializer returns from what is actually in storage and which gateway the Editor resolves on draft reload. A process restart is not a persistence test here: `InMemoryStore` is intentionally process-local.

## Verified environment

Debian GNU/Linux 13 x64 (Linux 6.1), Node 26.13.1, npm 10.9.10, `mastra` (Studio/CLI) 1.40.1, `@mastra/server` 1.85.0, `@mastra/deployer` 1.85.0, `@mastra/core` 1.85.0, `@mastra/editor` 0.17.2. The HTTP checks ran against `mastra dev`; no browser interaction or inference was needed. No other server version was run.
