import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';

const app = createApp();

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function getOtpCode(email: string): Promise<string> {
  const raw = await redis.get(`otp:${email}`);
  if (!raw) throw new Error(`OTP introuvable pour ${email}`);
  return (JSON.parse(raw) as { code: string }).code;
}

async function onboardUser(prefix: string): Promise<{ token: string; userId: string }> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.30.${Math.floor(Math.random() * 200)}.1`;
  await testRequest(app, '/api/auth/send-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email }),
  });
  const code = await getOtpCode(email);
  const verify = await testRequest(app, '/api/auth/verify-otp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify({ email, code }),
  });
  const { token } = (await verify.json()) as { token: string };

  const payload = {
    email,
    name: 'Awa',
    username: `awa${unique()}`,
    avatarSeed: 'seed',
    gender: 'female',
    seeking: 'friendship',
    birthdate: '1995-06-15',
    roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' },
    languages: ['fr', 'fon'],
    intention: 'dating',
    acceptedTermsAt: new Date().toISOString(),
  };
  const res = await testRequest(app, '/api/onboarding', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  expect(res.status).toBe(201);
  const me = await testRequest(app, '/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
  const body = (await me.json()) as { id: string };
  return { token, userId: body.id };
}

const authed = (token: string, method = 'GET') => ({
  method,
  headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
});
const authedJson = (token: string, body: unknown) => ({ ...authed(token, 'POST'), body: JSON.stringify(body) });

/** Les préférences par défaut sont restrictives (contact : amis ; Love : désactivé) : un test qui met deux inconnus en relation les ouvre explicitement. */
async function patchConsent(token: string, body: Record<string, unknown>): Promise<void> {
  const res = await testRequest(app, '/api/consent/settings', { ...authed(token, 'PATCH'), body: JSON.stringify(body) });
  expect(res.status).toBe(200);
}
const allowContact = (token: string) => patchConsent(token, { contactVisibility: 'everyone' });
const enableLove = (token: string) => patchConsent(token, { loveEnabled: true });

beforeAll(async () => {
  await redis.flushall();
});

afterAll(async () => {
  await redis.flushall();
  await closeFeedFanoutQueue();
  await closeSearchQueue();
  await closeEmbeddingQueue();
  await closeCountersFlushQueue();
  await redis.quit();
});

describe('Visibilité des listes abonnés/abonnements', () => {
  const setPrivate = async (token: string, isPrivate: boolean) => {
    const res = await testRequest(app, '/api/follows/me/privacy', {
      ...authed(token, 'PATCH'), body: JSON.stringify({ isPrivate }),
    });
    expect(res.status).toBe(200);
  };
  const requestFollow = async (token: string, targetId: string) => {
    const res = await testRequest(app, `/api/users/${targetId}/follow`, authed(token, 'POST'));
    expect([200, 201]).toContain(res.status);
  };
  const acceptFollow = async (token: string, followerId: string) => {
    const res = await testRequest(app, `/api/follows/requests/${followerId}/accept`, authed(token, 'POST'));
    expect(res.status).toBe(200);
  };
  const listFollowers = (token: string, targetId: string) =>
    testRequest(app, `/api/follows/followers/${targetId}`, authed(token));

  it('le propriétaire consulte toujours ses listes, même privées', async () => {
    const owner = await onboardUser('fl');
    await setPrivate(owner.token, true);
    expect((await listFollowers(owner.token, owner.userId)).status).toBe(200);
  });

  it('un visiteur et un demandeur en attente sont refusés, un abonné accepté est autorisé', async () => {
    const owner = await onboardUser('fl');
    const visitor = await onboardUser('fl');
    const follower = await onboardUser('fl');
    await setPrivate(owner.token, true);

    expect((await listFollowers(visitor.token, owner.userId)).status).toBe(403);
    await requestFollow(follower.token, owner.userId);
    expect((await listFollowers(follower.token, owner.userId)).status).toBe(403);
    await acceptFollow(owner.token, follower.userId);
    expect((await listFollowers(follower.token, owner.userId)).status).toBe(200);
  });

  it('un blocage unidirectionnel rend la liste inaccessible', async () => {
    const owner = await onboardUser('fl');
    const other = await onboardUser('fl');
    expect((await listFollowers(other.token, owner.userId)).status).toBe(200);
    await testRequest(app, `/api/follows/${other.userId}/block`, authed(owner.token, 'POST'));
    expect((await listFollowers(other.token, owner.userId)).status).toBe(403);
  });

  it('profileVisibility=nobody s’applique aussi aux listes', async () => {
    const owner = await onboardUser('fl');
    const viewer = await onboardUser('fl');
    await patchConsent(owner.token, { profileVisibility: 'nobody' });
    expect((await listFollowers(viewer.token, owner.userId)).status).toBe(403);
  });
});

describe('MP10 — Messagerie', () => {
  it('crée une conversation 1:1 et envoie un message', async () => {
    const a = await onboardUser('msg');
    const b = await onboardUser('msg');
    await allowContact(b.token);

    const create = await testRequest(app, '/api/conversations', authedJson(a.token, { participantId: b.userId }));
    expect(create.status).toBe(201);
    const conversation = (await create.json()) as { id: string };

    const send = await testRequest(app, `/api/conversations/${conversation.id}/messages`, authedJson(a.token, { text: 'Salut !' }));
    expect(send.status).toBe(201);
    const message = (await send.json()) as { id: string; text: string; senderId: string };
    expect(message.text).toBe('Salut !');
    expect(message.senderId).toBe(a.userId);

    const list = await testRequest(app, `/api/conversations/${conversation.id}/messages`, authed(a.token));
    expect(list.status).toBe(200);
    const { messages, nextCursor } = (await list.json()) as { messages: { text: string }[]; nextCursor: string | null };
    expect(messages).toHaveLength(1);
    expect(messages[0]?.text).toBe('Salut !');
    expect(nextCursor).toBeNull();
  });

  it('un blocage postérieur révoque lecture et envoi sur une conversation existante', async () => {
    const a = await onboardUser('msg');
    const b = await onboardUser('msg');
    await allowContact(b.token);

    const create = await testRequest(app, '/api/conversations', authedJson(a.token, { participantId: b.userId }));
    const conversation = (await create.json()) as { id: string };
    await testRequest(app, `/api/conversations/${conversation.id}/messages`, authedJson(a.token, { text: 'avant blocage' }));

    const block = await testRequest(app, `/api/follows/${b.userId}/block`, authed(a.token, 'POST'));
    expect(block.status).toBe(200);

    const read = await testRequest(app, `/api/conversations/${conversation.id}/messages`, authed(a.token));
    expect(read.status).toBe(403);
    const send = await testRequest(app, `/api/conversations/${conversation.id}/messages`, authedJson(a.token, { text: 'après blocage' }));
    expect(send.status).toBe(403);

    const list = await testRequest(app, '/api/conversations', authed(a.token));
    const conversations = (await list.json()) as Array<{ id: string }>;
    expect(conversations.some((c) => c.id === conversation.id)).toBe(false);
  });

  it('n’accepte qu’un upload terminé appartenant à l’expéditeur', async () => {
    const a = await onboardUser('msg');
    const b = await onboardUser('msg');
    await allowContact(b.token);
    const conversation = (await (await testRequest(app, '/api/conversations', authedJson(a.token, { participantId: b.userId }))).json()) as { id: string };

    const arbitrary = await testRequest(app, `/api/conversations/${conversation.id}/messages`,
      authedJson(a.token, { type: 'image', text: 'photo', mediaUrl: 'https://evil.example/x.png' }));
    expect(arbitrary.status).toBe(400);

    const uploadId = `test-upload-${unique()}`;
    await redis.set(`media:done:${uploadId}`, JSON.stringify({
      uploadId, userId: a.userId, objectKey: `post/${a.userId}/asset.jpg`,
      mainKey: `post/${a.userId}/asset-main.webp`, contentType: 'image/jpeg',
      thumbKey: null, width: 100, height: 100, status: 'done',
    }), 'EX', 3600);

    const foreign = await testRequest(app, `/api/conversations/${conversation.id}/messages`,
      authedJson(b.token, { type: 'image', text: 'photo', uploadId }));
    expect(foreign.status).toBe(403);

    const ok = await testRequest(app, `/api/conversations/${conversation.id}/messages`,
      authedJson(a.token, { type: 'image', text: 'photo', uploadId }));
    expect(ok.status).toBe(201);
    const body = (await ok.json()) as { mediaUrl: string };
    expect(body.mediaUrl).toContain('asset-main.webp');
  });

  it('refuse l’envoi à un non-participant (403)', async () => {
    const a = await onboardUser('msg');
    const b = await onboardUser('msg');
    await allowContact(b.token);
    const c = await onboardUser('msg');

    const create = await testRequest(app, '/api/conversations', authedJson(a.token, { participantId: b.userId }));
    const conversation = (await create.json()) as { id: string };

    const send = await testRequest(app, `/api/conversations/${conversation.id}/messages`, authedJson(c.token, { text: 'intrus' }));
    expect(send.status).toBe(403);
  });

  it('conserve le tri par dernier message avec plusieurs conversations', async () => {
    const a = await onboardUser('msg');
    const b = await onboardUser('msg');
    const c = await onboardUser('msg');
    await allowContact(b.token);
    await allowContact(c.token);

    const first = (await (await testRequest(app, '/api/conversations', authedJson(a.token, { participantId: b.userId }))).json()) as { id: string };
    const second = (await (await testRequest(app, '/api/conversations', authedJson(a.token, { participantId: c.userId }))).json()) as { id: string };
    await testRequest(app, `/api/conversations/${first.id}/messages`, authedJson(a.token, { text: 'ancien' }));
    await testRequest(app, `/api/conversations/${second.id}/messages`, authedJson(a.token, { text: 'récent' }));

    const list = await testRequest(app, '/api/conversations', authed(a.token));
    const conversations = (await list.json()) as Array<{ id: string; lastMessage: string | null }>;
    expect(conversations[0]?.id).toBe(second.id);
    expect(conversations[0]?.lastMessage).toBe('récent');
  });

  it('liste les conversations et compte les non-lus après lecture', async () => {
    const a = await onboardUser('msg');
    const b = await onboardUser('msg');
    await allowContact(b.token);

    const create = await testRequest(app, '/api/conversations', authedJson(a.token, { participantId: b.userId }));
    const conversation = (await create.json()) as { id: string };

    await testRequest(app, `/api/conversations/${conversation.id}/messages`, authedJson(a.token, { text: 'un' }));
    await testRequest(app, `/api/conversations/${conversation.id}/messages`, authedJson(a.token, { text: 'deux' }));

    const list = await testRequest(app, '/api/conversations', authed(b.token));
    const conversations = (await list.json()) as { id: string; unreadCount: number }[];
    const mine = conversations.find((x) => x.id === conversation.id);
    expect(mine?.unreadCount).toBe(2);

    await testRequest(app, `/api/conversations/${conversation.id}/read`, authed(b.token, 'POST'));
    const after = await testRequest(app, '/api/conversations', authed(b.token));
    const afterBody = (await after.json()) as { id: string; unreadCount: number }[];
    expect(afterBody.find((x) => x.id === conversation.id)?.unreadCount).toBe(0);
  });

  it('toggle notifications (cloche)', async () => {
    const a = await onboardUser('msg');
    const b = await onboardUser('msg');
    await allowContact(b.token);
    const create = await testRequest(app, '/api/conversations', authedJson(a.token, { participantId: b.userId }));
    const conversation = (await create.json()) as { id: string };

    const res = await testRequest(app, `/api/messages/${conversation.id}/notifications`, authed(a.token, 'POST'));
    expect(res.status).toBe(200);
    expect(((await res.json()) as { notificationsEnabled: boolean }).notificationsEnabled).toBe(false);
  });
});

describe('MP9 — Love / Matching', () => {
  it('candidats : profil incomplet exclu', async () => {
    const a = await onboardUser('love');
    const b = await onboardUser('love');

    const candidates = await testRequest(app, '/api/love/matches', authed(a.token));
    expect(candidates.status).toBe(200);
    const list = (await candidates.json()) as { id: string }[];
    expect(list.some((x) => x.id === b.userId)).toBe(false);
  });

  it('swipe like mutuel → match + conversation créée', async () => {
    const a = await onboardUser('love');
    const b = await onboardUser('love');
    await enableLove(a.token);
    await enableLove(b.token);

    const aSwipes = await testRequest(app, '/api/love/swipe', authedJson(a.token, { userId: b.userId, action: 'like' }));
    expect(aSwipes.status).toBe(200);
    expect(((await aSwipes.json()) as { matched: boolean }).matched).toBe(false);

    const bSwipes = await testRequest(app, '/api/love/swipe', authedJson(b.token, { userId: a.userId, action: 'like' }));
    expect(bSwipes.status).toBe(200);
    const result = (await bSwipes.json()) as { matched: boolean; conversationId?: string };
    expect(result.matched).toBe(true);
    expect(result.conversationId).toBeDefined();

    const list = await testRequest(app, '/api/conversations', authed(b.token));
    const conversations = (await list.json()) as { id: string }[];
    expect(conversations.some((x) => x.id === result.conversationId)).toBe(true);
  });

  it('swipe pass → pas de resuggestion (candidat retiré)', async () => {
    const a = await onboardUser('love');
    const b = await onboardUser('love');

    await testRequest(app, '/api/love/swipe', authedJson(a.token, { userId: b.userId, action: 'pass' }));
    const res = await testRequest(app, '/api/love/matches', authed(a.token));
    const list = (await res.json()) as { id: string }[];
    expect(list.some((x) => x.id === b.userId)).toBe(false);
  });

  it('refuse un double swipe (409)', async () => {
    const a = await onboardUser('love');
    const b = await onboardUser('love');
    await enableLove(a.token);
    await enableLove(b.token);
    await testRequest(app, '/api/love/swipe', authedJson(a.token, { userId: b.userId, action: 'like' }));
    const res = await testRequest(app, '/api/love/swipe', authedJson(a.token, { userId: b.userId, action: 'like' }));
    expect(res.status).toBe(409);
  });
});

describe('MP8 — Suivi (Follow/Following)', () => {
  const setPrivate = async (token: string) => {
    const res = await testRequest(app, '/api/follows/me/privacy', {
      ...authed(token, 'PATCH'), body: JSON.stringify({ isPrivate: true }),
    });
    expect(res.status).toBe(200);
  };

  it('demande un suivi privé, accepte puis apparaît dans les suivis', async () => {
    const a = await onboardUser('con');
    const b = await onboardUser('con');
    await setPrivate(b.token);

    const request = await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));
    expect(request.status).toBe(200);
    expect(((await request.json()) as { status: string }).status).toBe('PENDING');

    const requests = await testRequest(app, '/api/follows/requests', authed(b.token));
    const { requests: list } = (await requests.json()) as { requests: Array<{ id: string; myFollowStatus: string }> };
    expect(list.find((x) => x.id === a.userId)?.myFollowStatus).toBe('NONE');

    const accept = await testRequest(app, `/api/follows/requests/${a.userId}/accept`, authed(b.token, 'POST'));
    expect(accept.status).toBe(200);

    const following = await testRequest(app, `/api/follows/following/${a.userId}`, authed(a.token));
    const { items } = (await following.json()) as { items: Array<{ id: string }> };
    expect(items.some((x) => x.id === b.userId)).toBe(true);
  });

  it('suit immédiatement un profil public', async () => {
    const a = await onboardUser('con');
    const b = await onboardUser('con');

    const follow = await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));
    expect(follow.status).toBe(200);
    expect(await follow.json()).toMatchObject({ status: 'ACCEPTED', following: true });

    const state = await testRequest(app, `/api/follows/status/${b.userId}`, authed(a.token));
    expect(await state.json()).toMatchObject({ status: 'ACCEPTED', isFollowingMe: false, isPrivate: false });
  });

  it('est idempotent sur un suivi déjà demandé', async () => {
    const a = await onboardUser('con');
    const b = await onboardUser('con');
    await setPrivate(b.token);

    const first = await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));
    expect(first.status).toBe(200);
    const second = await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));
    expect(second.status).toBe(200);
    expect(((await second.json()) as { status: string }).status).toBe('PENDING');

    const requests = await testRequest(app, '/api/follows/requests', authed(b.token));
    const { count } = (await requests.json()) as { count: number };
    expect(count).toBe(1);
  });

  it('une demande ne peut être acceptée deux fois ni après un blocage', async () => {
    const a = await onboardUser('con');
    const b = await onboardUser('con');
    await setPrivate(b.token);
    await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));

    const first = await testRequest(app, `/api/follows/requests/${a.userId}/accept`, authed(b.token, 'POST'));
    expect(first.status).toBe(200);
    const second = await testRequest(app, `/api/follows/requests/${a.userId}/accept`, authed(b.token, 'POST'));
    expect(second.status).toBe(404);

    const c = await onboardUser('con');
    const d = await onboardUser('con');
    await setPrivate(d.token);
    await testRequest(app, `/api/users/${d.userId}/follow`, authed(c.token, 'POST'));
    const block = await testRequest(app, `/api/follows/${c.userId}/block`, authed(d.token, 'POST'));
    expect(block.status).toBe(200);
    const refused = await testRequest(app, `/api/follows/requests/${c.userId}/accept`, authed(d.token, 'POST'));
    expect(refused.status).toBe(404);
  });

  it('refuser une demande supprime la relation sans l accepter', async () => {
    const a = await onboardUser('con');
    const b = await onboardUser('con');
    await setPrivate(b.token);
    await testRequest(app, `/api/users/${b.userId}/follow`, authed(a.token, 'POST'));

    const decline = await testRequest(app, `/api/follows/requests/${a.userId}`, authed(b.token, 'DELETE'));
    expect(decline.status).toBe(200);
    const again = await testRequest(app, `/api/follows/requests/${a.userId}`, authed(b.token, 'DELETE'));
    expect(again.status).toBe(404);

    const state = await testRequest(app, `/api/follows/status/${b.userId}`, authed(a.token));
    expect(await state.json()).toMatchObject({ status: 'NONE' });
  });

  it('neutralise les profils masqués dans la liste des demandes', async () => {
    const viewer = await onboardUser('con');
    const requester = await onboardUser('con');
    await setPrivate(viewer.token);
    await patchConsent(requester.token, { profileVisibility: 'nobody' });
    await testRequest(app, `/api/users/${viewer.userId}/follow`, authed(requester.token, 'POST'));

    const res = await testRequest(app, '/api/follows/requests', authed(viewer.token));
    const { requests } = (await res.json()) as {
      requests: Array<{ id: string; name: string; username: string; avatar: string | null; country: string | null }>;
    };
    const found = requests.find((r) => r.id === requester.userId);
    expect(found).toBeDefined();
    expect(found?.name).toBe('Utilisateur');
    expect(found?.username).toBe('user');
    expect(found?.avatar).toBeNull();
    expect(found?.country).toBeNull();
  });

  it('filtre les champs des suggestions selon les préférences du candidat', async () => {
    const viewer = await onboardUser('con');
    const candidate = await onboardUser('con');
    await patchConsent(candidate.token, { countryVisibility: 'nobody' });

    const suggestions = await testRequest(app, '/api/follows/suggestions', authed(viewer.token));
    const { suggestions: list } = (await suggestions.json()) as {
      suggestions: Array<{ id: string; country: string | null; mutualCount: number; mutualUsername: string | null }>;
    };
    const found = list.find((s) => s.id === candidate.userId);
    expect(found).toBeDefined();
    expect(found?.country).toBeNull();
    expect(found?.mutualCount).toBe(0);
    expect(found?.mutualUsername).toBeNull();
  });

  it('exclut un profil non consultable des suggestions', async () => {
    const viewer = await onboardUser('con');
    const candidate = await onboardUser('con');
    await patchConsent(candidate.token, { profileVisibility: 'nobody' });

    const suggestions = await testRequest(app, '/api/follows/suggestions', authed(viewer.token));
    const { suggestions: list } = (await suggestions.json()) as { suggestions: Array<{ id: string }> };
    expect(list.some((s) => s.id === candidate.userId)).toBe(false);
  });

  it('bloque un utilisateur → il disparaît des suggestions', async () => {
    const a = await onboardUser('con');
    const b = await onboardUser('con');

    const block = await testRequest(app, `/api/follows/${a.userId}/block`, authed(b.token, 'POST'));
    expect(block.status).toBe(200);

    const suggestions = await testRequest(app, '/api/follows/suggestions', authed(b.token));
    const { suggestions: list } = (await suggestions.json()) as { suggestions: Array<{ id: string }> };
    expect(list.some((x) => x.id === a.userId)).toBe(false);
  });
});
