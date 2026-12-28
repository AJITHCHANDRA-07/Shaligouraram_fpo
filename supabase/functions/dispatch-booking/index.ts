// Supabase Edge Function: dispatch-booking
// Sends booking notification in the backend via Twilio SMS & Resend Email API (zero browser redirect).
// Deploy: npx supabase functions deploy dispatch-booking --no-verify-jwt
// Secrets: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID, RESEND_API_KEY

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    const {
      booking_code,
      service_name,
      farmer_phone,
      village,
      land_acres,
      slot_date,
      arrival_time,
      dispatch_whatsapp,
      dispatch_email,
    } = payload;

    const messageText = [
      `Shaligouraram FPO - New Booking`,
      `ID: ${booking_code}`,
      `Service: ${service_name}`,
      `Farmer: ${farmer_phone}`,
      `Village: ${village}`,
      `Land: ${land_acres} acres`,
      `Date: ${slot_date} at ${arrival_time}`,
    ].join('\n');

    const results: Record<string, string> = {};

    // 1. Backend Twilio SMS dispatch to driver/default number
    const twilioSid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const twilioToken = Deno.env.get('TWILIO_AUTH_TOKEN');
    const twilioMsgSid = Deno.env.get('TWILIO_MESSAGING_SERVICE_SID');

    if (twilioSid && twilioToken && twilioMsgSid && dispatch_whatsapp) {
      const cleanPhone = String(dispatch_whatsapp).replace(/\D/g, '');
      const toNumber = cleanPhone.length === 10 ? `+91${cleanPhone}` : `+${cleanPhone}`;
      const body = new URLSearchParams({
        To: toNumber,
        MessagingServiceSid: twilioMsgSid,
        Body: messageText,
      });

      const authHeader = btoa(`${twilioSid}:${twilioToken}`);
      const smsRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        }
      );
      results.sms = smsRes.ok ? 'sent' : `error_${smsRes.status}`;
    } else {
      results.sms = 'missing_twilio_secrets';
    }

    // 2. Backend Email dispatch via Resend
    const resendKey = Deno.env.get('RESEND_API_KEY');
    if (resendKey && dispatch_email) {
      const mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'Shaligouraram FPO <onboarding@resend.dev>',
          to: [dispatch_email],
          subject: `New FPO Booking: ${booking_code} (${service_name})`,
          text: messageText,
        }),
      });
      results.email = mailRes.ok ? 'sent' : `error_${mailRes.status}`;
    } else {
      results.email = 'missing_email_secret';
    }

    return new Response(JSON.stringify({ ok: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err) }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
