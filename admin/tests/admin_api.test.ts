import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { ApiError, adminApi } from '../src/services/api/admin.ts';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}

const storage = new MemoryStorage();
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });

interface CapturedCall {
  url: string;
  init?: RequestInit;
}

let calls: CapturedCall[] = [];
let nextResponse: { ok: boolean; status: number; body: unknown } = { ok: true, status: 200, body: {} };

Object.defineProperty(globalThis, 'fetch', {
  value: async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return {
      ok: nextResponse.ok,
      status: nextResponse.status,
      json: async () => nextResponse.body,
    };
  },
  configurable: true,
});

describe('admin/src/services/api/admin', () => {
  beforeEach(() => {
    storage.clear();
    calls = [];
    nextResponse = { ok: true, status: 200, body: {} };
  });

  it('saves and clears auth tokens and sends Bearer header when present', async () => {
    nextResponse = { ok: true, status: 200, body: { user_id: 1, full_name: 'Admin', email: 'a@b.c', role: 'admin' } };

    await adminApi.currentUser();
    assert.equal(calls[0].url, 'http://localhost:8000/api/v1/auth/me');
    assert.deepEqual(calls[0].init?.headers, { 'Content-Type': 'application/json' });

    adminApi.saveToken('secret-jwt');
    await adminApi.currentUser();
    assert.deepEqual(calls[1].init?.headers, {
      'Content-Type': 'application/json',
      Authorization: 'Bearer secret-jwt',
    });

    adminApi.clearToken();
    await adminApi.currentUser();
    assert.deepEqual(calls[2].init?.headers, { 'Content-Type': 'application/json' });
  });

  it('sends expected HTTP method, URL, and JSON payloads for login, provider decisions, and AI review actions', async () => {
    await adminApi.login('admin@example.com', 'Str0ngPass!');
    assert.equal(calls[0].url, 'http://localhost:8000/api/v1/auth/login');
    assert.equal(calls[0].init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
      email: 'admin@example.com',
      password: 'Str0ngPass!',
    });

    await adminApi.decideProvider(12, 'approve');
    assert.equal(calls[1].url, 'http://localhost:8000/api/v1/admin/providers/12/approve');
    assert.equal(calls[1].init?.method, 'POST');

    await adminApi.reviewUnmatched(5, 'assign', 3);
    assert.equal(calls[2].url, 'http://localhost:8000/api/v1/admin/ai/unmatched-requests/5/review');
    assert.deepEqual(JSON.parse(String(calls[2].init?.body)), { decision: 'assign', categoryId: 3 });

    await adminApi.reviewUnmatched(5, 'close');
    assert.deepEqual(JSON.parse(String(calls[3].init?.body)), { decision: 'close' });

    await adminApi.decide(8, 'reject', 'Electrical');
    assert.equal(calls[4].url, 'http://localhost:8000/api/v1/admin/ai/review-queue/8/reject');
    assert.deepEqual(JSON.parse(String(calls[4].init?.body)), { category: 'Electrical' });
  });

  it('throws ApiError with backend detail or fallback message on non-OK response', async () => {
    nextResponse = { ok: false, status: 403, body: { detail: 'Admin access required' } };
    await assert.rejects(
      () => adminApi.pendingProviders(),
      (err: unknown) => err instanceof ApiError && err.status === 403 && err.message === 'Admin access required',
    );

    nextResponse = { ok: false, status: 500, body: { unexpected: true } };
    await assert.rejects(
      () => adminApi.stats(),
      (err: unknown) => err instanceof ApiError && err.status === 500 && err.message === 'Admin request failed',
    );
  });
});
