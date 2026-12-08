import { corsHeaders } from 'npm:@supabase/supabase-js@2.119.2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2.119.2'
import { isInternalCall } from '../_shared/caller-auth.ts'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'
import { followUpTemplateName } from '../_shared/transactional-email-templates/followUpContent.ts'

const responseHeaders = {
  ...corsHeaders,
  'Access-Control-Allow-Headers': `${corsHeaders['Access-Control-Allow-Headers']}, x-internal-secret`,
  'Content-Type': 'application/json',
}

const failureReason = (error: unknown): string => {
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return error.code.slice(0, 120)
  }
  return error instanceof Error ? error.name.slice(0, 120) : 'unknown_error'
}

const isRateLimited = (error: unknown): boolean =>
  Boolean(error && typeof error === 'object' && 'status' in error && error.status === 429)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: responseHeaders })
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: responseHeaders })
  }
  if (!isInternalCall(req)) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: responseHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server configuration error' }), { status: 500, headers: responseHeaders })
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey)

  try {
    const { data: pendingEmails, error: fetchError } = await supabase
      .from('follow_up_emails')
      .select('id, assessment_id, user_id, email, week_number, scheduled_for')
      .eq('status', 'pending')
      .lte('scheduled_for', new Date().toISOString())
      .order('scheduled_for', { ascending: true })
      .limit(50)

    if (fetchError) throw fetchError

    let sent = 0
    let suppressed = 0
    let failed = 0
    let rateLimited = false

    for (const followUp of pendingEmails ?? []) {
      let providerResolved = false
      try {
        const templateName = followUpTemplateName(followUp.week_number)
        const [{ data: assessment, error: assessmentError }, { data: profile, error: profileError }] = await Promise.all([
          supabase.from('assessments').select('pain_regions').eq('id', followUp.assessment_id).single(),
          supabase.from('profiles').select('full_name, preferred_language').eq('user_id', followUp.user_id).maybeSingle(),
        ])
        if (assessmentError) throw assessmentError
        if (profileError) throw profileError

        const result = await sendTemplateEmail(templateName, followUp.email, {
          templateData: {
            name: profile?.full_name ?? '',
            language: profile?.preferred_language ?? 'pt',
            painRegions: assessment?.pain_regions ?? [],
          },
          idempotencyKey: `self-assessment-follow-up-${followUp.id}`,
        })
        providerResolved = true

        const outcome = result.sent ? 'sent' : 'suppressed'
        const { error: updateError } = await supabase
          .from('follow_up_emails')
          .update({
            status: outcome,
            sent_at: result.sent ? new Date().toISOString() : null,
            failure_reason: result.sent ? null : 'recipient_suppressed',
          })
          .eq('id', followUp.id)
          .eq('status', 'pending')
        if (updateError) throw updateError

        if (result.sent) sent += 1
        else suppressed += 1
      } catch (error) {
        if (isRateLimited(error)) {
          rateLimited = true
          console.warn('Follow-up sending paused by the managed email rate limit')
          break
        }

        failed += 1
        console.error('Failed to process self-assessment follow-up', {
          followUpId: followUp.id,
          reason: failureReason(error),
          providerResolved,
        })

        // If delivery already resolved but the local update failed, leave the row
        // pending: the stable idempotency key makes the next daily run safe.
        if (!providerResolved) {
          const { error: failureUpdateError } = await supabase
            .from('follow_up_emails')
            .update({ status: 'failed', failure_reason: failureReason(error) })
            .eq('id', followUp.id)
            .eq('status', 'pending')
          if (failureUpdateError) console.error('Failed to record follow-up failure', { followUpId: followUp.id })
        }
      }
    }

    return new Response(JSON.stringify({
      message: 'Follow-up processing complete',
      checked: pendingEmails?.length ?? 0,
      sent,
      suppressed,
      failed,
      rateLimited,
    }), { headers: responseHeaders })
  } catch (error) {
    console.error('send-follow-up error:', failureReason(error))
    return new Response(JSON.stringify({ error: 'Follow-up processing failed' }), { status: 500, headers: responseHeaders })
  }
})
