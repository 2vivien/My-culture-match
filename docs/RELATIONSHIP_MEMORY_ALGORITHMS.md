# Relationship Memory — Algorithms

## 1. Objective

Build a reliable analytical layer before adding an LLM.

The system should answer measurable questions:

- Who wrote first?
- Who replied first?
- Who initiates most conversations?
- How reciprocal is the conversation?
- What subjects recur?
- When are conversations most intense?
- What are the longest exchanges?
- What media types appear first?
- Are positive or tension lexical signals concentrated in a period?
- What changed in conversation rhythm over time?

## 2. Temporal features

For each conversation:

- message count
- active days
- messages/day
- messages/week
- median response delay
- p90 response delay
- conversation burst count
- burst duration
- longest continuous burst
- inactivity periods
- reactivation after inactivity

Response delay:

`delay_i = createdAt(message_i) - createdAt(previous_message)`

Burst detection can use a configurable threshold such as 2 hours.

## 3. Reciprocity

For two participants A and B:

`P_A = messages_A / messages_total`

`P_B = messages_B / messages_total`

Participation balance:

`balance = min(P_A, P_B) / max(P_A, P_B)`

The value is 0–1. It is not a relationship-quality score; it only describes conversational participation.

## 4. Initiation

A conversation session is started after a configurable inactivity threshold.

The initiator is the sender of the first message in that session.

Features:

- initiation share A/B
- streaks
- recent initiation trend
- first-message identity

## 5. Topic extraction

V1 uses lexical TF-IDF-like salience.

For term `t`:

`tf(t) = occurrences(t)`

`idf(t) = log(1 + N / df(t))`

`score(t) = tf(t) * idf(t)`

This is deliberately simple and deterministic. Future versions can add multilingual sentence embeddings and clustering.

## 6. Message-type analysis

Track first occurrence and distribution of:

- text
- image
- voice
- file

Examples:

- first photo
- first voice note
- first shared file
- media-heavy day

## 7. Lexical positive / tension signals

V1 uses small transparent lexicons.

This is a weak signal only. It must never be presented as psychological diagnosis or proof of emotion.

Positive score:

`positive = count(tokens in positive_lexicon)`

Tension score:

`tension = count(tokens in tension_lexicon)`

Future versions should use calibrated multilingual sentiment models and contextual negation handling.

## 8. Importance score

**Delivered V2 formula** (`backend/src/modules/relationship-memory/relationship-memory.v2.ts`). For a phase-derived candidate, importance combines, clamped to [0,1]:

`I = 0.25·intensity + 0.25·semantic + 0.20·reciprocity + 0.15·(positive-dominant ? 1 : 0.4) + 0.15·(phase length > 8 ? 1 : 0.4)`

where intensity is the phase message count divided by 20 (clamped to [0,1]), semantic is the cosine-based similarity of the phase text to its dominant terms (rescaled to [0,1]), and reciprocity is the min/max participation ratio inside the phase. Candidates that are not phase-derived carry fixed importances in the same file: `first` memory 0.96, first shared media 0.72.

The previously documented target formula (`temporal` / `rarity` / `media_significance` / `user_confirmation` weights) was **not** implemented as such and is superseded by the delivered V2 computation above. The V1 engine (`relationship-memory.service.ts`) instead stores fixed per-event-type importances (e.g. first message 0.95, dominant topics 0.78) — see the authority conflict below.

### Authority conflict: V1 auto-rebuild vs V2 (actual precedence)

Both engines write the same `relationship_memories` table, with **no version guard** — the last writer wins:

- **V1, automatic per message.** Sending a message fire-and-forget calls `refreshAfterMessage()` (`backend/src/modules/messages/messages.service.ts`), which rebuilds with the V1 engine (`relationship-memory.service.ts`, errors swallowed). V1 deletes all memory rows for the conversation and re-inserts them with `source = 'algorithm'`, `algorithm_version = 'v1'`.
- **V2, explicit.** `POST /conversations/:id/relationship-memory/rebuild` (`relationship-memory.routes.ts`) runs `rebuildRelationshipMemoryV2()` only. Additionally, `GET /conversations/:id/relationship-timeline` **corrects on read**: if there are no memories or any row's source is not `algorithm-v2`, it rebuilds with V2 and re-reads the timeline.

Concretely: after a manual V2 rebuild, the next sent message can overwrite the V2 rows with V1 (`source = 'algorithm'`) until the next timeline read triggers the V2 correction again. There is no flag or precedence rule in code that prevents this flip-flop; the timeline GET is the only mechanism that re-asserts V2.

## 9. Confidence

Confidence should describe evidence quality, not emotional certainty.

Examples:

- first message: 0.99
- first media: 0.98
- dominant topic: 0.76
- lexical positive event: ~0.70
- tension signal: ~0.62

Future confidence should be calibrated on labeled event datasets.

## 10. Future mathematical models

### Embeddings

Use multilingual sentence embeddings for semantic similarity between messages and topics.

### Topic clustering

`cosine_similarity(v_i, v_j)` for message embeddings.

Cluster with HDBSCAN / spherical k-means depending scale.

### Change-point detection

Detect structural changes in message frequency or topic distribution using Bayesian online change-point detection or CUSUM-like methods.

### Graph model

Represent relationship interaction as a temporal directed graph:

`G_t = (V, E_t)`

where an edge weight aggregates interaction intensity and recency.

### Hawkes process (future research)

Model self-exciting conversation activity:

`lambda_i(t) = mu_i + sum_j alpha_ij exp(-beta(t - t_j))`

This can estimate conversational momentum, but must not be interpreted as emotional causality.

### Sequential models

Future options:

- Temporal Transformer
- TCN
- HMM for conversation phases
- state-space models

These should consume extracted features, not replace evidence storage.

## 11. LLM layer — future

The LLM receives a structured evidence packet:

```json
{
  "relationshipType": "love",
  "events": [],
  "capsules": [],
  "stats": {},
  "evidence": []
}
```

It returns narrative copy only.

It must not:

- invent dates
- assign blame
- diagnose emotions
- reveal deleted message content
- infer consent
- claim certainty where confidence is low

## 12. Evaluation

Create a human-labeled benchmark of relationship events:

- first
- milestone
- positive
- difficult
- topic
- media
- turning point

Metrics:

- precision
- recall
- F1
- calibration error
- evidence validity
- hallucination rate
- deletion-respect rate

The most important guardrail is evidence validity: every surfaced event must map to valid retained evidence or an explicit user-created capsule.
