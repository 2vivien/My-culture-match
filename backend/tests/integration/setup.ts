// Initialisation des infrastructures réelles avant la suite d'intégration
// (#373) : Postgres, Redis et le bucket média doivent être joignables avant
// le premier test — sinon les échecs d'infra se déguisent en échecs métier
// en cascade dans toute la suite.

import { checkDatabase, closeDatabase } from '../../src/infrastructure/database';
import { checkRedis, closeRedis } from '../../src/infrastructure/redis';
import { ensureBucket } from '../../src/infrastructure/minio';

export default async function setup(): Promise<() => Promise<void>> {
  await checkDatabase();
  await checkRedis();
  await ensureBucket();
  return async () => {
    await closeRedis();
    await closeDatabase();
  };
}
