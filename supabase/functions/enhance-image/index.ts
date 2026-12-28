// Supabase Edge Function: enhance-image
// Supports:
//   1. action: "enhance" (default) -> Cloud AI photo enhancement
//   2. action: "smart_crop" -> Cloud AI face & main-subject 4-side bounding box detection

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { imageBase64, mimeType = 'image/webp', action = 'enhance' } = await req.json();
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return new Response(
        JSON.stringify({ enhanced: false, reason: 'Missing imageBase64' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiKey) {
      return new Response(
        JSON.stringify({
          enhanced: false,
          cropped: false,
          reason: 'GEMINI_API_KEY not configured in Supabase Edge Function Secrets',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

    // Mode 1: AI Face & Subject 4-Side Smart Crop Bounding Box
    if (action === 'smart_crop') {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { inlineData: { mimeType, data: cleanBase64 } },
                  {
                    text: `Detect all human faces and the main agricultural subject. Return ONLY JSON {"ymin":0,"xmin":0,"ymax":1000,"xmax":1000} keeping every face and subject inside with margin.`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!resp.ok) {
        return new Response(
          JSON.stringify({ cropped: false, reason: 'Cloud AI crop request failed' }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const json = await resp.json();
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      try {
        const parsed = JSON.parse(rawText);
        const ymin = Math.max(0, Math.min(450, Number(parsed.ymin ?? 0)));
        const xmin = Math.max(0, Math.min(450, Number(parsed.xmin ?? 0)));
        const ymax = Math.max(ymin + 300, Math.min(1000, Number(parsed.ymax ?? 1000)));
        const xmax = Math.max(xmin + 300, Math.min(1000, Number(parsed.xmax ?? 1000)));
        return new Response(
          JSON.stringify({
            cropped: true,
            box: {
              top: ymin / 10,
              left: xmin / 10,
              bottom: (1000 - ymax) / 10,
              right: (1000 - xmax) / 10,
            },
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      } catch {
        return new Response(
          JSON.stringify({ cropped: false, reason: 'Invalid bounding box response' }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Mode 2: Cloud AI Image Enhancement
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: cleanBase64,
                  },
                },
                {
                  text: `Enhance lighting, sharpness, and natural colors while keeping every person, crop, and machine realistic.`,
                },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['IMAGE'],
          },
        }),
      }
    );

    if (!resp.ok) {
      const errTxt = await resp.text();
      return new Response(
        JSON.stringify({ enhanced: false, reason: `Cloud AI error: ${errTxt.slice(0, 120)}` }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const json = await resp.json();
    const parts = json?.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find((p: { inlineData?: { data?: string; mimeType?: string } }) => p.inlineData?.data);

    if (!imgPart?.inlineData?.data) {
      return new Response(
        JSON.stringify({ enhanced: false, reason: 'No image returned from Cloud AI' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        enhanced: true,
        imageBase64: `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        enhanced: false,
        cropped: false,
        reason: err instanceof Error ? err.message : 'Unexpected error',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
