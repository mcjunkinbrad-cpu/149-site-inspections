import express from 'express';
import OpenAI from 'openai';

const app = express();
const port = Number(process.env.PORT || 10000);
const apiKey = process.env.OPENAI_API_KEY;
const client = apiKey ? new OpenAI({ apiKey }) : null;

const allowedOrigins = new Set([
  'https://americanpropertyai.com',
  'https://www.americanpropertyai.com',
  'https://mcjunkinbrad-cpu.github.io'
]);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '25mb' }));

app.get('/', (_req, res) => {
  res.json({ ok: true, service: 'APAI Intelligence', status: 'live' });
});

app.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    service: 'APAI Intelligence',
    status: 'live',
    aiConfigured: Boolean(apiKey),
    timestamp: new Date().toISOString()
  });
});

function requireAI(_req, res, next) {
  if (!client) {
    return res.status(503).json({
      ok: false,
      code: 'AI_NOT_CONFIGURED',
      message: 'APAI Intelligence is online, but the OpenAI API key is not configured.'
    });
  }
  next();
}

app.post('/api/agent', requireAI, async (req, res) => {
  try {
    const { message = '', context = {}, callSign = 'Watson' } = req.body || {};
    if (!String(message).trim()) {
      return res.status(400).json({ ok: false, message: 'A question or command is required.' });
    }

    const instructions = `You are APAI Intelligence, an assistant for professional property inspectors. The inspector may call you ${callSign}. Use only the supplied inspection context and the user's request. Never invent observations, measurements, causes, code violations, product data, or prices. If evidence is insufficient, say so. Be concise and field-friendly. For requested app changes, propose an action and require confirmation rather than claiming the change is complete. Return JSON with keys: answer (string), confidence (high|medium|low|insufficient), action (object|null), sources (array of short strings), missingInformation (array of strings).`;

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      instructions,
      input: JSON.stringify({ request: message, inspectionContext: context })
    });

    let parsed;
    try {
      parsed = JSON.parse(response.output_text);
    } catch {
      parsed = {
        answer: response.output_text || 'I could not produce a response.',
        confidence: 'low',
        action: null,
        sources: [],
        missingInformation: []
      };
    }

    res.json({ ok: true, ...parsed, responseId: response.id });
  } catch (error) {
    console.error('Agent error:', error);
    res.status(500).json({ ok: false, code: 'AGENT_ERROR', message: 'APAI Intelligence could not complete the request.' });
  }
});

app.post('/api/analyze-photo', requireAI, async (req, res) => {
  try {
    const { imageDataUrl, context = {}, callSign = 'Watson' } = req.body || {};
    if (!imageDataUrl || !String(imageDataUrl).startsWith('data:image/')) {
      return res.status(400).json({ ok: false, message: 'A valid image is required.' });
    }

    const prompt = `You are APAI Visual Intelligence, called ${callSign} by this inspector. Analyze only visible evidence in this property-inspection photo. Do not diagnose concealed conditions, claim causation, identify mold as confirmed, invent measurements, or declare code violations. Context: ${JSON.stringify(context)}. Return concise JSON with: issueDetected (boolean), title, classification (Satisfactory|Monitor|Repair|Safety|Inaccessible|Not Inspected), description, recommendation, confidence (high|medium|low|insufficient), visibleEvidence (array), limitations (array), suggestedAdditionalPhoto.`;

    const response = await client.responses.create({
      model: process.env.OPENAI_VISION_MODEL || process.env.OPENAI_MODEL || 'gpt-4.1-mini',
      input: [{
        role: 'user',
        content: [
          { type: 'input_text', text: prompt },
          { type: 'input_image', image_url: imageDataUrl }
        ]
      }]
    });

    let parsed;
    try {
      parsed = JSON.parse(response.output_text);
    } catch {
      parsed = {
        issueDetected: false,
        title: 'Inspector review required',
        classification: 'Not Inspected',
        description: response.output_text || '',
        recommendation: '',
        confidence: 'low',
        visibleEvidence: [],
        limitations: ['Structured result was not available.'],
        suggestedAdditionalPhoto: ''
      };
    }

    res.json({ ok: true, ...parsed, responseId: response.id });
  } catch (error) {
    console.error('Photo analysis error:', error);
    res.status(500).json({ ok: false, code: 'PHOTO_ANALYSIS_ERROR', message: 'The photo could not be analyzed.' });
  }
});

app.use((_req, res) => res.status(404).json({ ok: false, message: 'Not found.' }));

app.listen(port, '0.0.0.0', () => {
  console.log(`APAI Intelligence listening on port ${port}`);
});
