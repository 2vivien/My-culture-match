import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/config/env', () => ({
  env: { TRUSTED_PROXIES: '10.0.0.1, 192.168.1.0/24' },
}));

import { clientIpFrom } from '../../../src/shared/utils/client-ip';

describe('clientIpFrom — proxy de confiance', () => {
  it('ignore un X-Forwarded-For forgé si le pair n’est pas un proxy approuvé', () => {
    const ip = clientIpFrom(
      { forwardedFor: '8.8.8.8', realIp: '1.1.1.1', cfConnectingIp: '9.9.9.9' },
      '203.0.113.10',
    );
    expect(ip).toBe('203.0.113.10');
  });

  it('prend le dernier saut non approuvé d’une chaîne via un proxy approuvé', () => {
    const ip = clientIpFrom(
      { forwardedFor: '8.8.8.8, 10.0.0.1, 192.168.1.7' },
      '10.0.0.1',
    );
    expect(ip).toBe('8.8.8.8');
  });

  it('accepte un CIDR et normalise une adresse IPv4-mappée', () => {
    expect(clientIpFrom({ forwardedFor: '8.8.8.8' }, '::ffff:192.168.1.7')).toBe('8.8.8.8');
  });

  it('retombe sur CF-Connecting-IP si tous les sauts sont approuvés', () => {
    expect(clientIpFrom({ forwardedFor: '10.0.0.1', cfConnectingIp: '8.8.4.4' }, '192.168.1.7'))
      .toBe('8.8.4.4');
  });

  it('renvoie unknown sans pair ni en-tête exploitable', () => {
    expect(clientIpFrom({}, undefined)).toBe('unknown');
  });
});
