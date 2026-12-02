import { createHandler } from './handler.mjs';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

const handler = createHandler({
  async rpc(action: string, args: unknown) {
    const response = await fetch(`${url}/rest/v1/rpc/nexa_mcp_gateway`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_action: action, p_args: args }),
    });
    const data = await response.json();
    if (!response.ok) {
      const status = data.code === '28000' ? 401 : data.code === '42501' ? 403 : data.code === 'P0001' || data.code?.startsWith('22') || ['23502', '23503', '23514'].includes(data.code) ? 400 : 500;
      const error = new Error(status === 500 ? 'No se pudo completar la operación.' : data.message);
      Object.assign(error, { status, code: status === 401 ? 'invalid_token' : status === 429 ? 'rate_limit_exceeded' : 'invalid_request' });
      throw error;
    }
    return data;
  },
  async browserUser(token: string) {
    const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } });
    return response.ok ? await response.json() : null;
  },
});
Deno.serve(handler);
