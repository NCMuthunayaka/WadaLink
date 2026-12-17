import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AxiosError, type AxiosResponse } from 'axios';

import { toApiError, toResult } from '@/services/api/helpers';
import { mapAuthResponse, mapUser, toNumber } from '@/services/api/mappers';

describe('services/api/helpers', () => {
  it('normalizes Axios string detail, FastAPI validation arrays, network, and generic errors', () => {
    const stringErr = new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: {} as AxiosResponse['config'],
      data: { detail: 'Email already registered' },
    });
    assert.deepEqual(toApiError(stringErr), { status: 400, message: 'Email already registered' });

    const validationErr = new AxiosError('Unprocessable', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: {},
      config: {} as AxiosResponse['config'],
      data: { detail: [{ loc: ['body', 'hourly_rate'], msg: 'Value error, must be positive' }] },
    });
    assert.deepEqual(toApiError(validationErr), { status: 422, message: 'hourly rate: must be positive' });

    const networkErr = new AxiosError('Network Error', 'ERR_NETWORK');
    assert.deepEqual(toApiError(networkErr), { status: 'NETWORK', message: 'Network Error' });

    const plainErr = Object.assign(new Error('Mock failure'), { status: 404 });
    assert.deepEqual(toApiError(plainErr), { status: 404, message: 'Mock failure' });

    assert.deepEqual(toApiError('non-error'), { status: 'UNKNOWN', message: 'Unexpected error' });
  });

  it('wraps resolved and rejected promises in RTK Query result shape', async () => {
    assert.deepEqual(await toResult(async () => 42), { data: 42 });
    const res = await toResult(async () => {
      throw new Error('boom');
    });
    assert.deepEqual(res, { error: { status: 'UNKNOWN', message: 'boom' } });
  });
});

describe('services/api/mappers', () => {
  it('maps valid user and auth DTOs and rejects unknown role or status', () => {
    const session = mapAuthResponse({
      access_token: 'jwt-token',
      user: {
        user_id: 99,
        full_name: 'Nimal Silva',
        email: 'nimal@example.com',
        phone: null,
        role: 'provider',
        account_status: 'active',
      },
    });
    assert.deepEqual(session, {
      token: 'jwt-token',
      user: {
        id: '99',
        name: 'Nimal Silva',
        email: 'nimal@example.com',
        phone: undefined,
        role: 'provider',
        accountStatus: 'active',
      },
    });

    assert.throws(
      () =>
        mapUser({
          user_id: 1,
          full_name: 'X',
          email: 'x@example.com',
          phone: null,
          role: 'ghost',
          account_status: 'active',
        }),
      /Unexpected account role/,
    );

    assert.throws(
      () =>
        mapUser({
          user_id: 1,
          full_name: 'X',
          email: 'x@example.com',
          phone: null,
          role: 'customer',
          account_status: 'deleted',
        }),
      /Unexpected account status/,
    );
  });

  it('parses numeric strings and ignores empty or non-finite values', () => {
    assert.equal(toNumber(85), 85);
    assert.equal(toNumber('85.50'), 85.5);
    assert.equal(toNumber(''), undefined);
    assert.equal(toNumber(null), undefined);
    assert.equal(toNumber(undefined), undefined);
    assert.equal(toNumber('not-a-number'), undefined);
  });
});
