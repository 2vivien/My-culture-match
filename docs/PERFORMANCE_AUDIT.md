# Performance, media pipeline & scalabilité (issue 22)

> Statut : audit partiel ; optimisations appliquées.

## Implémenté / audité

- Feed : candidats réduits de 500 à 100 (feed.service.ts), fanout push Redis ZSET, compteurs Redis flushés vers PG.
- Search : Meilisearch full-text.
- Matching : culture-engine (vecteurs 768 dims, scoring pur).
- Profile loading : Drizzle + cache Redis.
- Chat/WebSocket : socket.io + Redis adapter.
- Media : MinIO + sharp, uploads présignés, file BullMQ (media queue).
- DB indexes : `backend/docs/database/indexing.md`.
- Redis cache policy : TTL sur settings (300s), sessions (30j).
- Worker throughput : BullMQ (email, counters, moderation, culture-engine, embedding, media, search, feed fanout, crons).
- Rate limits : `backend/docs/security/rate-limiting.md`.

## À auditer (load tests)

- feed pagination/cache sous charge (k6).
- search latency p95.
- matching queries/indexes.
- media uploads / thumbnails / CDN.
- DB indexes / N+1.
- worker throughput.

## Références

- `backend/docs/scalability/feed.md`, `roadmap.md`, `sharding.md`
- `backend/docs/database/indexing.md`
- `backend/tests/load/feed.k6.ts`
