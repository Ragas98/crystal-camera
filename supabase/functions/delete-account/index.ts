// =============================================================================
// Supabase Edge Function: delete-account
// Called by: AuthService.deleteAccount() from the client (authenticated user)
// Purpose: Hard-deletes the auth.users row using the service_role key,
//          which cascades to all user data via FK ON DELETE CASCADE.
// Security: JWT is verified — only the authenticated user can delete themselves.
// =============================================================================
// Deploy: supabase functions deploy delete-account

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL         = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SUPABASE_ANON_KEY    = Deno.env.get('SUPABASE_ANON_KEY')!;

serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  // ── 1. Verify the caller's JWT (Supabase anon client) ─────────────────────
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(
      JSON.stringify({ error: 'Missing authorization header.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized — invalid session.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const userId = user.id;

  // ── 2. Revoke all active sessions before deletion ──────────────────────────
  await userClient.auth.signOut();

  // ── 3. Storage cleanup — delete user's Supabase Storage files ─────────────
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  try {
    // Progress photos
    const { data: photoFiles } = await adminClient.storage
      .from('progress-photos')
      .list(userId);

    if (photoFiles && photoFiles.length > 0) {
      await adminClient.storage
        .from('progress-photos')
        .remove(photoFiles.map(f => `${userId}/${f.name}`));
    }

    // Avatar
    const { data: avatarFiles } = await adminClient.storage
      .from('avatars')
      .list(userId);

    if (avatarFiles && avatarFiles.length > 0) {
      await adminClient.storage
        .from('avatars')
        .remove(avatarFiles.map(f => `${userId}/${f.name}`));
    }
  } catch (storageError) {
    // Non-fatal — log and continue with deletion
    console.warn(`[delete-account] Storage cleanup warning for ${userId}:`, storageError);
  }

  // ── 4. Hard delete the auth.users row (cascades to all profile data) ───────
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);

  if (deleteError) {
    console.error(`[delete-account] Failed to delete user ${userId}:`, deleteError);
    return new Response(
      JSON.stringify({ error: 'Failed to delete account. Please contact support.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }

  console.log(`[delete-account] Successfully deleted user ${userId}`);

  return new Response(
    JSON.stringify({ success: true, message: 'Account deleted.' }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
});
