# Veronium RPG API

Frontend: GitHub Pages /rpg/ on veronium.com. Backend: standalone Vercel project veronium-rpg-api.
Briarwatch is the only playable adventure. Start game opens character setup; Continue adventure resumes the existing Briarwatch save.

Set DEEPINFRA_API_KEY (sensitive, production) and WORLD_DATABASE_URL in Vercel. Optional DEEPINFRA_MODEL and DEEPINFRA_FALLBACK_MODEL override the primary and fallback narrator. Never commit credentials. GET /api/game reports availability and the supported adventure ID.

Briarwatch uses the shared Neon world simulation. The procedural quest engine validates AI-proposed goals against the actual world and legal actions. The engine owns dice, resource changes, character progression, reward reservations and quest endings. The AI narrates the locked results. Live turn commits are idempotent; speculative turns are disabled. A server-only RPG_TEST_MODE flag can isolate fresh sessions for testing, while existing live sessions stay live. Legacy Briarwatch saves can migrate without losing character progression.

The browser stores the encrypted Briarwatch save and journal in veronium-rpg-briarwatch-v1. Narrator preference is separate. Cloud speech accepts authorized Briarwatch history, short-lived narration tickets and fixed voice previews. Device narration is explicitly selected only.

Before broad public launch: add durable account/session authorization, global budget and rate controls, and multiplayer party coordination. Guest saves currently belong to the device.

Tests: node --test rpg-server/test/*.mjs world-server/test/*.mjs
