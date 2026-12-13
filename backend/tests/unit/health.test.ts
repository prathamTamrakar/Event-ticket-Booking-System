import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';

describe('Health and fallback endpoints', () => {
  it('returns 200 ok from GET /api/health', async () => {
    const app = createApp();
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('returns uniform JSON 404 for unknown routes', async () => {
    const app = createApp();
    const response = await request(app).get('/api/unknown-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        message: 'Route not found',
        code: 'NOT_FOUND',
      },
    });
  });
});
