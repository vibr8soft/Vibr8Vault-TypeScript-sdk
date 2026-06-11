import { Vibr8VaultError } from './errors';
import type {
  Vibr8VaultConfig,
  SecretResponse,
  WriteResponse,
  ListResponse,
  VersionsResponse,
  TokenResponse,
  TokenCreateOpts,
  TokenListResponse,
  LoginResponse,
  MeResponse,
  HealthResponse,
  StatusResponse,
  UnsealResponse,
  InitResponse,
  RotateResponse,
  RestoreResponse,
  UserResponse,
  UserListResponse,
  UserCreateOpts,
  NamespaceResponse,
  NamespaceListResponse,
  PolicyResponse,
  PolicyListResponse,
  AuditListResponse,
  AuditQueryOpts,
} from './types';

export class Vibr8Vault {
  private address: string;
  private token: string | undefined;

  constructor(config: Vibr8VaultConfig) {
    this.address = config.address.replace(/\/$/, '');
    this.token = config.token;
  }

  setToken(token: string | undefined): void {
    this.token = token;
  }

  /** Encode a single path segment (policy name, token id, etc.). */
  private enc(segment: string): string {
    return encodeURIComponent(segment);
  }

  /** Encode a namespace name (may contain slashes for private namespaces). */
  private encNs(ns: string): string {
    return ns.split('/').map(encodeURIComponent).join('/');
  }

  /** Encode a secret path (preserves slashes, encodes each segment). */
  private encPath(path: string): string {
    return path.split('/').map(encodeURIComponent).join('/');
  }

  /** Extract the server's {"error": "..."} message from a failed response. */
  private async errorMessage(resp: Response): Promise<string> {
    let message = `HTTP ${resp.status}`;
    try {
      const err = await resp.json() as { error?: string };
      if (err.error) message = err.error;
    } catch {
      // Non-JSON error body — keep the generic "HTTP <status>" message
    }
    return message;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    if (body) {
      headers['Content-Type'] = 'application/json';
    }

    const resp = await fetch(`${this.address}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!resp.ok) {
      throw new Vibr8VaultError(await this.errorMessage(resp), resp.status, resp);
    }

    if (resp.status === 204) {
      return null as T;
    }

    return resp.json() as Promise<T>;
  }

  secrets = {
    read: (path: string, opts?: { version?: number }): Promise<SecretResponse> => {
      let url = `/v1/secrets/${this.encPath(path)}`;
      if (opts?.version !== undefined) url += `?version=${opts.version}`;
      return this.request('GET', url);
    },
    write: (path: string, data: Record<string, string>): Promise<WriteResponse> => {
      return this.request('PUT', `/v1/secrets/${this.encPath(path)}`, { data });
    },
    delete: (path: string, opts?: { hard?: boolean }): Promise<void> => {
      let url = `/v1/secrets/${this.encPath(path)}`;
      if (opts?.hard) url += '?hard=true';
      return this.request('DELETE', url);
    },
    list: (prefix: string): Promise<ListResponse> => {
      return this.request('GET', `/v1/secrets/${this.encPath(prefix)}?list=true`);
    },
    versions: (path: string): Promise<VersionsResponse> => {
      return this.request('GET', `/v1/secrets/${this.encPath(path)}?versions=true`);
    },
    readNs: (ns: string, path: string, opts?: { version?: number }): Promise<SecretResponse> => {
      let url = `/v1/namespaces/${this.encNs(ns)}/secrets/${this.encPath(path)}`;
      if (opts?.version !== undefined) url += `?version=${opts.version}`;
      return this.request('GET', url);
    },
    writeNs: (ns: string, path: string, data: Record<string, string>): Promise<WriteResponse> => {
      return this.request('PUT', `/v1/namespaces/${this.encNs(ns)}/secrets/${this.encPath(path)}`, { data });
    },
    deleteNs: (ns: string, path: string, opts?: { hard?: boolean }): Promise<void> => {
      let url = `/v1/namespaces/${this.encNs(ns)}/secrets/${this.encPath(path)}`;
      if (opts?.hard) url += '?hard=true';
      return this.request('DELETE', url);
    },
    listNs: (ns: string, prefix: string): Promise<ListResponse> => {
      return this.request('GET', `/v1/namespaces/${this.encNs(ns)}/secrets/${this.encPath(prefix)}?list=true`);
    },
    versionsNs: (ns: string, path: string): Promise<VersionsResponse> => {
      return this.request('GET', `/v1/namespaces/${this.encNs(ns)}/secrets/${this.encPath(path)}?versions=true`);
    },
  };

  tokens = {
    list: (): Promise<TokenListResponse> => {
      return this.request('GET', '/auth/tokens');
    },
    create: (opts: TokenCreateOpts): Promise<TokenResponse> => {
      return this.request('POST', '/auth/tokens', opts);
    },
    revoke: (id: string): Promise<void> => {
      return this.request('DELETE', `/auth/tokens/${id}`);
    },
  };

  auth = {
    login: (username: string, password: string): Promise<LoginResponse> => {
      return this.request('POST', '/auth/login', { username, password });
    },
    me: (): Promise<MeResponse> => {
      return this.request('GET', '/auth/me');
    },
  };

  users = {
    create: (opts: UserCreateOpts): Promise<UserResponse> => {
      return this.request('POST', '/auth/users', opts);
    },
    list: (): Promise<UserListResponse> => {
      return this.request('GET', '/auth/users');
    },
    get: (id: string): Promise<UserResponse> => {
      return this.request('GET', `/auth/users/${id}`);
    },
    update: (id: string, fields: { password?: string; policies?: string[] }): Promise<UserResponse> => {
      return this.request('PUT', `/auth/users/${id}`, fields);
    },
    delete: (id: string): Promise<void> => {
      return this.request('DELETE', `/auth/users/${id}`);
    },
  };

  sys = {
    health: (): Promise<HealthResponse> => {
      return this.request('GET', '/sys/health');
    },
    status: (): Promise<StatusResponse> => {
      return this.request('GET', '/sys/status');
    },
    init: (): Promise<InitResponse> => {
      return this.request('POST', '/sys/init');
    },
    unseal: (key: string): Promise<UnsealResponse> => {
      return this.request('POST', '/sys/unseal', { key });
    },
    seal: (): Promise<void> => {
      return this.request('POST', '/sys/seal');
    },
    rotate: (): Promise<RotateResponse> => {
      return this.request('POST', '/sys/rotate');
    },
    /**
     * Download a passphrase-encrypted backup (.vvb) of the entire vault.
     * Requires an admin (root or operator) token. Audit entries are included
     * unless `includeAudit` is false.
     */
    backup: async (passphrase: string, opts?: { includeAudit?: boolean }): Promise<ArrayBuffer> => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.token) headers['Authorization'] = `Bearer ${this.token}`;
      const resp = await fetch(`${this.address}/sys/backup`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ passphrase, include_audit: opts?.includeAudit ?? true }),
      });
      if (!resp.ok) {
        throw new Vibr8VaultError(await this.errorMessage(resp), resp.status, resp);
      }
      return resp.arrayBuffer();
    },
    /**
     * Restore a backup into a fresh (uninitialized) vault. The vault remains
     * sealed afterwards; unseal it with the shards from the time of the backup.
     */
    restore: async (file: Blob | Uint8Array, passphrase: string): Promise<RestoreResponse> => {
      const form = new FormData();
      form.append('passphrase', passphrase);
      const blob = file instanceof Blob ? file : new Blob([file as BlobPart]);
      form.append('file', blob, 'backup.vvb');
      const resp = await fetch(`${this.address}/sys/restore`, { method: 'POST', body: form });
      if (!resp.ok) {
        throw new Vibr8VaultError(await this.errorMessage(resp), resp.status, resp);
      }
      return resp.json() as Promise<RestoreResponse>;
    },
  };

  namespaces = {
    list: (): Promise<NamespaceListResponse> => {
      return this.request('GET', '/v1/namespaces');
    },
    get: (name: string): Promise<NamespaceResponse> => {
      return this.request('GET', `/v1/namespaces/${this.encNs(name)}`);
    },
    create: (name: string): Promise<NamespaceResponse> => {
      return this.request('POST', '/v1/namespaces', { name });
    },
    delete: (name: string): Promise<void> => {
      return this.request('DELETE', `/v1/namespaces/${this.encNs(name)}`);
    },
  };

  policies = {
    list: (ns?: string): Promise<PolicyListResponse> => {
      const base = ns ? `/v1/namespaces/${this.encNs(ns)}/policies` : '/auth/policies';
      return this.request('GET', base);
    },
    get: (name: string, ns?: string): Promise<PolicyResponse> => {
      const base = ns ? `/v1/namespaces/${this.encNs(ns)}/policies` : '/auth/policies';
      return this.request('GET', `${base}/${this.enc(name)}`);
    },
    create: (yaml: string, ns?: string): Promise<PolicyResponse> => {
      const base = ns ? `/v1/namespaces/${this.encNs(ns)}/policies` : '/auth/policies';
      return this.request('POST', base, { yaml });
    },
    delete: (name: string, ns?: string): Promise<void> => {
      const base = ns ? `/v1/namespaces/${this.encNs(ns)}/policies` : '/auth/policies';
      return this.request('DELETE', `${base}/${this.enc(name)}`);
    },
  };

  audit = {
    list: (opts?: AuditQueryOpts): Promise<AuditListResponse> => {
      const params = new URLSearchParams();
      if (opts) {
        for (const [key, value] of Object.entries(opts)) {
          if (value !== undefined && value !== null) {
            params.set(key, String(value));
          }
        }
      }
      const qs = params.toString();
      return this.request('GET', `/sys/audit${qs ? '?' + qs : ''}`);
    },
  };
}
