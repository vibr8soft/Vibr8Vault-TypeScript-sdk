export interface Vibr8VaultConfig {
  address: string;
  token?: string;
}

export interface SecretResponse {
  path: string;
  version: number;
  data: Record<string, string>;
  created_at: string;
}

export interface WriteResponse {
  path: string;
  version: number;
  created_at: string;
}

export interface VersionInfo {
  version: number;
  created_at: string;
  deleted: boolean;
}

export interface VersionsResponse {
  versions: VersionInfo[];
}

export interface ListResponse {
  keys: string[];
}

export interface TokenResponse {
  id: string;
  token: string;
  type: string;
  expires_at: string;
  policies: string[];
}

export interface TokenListItem {
  id: string;
  type: string;
  policies: string[];
  expires_at: string;
  created_at: string;
}

export interface TokenListResponse {
  tokens: TokenListItem[];
}

export interface TokenCreateOpts {
  type?: string;
  ttl?: string;
  policies?: string[];
  max_uses?: number;
}

export interface LoginResponse {
  token: string;
  expires_at: string;
  user: {
    id: string;
    username: string;
    admin: boolean;
  };
}

export interface MeResponse {
  admin: boolean;
  policies: string[];
  token_type: string;
}

export interface HealthResponse {
  status: string;
}

export interface StatusResponse {
  sealed: boolean;
  initialized: boolean;
}

export interface UnsealResponse {
  sealed: boolean;
}

export interface InitResponse {
  keys: string[];
  root_token: string;
  admin_username?: string;
  admin_password?: string;
}

export interface RotateResponse {
  rotated: number;
  failed: number;
  errors?: string[];
}

export interface RestoreResponse {
  restored: boolean;
  entries: number;
  message: string;
}

export interface UserResponse {
  id: string;
  username: string;
  policies: string[];
  admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserListResponse {
  users: UserResponse[];
}

export interface UserCreateOpts {
  username: string;
  password: string;
  policies?: string[];
}

export interface NamespaceResponse {
  name: string;
  owner: string;
  type: string;
  created_at: string;
}

export interface NamespaceListResponse {
  namespaces: NamespaceResponse[];
}

export interface PolicyResponse {
  name: string;
  yaml: string;
}

export interface PolicyListResponse {
  policies: string[];
}

// Audit types
export interface AuditActor {
  token_id?: string;
  user_id?: string;
  username?: string;
  ip?: string;
}

export interface AuditResource {
  type?: string;
  path?: string;
  namespace?: string;
}

export interface AuditEntry {
  timestamp: string;
  action: string;
  actor: AuditActor;
  resource: AuditResource;
  result: string;
  severity: string;
  detail?: string;
  request_id?: string;
}

export interface AuditListResponse {
  entries: AuditEntry[];
  total: number;
  limit: number;
  offset: number;
}

export interface AuditQueryOpts {
  action?: string;
  username?: string;
  namespace?: string;
  type?: string;
  severity?: string;
  result?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}
