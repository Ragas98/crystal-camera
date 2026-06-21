// =============================================================================
// Supabase Edge Function: on-user-created
// Trigger: Called via database webhook on auth.users INSERT
// Purpose: Send a welcome email and perform any additional user setup
//          that can't be done inside a PostgreSQL trigger (e.g. email dispatch).
// =============================================================================
// Deploy: supabase functions deploy on-user-created
// Webhook: Supabase Dashboard → Database → Webhooks → New webhook
//   Table: auth.users | Event: INSERT | URL: <function-url>
// =============================================================================

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL         = Deno.env.get('SUPABASE_URL');
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const RESEND_API_KEY       = Deno.env.get('RESEND_API_KEY') ?? '';
const WEBHOOK_SECRET       = Deno.env.get('WEBHOOK_SECRET');

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY || !WEBHOOK_SECRET) {
  throw new Error('Missing required Supabase edge function secrets.');
}

interface NewUserRecord {
  id: string;
  email: string;
  raw_user_meta_data: {
    full_name?: string;
    name?: string;
    avatar_url?: string;
  };
  created_at: string;
}

interface WebhookPayload {
  type: 'INSERT';
  table: string;
  record: NewUserRecord;
  schema: string;
}

serve(async (req: Request) => {
  // ── Auth guard ─────────────────────────────────────────────────────────────
  const signature = req.headers.get('x-webhook-secret');
  if (signature !== WEBHOOK_SECRET) {
    return new Response('Unauthorized', { status: 401 });
  }

  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const payload: WebhookPayload = await req.json();

    if (payload.type !== 'INSERT' || payload.table !== 'users') {
      return new Response('Ignored', { status: 200 });
    }

    const user = payload.record;
    const displayName =
      user.raw_user_meta_data?.full_name ??
      user.raw_user_meta_data?.name ??
      user.email.split('@')[0];

    // ── 1. Send Welcome Email via Resend ──────────────────────────────────────
    if (RESEND_API_KEY && user.email) {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'FitTrack Pro <welcome@fittrackpro.app>',
          to: [user.email],
          subject: '⚡ Welcome to FitTrack Pro — Your Journey Starts Now',
          html: buildWelcomeEmail(displayName),
        }),
      });
    }

    // ── 2. Create default nutrition goal ──────────────────────────────────────
    // Profile + settings rows are created by the PostgreSQL trigger
    // (handle_new_user). Here we handle higher-level setup.
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

    await supabase.from('nutrition_goals').insert({
      user_id: user.id,
      calorie_target: 2000,
      protein_target_g: 150,
      carbs_target_g: 220,
      fat_target_g: 65,
      water_target_ml: 2500,
      effective_from: new Date().toISOString().split('T')[0],
    });

    // ── 3. Award "First Rep" achievement onboarding step ─────────────────────
    // (achievement ID seeded in migration 007)
    // We don't unlock it here — just track that the user signed up.
    // The actual unlock happens when they complete their first session.

    console.log(`[on-user-created] Setup complete for user ${user.id}`);

    return new Response(
      JSON.stringify({ success: true, userId: user.id }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    console.error('[on-user-created] Error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
});

// ─── Welcome Email Template ───────────────────────────────────────────────────
function buildWelcomeEmail(name: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to FitTrack Pro</title>
</head>
<body style="margin:0;padding:0;background:#030B14;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#030B14;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="580" cellpadding="0" cellspacing="0"
               style="background:linear-gradient(135deg,#0F1F35,#071A2E);border-radius:16px;
                      border:1px solid rgba(99,102,241,0.15);overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="padding:40px;text-align:center;
                       background:linear-gradient(135deg,rgba(99,102,241,0.12),rgba(139,92,246,0.06));">
              <div style="font-size:48px;margin-bottom:12px;">⚡</div>
              <h1 style="color:#fff;font-size:28px;margin:0;font-weight:700;letter-spacing:-0.5px;">
                FitTrack Pro
              </h1>
              <p style="color:rgba(212,228,250,0.5);font-size:12px;margin:6px 0 0;
                         letter-spacing:2px;text-transform:uppercase;">
                Precision Performance
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <h2 style="color:#fff;font-size:22px;margin:0 0 12px;font-weight:600;">
                Welcome, ${name}! 🎯
              </h2>
              <p style="color:rgba(212,228,250,0.7);font-size:15px;line-height:1.7;margin:0 0 24px;">
                Your athlete account is ready. You now have access to the complete FitTrack Pro
                suite — smart workout planning, real-time performance tracking, nutrition logging,
                and AI-powered progress insights.
              </p>

              <!-- CTA -->
              <table cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center" style="padding:16px 0 32px;">
                    <a href="fittrackpro://dashboard"
                       style="display:inline-block;background:linear-gradient(90deg,#6366F1,#8B5CF6);
                              color:#fff;text-decoration:none;font-size:15px;font-weight:600;
                              padding:14px 40px;border-radius:10px;letter-spacing:0.3px;">
                      Open FitTrack Pro →
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Feature Grid -->
              <table cellpadding="12" cellspacing="0" width="100%">
                <tr>
                  <td width="50%" style="vertical-align:top;">
                    <div style="background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.15);
                                border-radius:10px;padding:16px;">
                      <div style="font-size:24px;margin-bottom:8px;">🏋️</div>
                      <div style="color:#fff;font-size:13px;font-weight:600;margin-bottom:4px;">
                        Smart Workouts
                      </div>
                      <div style="color:rgba(212,228,250,0.5);font-size:12px;line-height:1.5;">
                        300+ exercises with video guides & auto-progression
                      </div>
                    </div>
                  </td>
                  <td width="50%" style="vertical-align:top;">
                    <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.15);
                                border-radius:10px;padding:16px;">
                      <div style="font-size:24px;margin-bottom:8px;">📊</div>
                      <div style="color:#fff;font-size:13px;font-weight:600;margin-bottom:4px;">
                        Track Progress
                      </div>
                      <div style="color:rgba(212,228,250,0.5);font-size:12px;line-height:1.5;">
                        Strength curves, body composition & streak tracking
                      </div>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td width="50%" style="vertical-align:top;padding-top:8px;">
                    <div style="background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.15);
                                border-radius:10px;padding:16px;">
                      <div style="font-size:24px;margin-bottom:8px;">🥗</div>
                      <div style="color:#fff;font-size:13px;font-weight:600;margin-bottom:4px;">
                        Nutrition Logging
                      </div>
                      <div style="color:rgba(212,228,250,0.5);font-size:12px;line-height:1.5;">
                        Macro tracking with barcode scanner
                      </div>
                    </div>
                  </td>
                  <td width="50%" style="vertical-align:top;padding-top:8px;">
                    <div style="background:rgba(236,72,153,0.08);border:1px solid rgba(236,72,153,0.15);
                                border-radius:10px;padding:16px;">
                      <div style="font-size:24px;margin-bottom:8px;">🏆</div>
                      <div style="color:#fff;font-size:13px;font-weight:600;margin-bottom:4px;">
                        Achievements
                      </div>
                      <div style="color:rgba(212,228,250,0.5);font-size:12px;line-height:1.5;">
                        Unlock badges and climb the leaderboard
                      </div>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px;border-top:1px solid rgba(99,102,241,0.1);text-align:center;">
              <p style="color:rgba(212,228,250,0.3);font-size:11px;margin:0;line-height:1.6;">
                You're receiving this because you created a FitTrack Pro account.<br/>
                <a href="#" style="color:rgba(99,102,241,0.6);">Unsubscribe</a> ·
                <a href="#" style="color:rgba(99,102,241,0.6);">Privacy Policy</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}
