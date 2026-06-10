import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Vibr8Vault } from '../src/client';
import { Vibr8VaultError } from '../src/errors';

// Mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

function jsonResponse(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
    text: () => Promise.resolve(JSON.stringify(data)),
  } as Response;
}

describe('Vibr8Vault', () => {
  let client: Vibr8Vault;

  beforeEach(() => {
    mockFetch.mockReset();
    client = new Vibr8Vault({ address: 'http://localhost:8200', token: 'ov_test' });
  });

  describe('secrets', () => {
    it('reads a secret', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        path: 'apps/prod', version: 1, data: { KEY: 'val' }, created_at: '2026-01-01T00:00:00Z',
      }));

      const secret = await client.secrets.read('apps/prod');
      expect(secret.data.KEY).toBe('val');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/secrets/apps/prod',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('reads a specific version', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ path: 'x', version: 2, data: {}, created_at: '' }));

      await client.secrets.read('x', { version: 2 });
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/secrets/x?version=2',
        expect.anything(),
      );
    });

    it('writes a secret', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ path: 'apps/prod', version: 1, created_at: '' }));

      const resp = await client.secrets.write('apps/prod', { DB_PASS: 'secret' });
      expect(resp.version).toBe(1);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/secrets/apps/prod',
        expect.objectContaining({ method: 'PUT' }),
      );
    });

    it('deletes a secret', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);

      await client.secrets.delete('apps/prod');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/secrets/apps/prod',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('hard-deletes a secret', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);

      await client.secrets.delete('apps/prod', { hard: true });
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/secrets/apps/prod?hard=true',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('lists secrets', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ keys: ['apps/a', 'apps/b'] }));

      const resp = await client.secrets.list('apps/');
      expect(resp.keys).toEqual(['apps/a', 'apps/b']);
    });

    it('gets secret versions', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        versions: [{ version: 1, created_at: '2026-01-01T00:00:00Z', deleted: false }],
      }));

      const resp = await client.secrets.versions('apps/prod');
      expect(resp.versions).toHaveLength(1);
      expect(resp.versions[0].version).toBe(1);
    });
  });

  describe('tokens', () => {
    it('creates a token', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        id: 'tok_1', token: 'ov_new', type: 'service', expires_at: '', policies: ['default'],
      }));

      const resp = await client.tokens.create({ type: 'service', policies: ['default'] });
      expect(resp.token).toBe('ov_new');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/tokens',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('revokes a token', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);

      await client.tokens.revoke('tok_1');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/tokens/tok_1',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('lists tokens', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ tokens: [] }));

      const resp = await client.tokens.list();
      expect(resp.tokens).toEqual([]);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/tokens',
        expect.objectContaining({ method: 'GET' }),
      );
    });
  });

  describe('auth', () => {
    it('logs in', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        token: 'ov_session', expires_at: '', user: { id: '1', username: 'alice' },
      }));

      const resp = await client.auth.login('alice', 'pass123');
      expect(resp.token).toBe('ov_session');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/login',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('gets current identity', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        admin: false, policies: ['default'], token_type: 'service',
      }));

      const resp = await client.auth.me();
      expect(resp.token_type).toBe('service');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/me',
        expect.objectContaining({ method: 'GET' }),
      );
    });
  });

  describe('users', () => {
    it('creates a user', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        id: 'u1', username: 'bob', policies: [], admin: false, created_at: '', updated_at: '',
      }));

      const resp = await client.users.create({ username: 'bob', password: 'secret' });
      expect(resp.username).toBe('bob');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/users',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('lists users', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ users: [] }));

      const resp = await client.users.list();
      expect(resp.users).toEqual([]);
    });

    it('gets a user', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        id: 'u1', username: 'bob', policies: [], admin: false, created_at: '', updated_at: '',
      }));

      const resp = await client.users.get('u1');
      expect(resp.id).toBe('u1');
    });

    it('updates a user', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        id: 'u1', username: 'bob', policies: ['admin'], admin: false, created_at: '', updated_at: '',
      }));

      const resp = await client.users.update('u1', { policies: ['admin'] });
      expect(resp.policies).toEqual(['admin']);
    });

    it('deletes a user', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);

      await client.users.delete('u1');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/users/u1',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });
  });

  describe('sys', () => {
    it('gets health', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ status: 'ok' }));
      const resp = await client.sys.health();
      expect(resp.status).toBe('ok');
    });

    it('gets status', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ sealed: true, initialized: false }));
      const resp = await client.sys.status();
      expect(resp.sealed).toBe(true);
    });

    it('unseals the vault', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ sealed: false }));
      const resp = await client.sys.unseal('shard-key-1');
      expect(resp.sealed).toBe(false);
    });

    it('seals the vault', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);
      await client.sys.seal();
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/sys/seal',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('initializes the vault', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        keys: ['shard1', 'shard2', 'shard3'], root_token: 'vv_root',
        admin_username: 'admin', admin_password: 'randpass',
      }, 201));

      const resp = await client.sys.init();
      expect(resp.keys).toHaveLength(3);
      expect(resp.root_token).toBe('vv_root');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/sys/init',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('rotates encryption keys', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ rotated: 42, failed: 0 }));

      const resp = await client.sys.rotate();
      expect(resp.rotated).toBe(42);
      expect(resp.failed).toBe(0);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/sys/rotate',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('downloads an encrypted backup', async () => {
      const payload = new Uint8Array([1, 2, 3]).buffer;
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        arrayBuffer: () => Promise.resolve(payload),
        json: () => Promise.reject(new Error('binary body')),
      } as unknown as Response);

      const data = await client.sys.backup('a-long-enough-pass');
      expect(new Uint8Array(data)).toEqual(new Uint8Array([1, 2, 3]));
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/sys/backup',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ passphrase: 'a-long-enough-pass', include_audit: true }),
        }),
      );
    });

    it('passes include_audit: false through to the backup request', async () => {
      mockFetch.mockResolvedValue({
        ok: true, status: 200,
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
      } as unknown as Response);

      await client.sys.backup('a-long-enough-pass', { includeAudit: false });
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/sys/backup',
        expect.objectContaining({
          body: JSON.stringify({ passphrase: 'a-long-enough-pass', include_audit: false }),
        }),
      );
    });

    it('restores a backup via multipart form', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        restored: true, entries: 12, message: 'vault restored and sealed',
      }));

      const resp = await client.sys.restore(new Uint8Array([9, 9]), 'a-long-enough-pass');
      expect(resp.restored).toBe(true);
      expect(resp.entries).toBe(12);

      const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(url).toBe('http://localhost:8200/sys/restore');
      expect(init.method).toBe('POST');
      expect(init.body).toBeInstanceOf(FormData);
      const form = init.body as FormData;
      expect(form.get('passphrase')).toBe('a-long-enough-pass');
      expect(form.get('file')).toBeInstanceOf(Blob);
    });

    it('throws Vibr8VaultError when backup fails', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ error: 'passphrase must be at least 12 characters' }, 400));
      await expect(client.sys.backup('short')).rejects.toThrow(Vibr8VaultError);
    });
  });

  describe('error handling', () => {
    it('throws Vibr8VaultError on 4xx', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ error: 'not found' }, 404));

      await expect(client.secrets.read('missing')).rejects.toThrow(Vibr8VaultError);
    });

    it('includes status code in Vibr8VaultError', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ error: 'forbidden' }, 403));

      try {
        await client.secrets.read('forbidden-path');
        expect.fail('should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(Vibr8VaultError);
        expect((e as Vibr8VaultError).status).toBe(403);
        expect((e as Vibr8VaultError).message).toBe('forbidden');
      }
    });

    it('throws Vibr8VaultError on 5xx', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ error: 'internal error' }, 500));

      await expect(client.sys.health()).rejects.toThrow(Vibr8VaultError);
    });

    it('handles non-JSON error bodies gracefully', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 502,
        json: () => Promise.reject(new Error('not json')),
        text: () => Promise.resolve('Bad Gateway'),
      } as Response);

      await expect(client.sys.health()).rejects.toThrow(Vibr8VaultError);
    });
  });

  describe('configuration', () => {
    it('strips trailing slash from address', async () => {
      const c = new Vibr8Vault({ address: 'http://localhost:8200/', token: 'ov_test' });
      mockFetch.mockResolvedValue(jsonResponse({ status: 'ok' }));

      await c.sys.health();
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/sys/health',
        expect.anything(),
      );
    });

    it('sends Authorization header with token', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ status: 'ok' }));

      await client.sys.health();
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer ov_test',
          }),
        }),
      );
    });

    it('allows setToken to change the token', async () => {
      client.setToken('ov_new_token');
      mockFetch.mockResolvedValue(jsonResponse({ status: 'ok' }));

      await client.sys.health();
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer ov_new_token',
          }),
        }),
      );
    });

    it('omits Authorization header when no token is set', async () => {
      const anonClient = new Vibr8Vault({ address: 'http://localhost:8200' });
      mockFetch.mockResolvedValue(jsonResponse({ status: 'ok' }));

      await anonClient.sys.health();
      const callHeaders = mockFetch.mock.calls[0][1].headers;
      expect(callHeaders).not.toHaveProperty('Authorization');
    });

    it('sends Content-Type for requests with body', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ path: 'x', version: 1, created_at: '' }));

      await client.secrets.write('x', { KEY: 'val' });
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
          }),
        }),
      );
    });
  });

  describe('namespaces', () => {
    it('lists namespaces', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        namespaces: [{ name: 'default', owner: '', type: 'default', created_at: '' }],
      }));

      const resp = await client.namespaces.list();
      expect(resp.namespaces).toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('gets a namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        name: 'default', owner: '', type: 'default', created_at: '',
      }));

      const resp = await client.namespaces.get('default');
      expect(resp.name).toBe('default');
    });

    it('creates a namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        name: 'team-backend', type: 'shared', created_at: '',
      }, 201));

      const resp = await client.namespaces.create('team-backend');
      expect(resp.name).toBe('team-backend');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('deletes a namespace', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);

      await client.namespaces.delete('team-backend');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team-backend',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });
  });

  describe('namespace-scoped secrets', () => {
    it('reads a secret in a namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        path: 'apps/prod', version: 1, data: { KEY: 'val' }, created_at: '',
      }));

      await client.secrets.readNs('team', 'apps/prod');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/secrets/apps/prod',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('writes a secret in a namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ path: 'x', version: 1, created_at: '' }));

      await client.secrets.writeNs('team', 'x', { K: 'v' });
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/secrets/x',
        expect.objectContaining({ method: 'PUT' }),
      );
    });

    it('lists secrets in a namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ keys: ['a', 'b'] }));

      await client.secrets.listNs('team', 'apps/');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/secrets/apps/?list=true',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('deletes a secret in a namespace', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);

      await client.secrets.deleteNs('team', 'apps/prod');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/secrets/apps/prod',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('hard-deletes a secret in a namespace', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);

      await client.secrets.deleteNs('team', 'apps/prod', { hard: true });
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/secrets/apps/prod?hard=true',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('gets secret versions in a namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        versions: [{ version: 1, created_at: '2026-01-01T00:00:00Z', deleted: false }],
      }));

      const resp = await client.secrets.versionsNs('team', 'apps/prod');
      expect(resp.versions).toHaveLength(1);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/secrets/apps/prod?versions=true',
        expect.objectContaining({ method: 'GET' }),
      );
    });
  });

  describe('policies', () => {
    it('lists policies in default namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ policies: ['read-only'] }));

      const resp = await client.policies.list();
      expect(resp.policies).toEqual(['read-only']);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/policies',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('lists policies in a specific namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ policies: ['admin'] }));

      await client.policies.list('team');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/policies',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('creates a policy in a namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ name: 'admin', yaml: '' }));

      await client.policies.create('name: admin\nrules: []', 'team');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/policies',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('deletes a policy in a namespace', async () => {
      mockFetch.mockResolvedValue({ ok: true, status: 204, json: () => Promise.resolve(null), text: () => Promise.resolve('') } as Response);

      await client.policies.delete('admin', 'team');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/policies/admin',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });

    it('gets a policy by name', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ name: 'read-only', yaml: 'name: read-only\nrules: []' }));

      const resp = await client.policies.get('read-only');
      expect(resp.name).toBe('read-only');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/auth/policies/read-only',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('gets a policy by name in a namespace', async () => {
      mockFetch.mockResolvedValue(jsonResponse({ name: 'admin', yaml: '' }));

      const resp = await client.policies.get('admin', 'team');
      expect(resp.name).toBe('admin');
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/v1/namespaces/team/policies/admin',
        expect.objectContaining({ method: 'GET' }),
      );
    });
  });

  describe('audit', () => {
    it('lists audit entries without filters', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        entries: [], total: 0, limit: 50, offset: 0,
      }));

      const resp = await client.audit.list();
      expect(resp.total).toBe(0);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8200/sys/audit',
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('lists audit entries with query params', async () => {
      mockFetch.mockResolvedValue(jsonResponse({
        entries: [], total: 0, limit: 10, offset: 0,
      }));

      await client.audit.list({ action: 'secret.read', limit: 10, offset: 0 });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('/sys/audit?');
      expect(url).toContain('action=secret.read');
      expect(url).toContain('limit=10');
      expect(url).toContain('offset=0');
    });
  });
});
