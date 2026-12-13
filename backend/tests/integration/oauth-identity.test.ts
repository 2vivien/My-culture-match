import { afterAll, describe, expect, it, vi } from 'vitest';

// Le jeton est simulé : ce test porte sur l'identité du compte authentifié,
// pas sur la vérification cryptographique (déjà couverte par oauth.service).
vi.mock('../../src/modules/auth/oauth.service', () => ({
  verifyIdToken: vi.fn(),
}));

import { inArray } from 'drizzle-orm';
import { verifyIdToken } from '../../src/modules/auth/oauth.service';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';

const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const createdUserIds: string[] = [];

afterAll(async () => {
  if (createdUserIds.length === 0) return;
  await db.delete(schema.userOAuthAccounts).where(inArray(schema.userOAuthAccounts.userId, createdUserIds));
  await db.delete(schema.users).where(inArray(schema.users.id, createdUserIds));
});

async function createUser(prefix: string, banned = false) {
  const tag = unique();
  const [user] = await db
    .insert(schema.users)
    .values({
      email: `${prefix}-${tag}@example.com`,
      emailVerified: true,
      name: prefix,
      username: `${prefix}_${tag}`,
      bannedAt: banned ? new Date() : null,
    })
    .returning();
  createdUserIds.push(user!.id);
  return user!;
}

function googleLogin(idToken: string) {
  return testRequest(app, '/api/auth/google', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
}

describe('OAuth — identité du propriétaire du lien', () => {
  it('ouvre la session du propriétaire du lien, pas du compte trouvé par email', async () => {
    const owner = await createUser('owner');
    const other = await createUser('other');
    const sub = `sub-linked-${unique()}`;
    await db.insert(schema.userOAuthAccounts).values({
      userId: owner.id,
      provider: 'google',
      providerAccountId: sub,
      email: owner.email,
    });

    vi.mocked(verifyIdToken).mockResolvedValue({
      sub,
      email: other.email, // email changé chez le fournisseur
      name: other.name,
      emailVerified: true,
    });

    const res = await googleLogin('signed-token');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { user: { id: string } };
    expect(body.user.id).toBe(owner.id);
    expect(body.user.id).not.toBe(other.id);
  });

  it('refuse le propriétaire banni même si le jeton porte un compte sain', async () => {
    const owner = await createUser('banned', true);
    const other = await createUser('healthy');
    const sub = `sub-banned-${unique()}`;
    await db.insert(schema.userOAuthAccounts).values({
      userId: owner.id,
      provider: 'apple',
      providerAccountId: sub,
      email: owner.email,
    });

    vi.mocked(verifyIdToken).mockResolvedValue({
      sub,
      email: other.email,
      name: other.name,
      emailVerified: true,
    });

    const res = await testRequest(app, '/api/auth/apple', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken: 'signed-token' }),
    });
    expect(res.status).toBe(403);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe('ACCOUNT_BANNED');
  });
});
