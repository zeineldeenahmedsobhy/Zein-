import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Single constant for the default Owner Edit Mode passcode.
// Override anytime via the OWNER_PIN secret in Settings > Secrets, or change it live inside the app once unlocked.
export const OWNER_PIN = (process.env.OWNER_PIN || '').trim() || '2026';

// Server-side salted scrypt hash file for live passcode changes (never stores plaintext)
const PIN_STORE_PATH = path.resolve(__dirname, '.owner-pin.json');
interface StoredPinHash {
  salt: string;
  hash: string;
  updatedAt: string;
}

function loadCustomPinHash(): StoredPinHash | null {
  try {
    if (!fs.existsSync(PIN_STORE_PATH)) return null;
    const raw = JSON.parse(fs.readFileSync(PIN_STORE_PATH, 'utf8')) as Partial<StoredPinHash>;
    if (typeof raw.salt === 'string' && typeof raw.hash === 'string' && raw.salt && raw.hash) {
      return {
        salt: raw.salt,
        hash: raw.hash,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

let activePinHash: StoredPinHash | null = loadCustomPinHash();

function hashPin(pin: string, saltHex?: string): StoredPinHash {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return { salt, hash: derived, updatedAt: new Date().toISOString() };
}

function saveCustomPin(newPin: string): boolean {
  const record = hashPin(newPin);
  activePinHash = record;
  try {
    fs.writeFileSync(PIN_STORE_PATH, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
    return true;
  } catch (err) {
    console.error('Could not persist custom owner PIN hash to disk:', err);
    return false;
  }
}

function resetCustomPin(): boolean {
  activePinHash = null;
  try {
    if (fs.existsSync(PIN_STORE_PATH)) {
      fs.unlinkSync(PIN_STORE_PATH);
    }
    return true;
  } catch (err) {
    console.error('Could not remove custom owner PIN hash file:', err);
    return false;
  }
}

// In-memory owner sessions (never stored in browser localStorage)
const SESSION_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const ownerSessions = new Map<string, number>();

// Basic per-IP failed PIN attempt limiter
const MAX_PIN_ATTEMPTS = 8;
const LOCKOUT_WINDOW_MS = 1000 * 60 * 5;
const failedPinAttempts = new Map<string, { count: number; resetAt: number }>();

function safeEqualPin(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    // Still run timingSafeEqual on equal-length dummy buffers
    crypto.timingSafeEqual(Buffer.alloc(32), Buffer.alloc(32));
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

function verifyOwnerPin(provided: string): boolean {
  if (activePinHash) {
    const expected = Buffer.from(activePinHash.hash, 'hex');
    const actual = crypto.scryptSync(provided, activePinHash.salt, expected.length);
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  }
  return safeEqualPin(provided, OWNER_PIN);
}

function isRateLimited(clientIp: string, now: number): boolean {
  const attempt = failedPinAttempts.get(clientIp);
  return Boolean(attempt && attempt.resetAt > now && attempt.count >= MAX_PIN_ATTEMPTS);
}

function recordFailedAttempt(clientIp: string, now: number): void {
  const attempt = failedPinAttempts.get(clientIp);
  const nextCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
  failedPinAttempts.set(clientIp, { count: nextCount, resetAt: now + LOCKOUT_WINDOW_MS });
}

function rotateOwnerSession(now: number): string {
  ownerSessions.clear();
  const nextToken = crypto.randomBytes(24).toString('hex');
  ownerSessions.set(nextToken, now + SESSION_TTL_MS);
  return nextToken;
}

function getBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function isValidSession(token: string | null): boolean {
  if (!token) return false;
  const expiry = ownerSessions.get(token);
  if (!expiry) return false;
  if (Date.now() > expiry) {
    ownerSessions.delete(token);
    return false;
  }
  return true;
}

const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
const ai = geminiKey
  ? new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const VerifySchema = z.object({
  pin: z.string().min(1).max(64),
});

const ChangePinSchema = z.object({
  currentPin: z.string().min(1).max(64),
  newPin: z.string().trim().min(4).max(64),
});

const ResetPinSchema = z.object({
  currentPin: z.string().min(1).max(64),
});

const OwnerActionSchema = z.object({
  type: z.enum([
    'set_text',
    'set_accent',
    'set_section_visibility',
    'add_announcement',
    'remove_announcement',
    'clear_announcements',
    'add_challenge',
    'remove_challenge',
    'add_guide_plant',
    'remove_guide_plant',
    'add_custom_card',
    'remove_custom_card',
  ]),
  key: z.string().max(80).optional(),
  value: z.string().max(500).optional(),
  accent: z.enum(['emerald', 'teal', 'ocean', 'amber', 'rose', 'indigo', 'lime']).optional(),
  section: z
    .enum([
      'hero',
      'actionButtons',
      'estimates',
      'cooling',
      'monthlyActivity',
      'announcements',
      'customCards',
      'footer',
    ])
    .optional(),
  hidden: z.boolean().optional(),
  id: z.string().max(80).optional(),
  titleContains: z.string().max(120).optional(),
  title: z.string().max(140).optional(),
  body: z.string().max(500).optional(),
  tone: z.enum(['emerald', 'amber', 'sky', 'rose']).optional(),
  points: z.number().min(5).max(500).optional(),
  category: z.enum(['Water', 'Shade', 'Pollinators', 'Community']).optional(),
  nameEn: z.string().max(100).optional(),
  nameAr: z.string().max(100).optional(),
  plantType: z.enum(['Shade Tree', 'Balcony Plant', 'Herb', 'Vegetable', 'Flower']).optional(),
  sunlight: z.enum(['Full Sun', 'Partial Shade', 'Low Light']).optional(),
  waterEveryDays: z.number().min(1).max(30).optional(),
  co2PerYear: z.number().min(0.1).max(200).optional(),
  whyItHelps: z.string().max(300).optional(),
  ctaLabel: z.string().max(60).optional(),
  ctaTab: z.enum(['dashboard', 'garden', 'guide', 'map', 'challenges']).optional(),
});

const CommandSchema = z.object({
  command: z.string().min(1).max(1000),
  context: z
    .object({
      language: z.enum(['en', 'ar']).optional(),
      currentAccent: z.string().max(40).optional(),
      hiddenSections: z.array(z.string().max(40)).max(20).optional(),
      announcementTitles: z.array(z.string().max(140)).max(30).optional(),
      challengeTitles: z.array(z.string().max(140)).max(40).optional(),
      plantNames: z.array(z.string().max(100)).max(50).optional(),
      cardTitles: z.array(z.string().max(140)).max(30).optional(),
    })
    .optional(),
});

const OWNER_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Short plain-English confirmation describing the edits to apply.',
    },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: [
              'set_text',
              'set_accent',
              'set_section_visibility',
              'add_announcement',
              'remove_announcement',
              'clear_announcements',
              'add_challenge',
              'remove_challenge',
              'add_guide_plant',
              'remove_guide_plant',
              'add_custom_card',
              'remove_custom_card',
            ],
          },
          key: { type: 'string' },
          value: { type: 'string' },
          accent: {
            type: 'string',
            enum: ['emerald', 'teal', 'ocean', 'amber', 'rose', 'indigo', 'lime'],
          },
          section: {
            type: 'string',
            enum: [
              'hero',
              'actionButtons',
              'estimates',
              'cooling',
              'monthlyActivity',
              'announcements',
              'customCards',
              'footer',
            ],
          },
          hidden: { type: 'boolean' },
          titleContains: { type: 'string' },
          title: { type: 'string' },
          body: { type: 'string' },
          tone: { type: 'string', enum: ['emerald', 'amber', 'sky', 'rose'] },
          points: { type: 'number' },
          category: { type: 'string', enum: ['Water', 'Shade', 'Pollinators', 'Community'] },
          nameEn: { type: 'string' },
          nameAr: { type: 'string' },
          plantType: {
            type: 'string',
            enum: ['Shade Tree', 'Balcony Plant', 'Herb', 'Vegetable', 'Flower'],
          },
          sunlight: { type: 'string', enum: ['Full Sun', 'Partial Shade', 'Low Light'] },
          waterEveryDays: { type: 'number' },
          co2PerYear: { type: 'number' },
          whyItHelps: { type: 'string' },
          ctaLabel: { type: 'string' },
          ctaTab: {
            type: 'string',
            enum: ['dashboard', 'garden', 'guide', 'map', 'challenges'],
          },
        },
        required: ['type'],
      },
    },
  },
  required: ['summary', 'actions'],
};

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'Planet Savers', timestamp: new Date().toISOString() });
});

app.post('/api/owner/verify', (req, res) => {
  const clientIp = req.ip || 'unknown';
  const now = Date.now();
  if (isRateLimited(clientIp, now)) {
    res.status(429).json({ error: 'Too many incorrect attempts. Please wait a few minutes.' });
    return;
  }

  const parsed = VerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a passcode.' });
    return;
  }

  if (!verifyOwnerPin(parsed.data.pin.trim())) {
    recordFailedAttempt(clientIp, now);
    res.status(401).json({ error: 'Incorrect passcode.' });
    return;
  }

  failedPinAttempts.delete(clientIp);
  const token = crypto.randomBytes(24).toString('hex');
  ownerSessions.set(token, now + SESSION_TTL_MS);

  res.json({
    ok: true,
    token,
    geminiEnabled: Boolean(ai),
    hasCustomPin: Boolean(activePinHash),
  });
});

app.post('/api/owner/change-pin', (req, res) => {
  const token = getBearerToken(req);
  if (!isValidSession(token)) {
    res.status(401).json({ error: 'Owner session expired. Please unlock again.' });
    return;
  }

  const clientIp = req.ip || 'unknown';
  const now = Date.now();
  if (isRateLimited(clientIp, now)) {
    res.status(429).json({ error: 'Too many incorrect attempts. Please wait a few minutes.' });
    return;
  }

  const parsed = ChangePinSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'New passcode must be between 4 and 64 characters.' });
    return;
  }

  const currentPin = parsed.data.currentPin.trim();
  const newPin = parsed.data.newPin.trim();

  if (!verifyOwnerPin(currentPin)) {
    recordFailedAttempt(clientIp, now);
    res.status(401).json({ error: 'Current passcode is incorrect.' });
    return;
  }

  failedPinAttempts.delete(clientIp);
  const persisted = saveCustomPin(newPin);
  const nextToken = rotateOwnerSession(now);

  res.json({
    ok: true,
    token: nextToken,
    persisted,
    hasCustomPin: true,
  });
});

app.post('/api/owner/reset-pin', (req, res) => {
  const token = getBearerToken(req);
  if (!isValidSession(token)) {
    res.status(401).json({ error: 'Owner session expired. Please unlock again.' });
    return;
  }

  const clientIp = req.ip || 'unknown';
  const now = Date.now();
  if (isRateLimited(clientIp, now)) {
    res.status(429).json({ error: 'Too many incorrect attempts. Please wait a few minutes.' });
    return;
  }

  const parsed = ResetPinSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter your current passcode.' });
    return;
  }

  if (!verifyOwnerPin(parsed.data.currentPin.trim())) {
    recordFailedAttempt(clientIp, now);
    res.status(401).json({ error: 'Current passcode is incorrect.' });
    return;
  }

  failedPinAttempts.delete(clientIp);
  resetCustomPin();
  const nextToken = rotateOwnerSession(now);

  res.json({
    ok: true,
    token: nextToken,
    hasCustomPin: false,
  });
});

app.post('/api/owner/logout', (req, res) => {
  const token = getBearerToken(req);
  if (token) ownerSessions.delete(token);
  res.json({ ok: true });
});

app.post('/api/owner/command', async (req, res) => {
  const token = getBearerToken(req);
  if (!isValidSession(token)) {
    res.status(401).json({ error: 'Owner session expired. Please unlock again.' });
    return;
  }

  const parsed = CommandSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid edit command.' });
    return;
  }

  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Using built-in offline command parser.',
      fallback: true,
    });
    return;
  }

  const { command, context } = parsed.data;
  const systemInstruction = `You convert an app owner's natural-language edit request for the "Planet Savers" urban greening web app into structured JSON actions.
Allowed set_text keys: brand, tagline, dashboard.heroTitle, dashboard.heroSub, dashboard.logPlant, dashboard.reportSpot, dashboard.shareCard, dashboard.backupBtn, garden.title, garden.subtitle, garden.logBtn, guide.title, guide.subtitle, map.title, map.subtitle, map.reportBtn, challenges.title, challenges.subtitle.
Allowed sections for set_section_visibility: hero, actionButtons, estimates, cooling, monthlyActivity, announcements, customCards, footer.
Allowed accent colors for set_accent: emerald, teal, ocean, amber, rose, indigo, lime.
Keep actions minimal, accurate, and directly matching what the owner asked.`;

  const promptText = `Owner context: ${JSON.stringify(context ?? {})}\nOwner command: ${command}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptText,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: OWNER_JSON_SCHEMA,
      },
    });

    const rawText = interaction.output_text?.trim() || '{}';
    const rawJson = JSON.parse(rawText) as { summary?: unknown; actions?: unknown };
    const rawActions = Array.isArray(rawJson.actions) ? rawJson.actions : [];
    const safeActions = rawActions
      .map((item) => OwnerActionSchema.safeParse(item))
      .filter((r): r is { success: true; data: z.infer<typeof OwnerActionSchema> } => r.success)
      .map((r) => r.data);

    const summary =
      typeof rawJson.summary === 'string' && rawJson.summary.trim()
        ? rawJson.summary.trim()
        : safeActions.length > 0
          ? `Prepared ${safeActions.length} edit action(s).`
          : 'No matching edits were generated.';

    res.json({ ok: true, summary, actions: safeActions });
  } catch (err: unknown) {
    console.error('Owner Gemini command error:', err);
    res.status(502).json({
      error: 'Could not reach Gemini right now. You can try again or use the offline parser.',
      fallback: true,
    });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Planet Savers server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Planet Savers server:', err);
  process.exit(1);
});
