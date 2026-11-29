# Render Service Identity Report

**Generated:** 2026-11-28 23:04 IST

**Scope:** Production service identity; read-only investigation

## Result: blocked

The actual Render production API and worker services could not be identified. No Render workspace/project/service/deployment enumeration was possible, so the set of accessible Render workspaces and services is **unknown** (not confirmed empty).

## Access checks

| Check | Result |
|---|---|
| Connected Render tools | Tool discovery returned no Render integration/tools |
| Render CLI | `Get-Command render` → not found |
| Render credentials in process environment | `RENDER_API_KEY` and `RENDER_API_TOKEN` absent; values were not read |
| Production service metadata | Not available |

No Render API call was possible. Consequently, no service IDs, service URLs, runtime versions, health-check settings, environment-variable names/presence, deployment statuses, or deployed commit SHAs are confirmed.

## Repository candidates are not deployed identity

The repository's [`render.yaml`](./render.yaml) declares candidate names `skillbattle-api` and `skillbattle-placement-worker`. It contains a Python/Uvicorn API candidate with `/health` and a Python worker candidate. These values describe repository configuration only; they do not prove that these services exist in Render or serve production traffic.

The only currently confirmed production deployment remains the Vercel frontend at `https://www.qubira.in`, commit `90ea5d4488c418807c1a452996d3cb0dab81aaab`. That does not identify the upstream API service.

## Next required access

Enable the connected Render integration with read-only permissions to list workspaces/projects, services, deployments, and environment-variable **names/presence only**. Do not send API keys or secret values in chat. Once access is available, map the production API using its configured production domain/routing and verify its current deployment before considering any database target.
