# Consent & Trust & Safety

## Consent matrix

My Culture Match separates Follow/Following from Love at the policy level.

- Discovery: nobody / friends / friends of friends / nearby / everyone.
- Follow requests: `requestVisibility` + `canRequestFollow()` — public profiles are followed immediately (`ACCEPTED`), private profiles require a request (`PENDING`).
- Love likes: same visibility matrix + `loveEnabled` on both sides + `loveProposalEnabled` on the recipient.
- Contact: same visibility matrix for starting a new conversation.
- Profile: independent visibility.
- Photos: independent visibility.
- Country: independent visibility.

Blocking always wins over every other permission.

## Love vs Follow

A Love mutual match is stored in `love_matches` and creates a conversation; it never creates a follow relationship nor updates follower counts. Follow relationships live only in `follows` (`ACCEPTED`/`PENDING`).

## Trust & Safety

The safety module provides:

- block / unblock
- mute / unmute
- user/post/comment/message reports through the existing reporting system
- moderation action history
- moderation appeals
- media moderation queue storage
- outgoing message anti-spam checks for duplicate messages, excessive links, mentions and promotional patterns
- existing message rate limiting

## Enforcement

Consent is enforced server-side in profile discovery, follow requests, Love likes, new conversations, and public profile field serialization. The settings UI is only a control surface; it is not the security boundary.
