import express from 'express';
import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion
} from '@whiskeysockets/baileys';
import pino from 'pino';
import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = parseInt(process.env.PORT || '3100', 10);
const LARAVEL_WEBHOOK_URL = process.env.LARAVEL_WEBHOOK_URL || 'http://127.0.0.1:80/api/whatsapp/webhook';
const LARAVEL_WEBHOOK_SECRET = process.env.LARAVEL_WEBHOOK_SECRET || '';
const SESSION_DIR = path.resolve(__dirname, '..', process.env.SESSION_DIR || 'wa-session');

const logger = pino({ level: 'warn' });

let sock = null;
let currentQrDataUrl = null;
let isConnected = false;
let connectedPhone = null;
let connectedName = null;
let isConnecting = false;
const sentByBotIds = new Set();

function trackBotMessage(sentMsg) {
  const id = sentMsg?.key?.id;
  if (!id) return;
  sentByBotIds.add(id);
  setTimeout(() => sentByBotIds.delete(id), 120000);
}

// Ensure session directory exists
if (!fs.existsSync(SESSION_DIR)) {
  fs.mkdirSync(SESSION_DIR, { recursive: true });
}

async function startWhatsApp() {
  if (isConnecting) return;
  isConnecting = true;

  try {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
    const { version, isLatest } = await fetchLatestBaileysVersion();
    console.log(`[DigiPoint-WA] Using Baileys v${version.join('.')} (Latest: ${isLatest})`);

    sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: true,
      logger,
      browser: ['DigiPoint', 'Chrome', '1.0.0'],
      defaultQueryTimeoutMs: 60000,
      syncFullHistory: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          currentQrDataUrl = await QRCode.toDataURL(qr, {
            errorCorrectionLevel: 'M',
            margin: 2,
            scale: 6
          });
          console.log('[DigiPoint-WA] QR code updated and ready for scanning');
        } catch (err) {
          console.error('[DigiPoint-WA] Failed to generate QR data URL:', err);
        }
      }

      if (connection === 'close') {
        isConnected = false;
        connectedPhone = null;
        connectedName = null;

        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        console.log(`[DigiPoint-WA] Connection closed (code: ${statusCode}). Reconnect: ${shouldReconnect}`);

        if (statusCode === DisconnectReason.loggedOut) {
          console.log('[DigiPoint-WA] Session logged out. Clearing session directory...');
          try {
            fs.rmSync(SESSION_DIR, { recursive: true, force: true });
          } catch (e) {
            console.error('[DigiPoint-WA] Error removing session dir:', e);
          }
          currentQrDataUrl = null;
          isConnecting = false;
          setTimeout(() => startWhatsApp(), 3000);
        } else if (shouldReconnect) {
          isConnecting = false;
          setTimeout(() => startWhatsApp(), 4000);
        } else {
          isConnecting = false;
        }
      } else if (connection === 'open') {
        isConnected = true;
        currentQrDataUrl = null;
        isConnecting = false;

        const rawJid = sock.user?.id || '';
        connectedPhone = rawJid.split(':')[0] || rawJid.split('@')[0];
        connectedName = sock.user?.name || 'DigiPoint Bot';

        console.log(`[DigiPoint-WA] Connected successfully as +${connectedPhone} (${connectedName})`);
      }
    });

    // Inbound Messages Listener
    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const msg of messages) {
        try {
          if (!msg.message) continue;

          const remoteJid = msg.key.remoteJid;
          // Ignore groups and status broadcasts
          if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid === 'status@broadcast') {
            continue;
          }

          const isFromMe = Boolean(msg.key.fromMe);
          if (isFromMe) {
            const msgId = msg.key.id;
            if (msgId && sentByBotIds.has(msgId)) {
              sentByBotIds.delete(msgId);
              continue;
            }
          }

          // Extract text content
          const text =
            msg.message?.conversation ||
            msg.message?.extendedTextMessage?.text ||
            msg.message?.imageMessage?.caption ||
            msg.message?.videoMessage?.caption ||
            '';

          if (!isFromMe && (!text || text.trim() === '')) continue;

          const senderPhone = remoteJid.replace('@s.whatsapp.net', '');
          const pushName = msg.pushName || 'Pelanggan';

          if (isFromMe) {
            console.log(`[DigiPoint-WA] Manual admin reply to +${senderPhone}; syncing handoff state`);
            await fetch(LARAVEL_WEBHOOK_URL, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
              },
              body: JSON.stringify({
                from: senderPhone,
                name: pushName,
                message: text.trim() || '[Balasan Admin]',
                from_admin: true,
                secret: LARAVEL_WEBHOOK_SECRET
              })
            }).catch((err) => console.error('[DigiPoint-WA] Admin handoff sync error:', err));
            continue;
          }

          console.log(`[DigiPoint-WA] Inbound from +${senderPhone} (${pushName}): "${text.slice(0, 50)}"`);

          // Forward to Laravel Webhook first (only show typing when bot will actually reply)
          const payload = {
            from: senderPhone,
            name: pushName,
            message: text.trim(),
            secret: LARAVEL_WEBHOOK_SECRET
          };

          const webhookRes = await fetch(LARAVEL_WEBHOOK_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
          });

          if (!webhookRes.ok) {
            console.error(`[DigiPoint-WA] Webhook returned HTTP ${webhookRes.status}`);
            continue;
          }

          const responseData = await webhookRes.json();
          const replyText = responseData?.reply;

          if (replyText && typeof replyText === 'string' && replyText.trim() !== '') {
            // Human simulation: Show typing presence only when bot is replying
            await sock.sendPresenceUpdate('composing', remoteJid);
            await new Promise((r) => setTimeout(r, 1200));

            const sentMsg = await sock.sendMessage(remoteJid, { text: replyText });
            trackBotMessage(sentMsg);
            await sock.sendPresenceUpdate('available', remoteJid);
            console.log(`[DigiPoint-WA] Replied to +${senderPhone}`);
          }
        } catch (err) {
          console.error('[DigiPoint-WA] Error processing inbound message:', err);
        }
      }
    });
  } catch (err) {
    isConnecting = false;
    console.error('[DigiPoint-WA] Error initializing WhatsApp socket:', err);
    setTimeout(() => startWhatsApp(), 5000);
  }
}

// Initialize Express App
const app = express();
app.use(express.json());

// 1. Status Check
app.get('/status', (req, res) => {
  res.json({
    connected: isConnected,
    phone: connectedPhone,
    name: connectedName,
    qrAvailable: !!currentQrDataUrl
  });
});

// 2. QR Code Image / Data
app.get('/qr', (req, res) => {
  res.json({
    ok: true,
    connected: isConnected,
    qr: currentQrDataUrl
  });
});

// 3. Outbound Send Message
app.post('/send', async (req, res) => {
  const { to, message } = req.body;

  if (!to || !message) {
    return res.status(400).json({ ok: false, message: 'Missing "to" or "message" parameter' });
  }

  if (!isConnected || !sock) {
    return res.status(503).json({ ok: false, message: 'WhatsApp bot is not connected' });
  }

  try {
    let cleanPhone = String(to).replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('08')) {
      cleanPhone = '628' + cleanPhone.slice(2);
    } else if (cleanPhone.startsWith('8')) {
      cleanPhone = '628' + cleanPhone.slice(1);
    }

    const targetJid = `${cleanPhone}@s.whatsapp.net`;
    const sentMsg = await sock.sendMessage(targetJid, { text: message });
    trackBotMessage(sentMsg);

    console.log(`[DigiPoint-WA] Outbound sent to +${cleanPhone}`);
    return res.json({ ok: true, message: 'Message sent successfully' });
  } catch (err) {
    console.error(`[DigiPoint-WA] Failed to send message to ${to}:`, err);
    return res.status(500).json({ ok: false, message: err.message });
  }
});

// 4. Logout Session
app.post('/logout', async (req, res) => {
  try {
    if (sock) {
      await sock.logout();
    }
  } catch (e) {
    // Ignore error if already disconnected
  }

  try {
    fs.rmSync(SESSION_DIR, { recursive: true, force: true });
  } catch (e) {
    console.error('[DigiPoint-WA] Error clearing session dir on logout:', e);
  }

  isConnected = false;
  connectedPhone = null;
  connectedName = null;
  currentQrDataUrl = null;
  isConnecting = false;

  setTimeout(() => startWhatsApp(), 1500);

  return res.json({ ok: true, message: 'Session logged out and cleared' });
});

// 5. Restart Socket
app.post('/restart', async (req, res) => {
  if (sock) {
    try {
      sock.end(new Error('Manual restart'));
    } catch (e) {}
  }
  isConnecting = false;
  setTimeout(() => startWhatsApp(), 1000);
  return res.json({ ok: true, message: 'WhatsApp daemon restarting...' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[DigiPoint-WA] Microservice running on http://127.0.0.1:${PORT}`);
  startWhatsApp();
});
