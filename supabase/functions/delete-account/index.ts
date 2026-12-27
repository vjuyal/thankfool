// @ts-nocheck -- this file runs in Supabase's Deno runtime, outside Expo's TS environment.
import { createClient } from 'npm:@supabase/supabase-js@2';

const jsonHeaders = {
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/json',
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: jsonHeaders });
  }
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      headers: jsonHeaders,
      status: 405,
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authorization = request.headers.get('Authorization');

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server configuration is incomplete' }), {
      headers: jsonHeaders,
      status: 500,
    });
  }
  if (!authorization) {
    return new Response(JSON.stringify({ error: 'Authentication required' }), {
      headers: jsonHeaders,
      status: 401,
    });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    return new Response(
      JSON.stringify({ error: userError?.message ?? 'Authentication required' }),
      { headers: jsonHeaders, status: 401 },
    );
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: prepareError } = await admin.rpc('prepare_account_deletion', {
    target_user_id: user.id,
  });
  if (prepareError)
    return serverError('Could not prepare account deletion', prepareError);

  try {
    for (const bucket of ['post-photos', 'profile-photos']) {
      const paths = await listUserObjects(admin, bucket, user.id);
      for (let offset = 0; offset < paths.length; offset += 100) {
        const { error } = await admin.storage
          .from(bucket)
          .remove(paths.slice(offset, offset + 100));
        if (error) return serverError(`Could not remove ${bucket}`, error);
      }
    }
  } catch (error) {
    return serverError('Could not enumerate stored photos', normalizeError(error));
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return serverError('Could not delete auth user', deleteError);

  return new Response(JSON.stringify({ deleted: true }), {
    headers: jsonHeaders,
    status: 200,
  });
});

async function listUserObjects(
  admin: ReturnType<typeof createClient>,
  bucket: string,
  userId: string,
) {
  const paths: string[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await admin.storage.from(bucket).list(userId, {
      limit: 1000,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) throw error;
    if (!data || data.length === 0) break;
    paths.push(...data.filter((item) => item.id).map((item) => `${userId}/${item.name}`));
    if (data.length < 1000) break;
    offset += data.length;
  }

  return paths;
}

function serverError(
  label: string,
  error: { message: string; code?: string; details?: string },
) {
  console.error(label, error);
  return new Response(JSON.stringify({ error: label, ...error }), {
    headers: jsonHeaders,
    status: 500,
  });
}

function normalizeError(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) {
    return { message: String(error.message) };
  }
  return { message: String(error) };
}
