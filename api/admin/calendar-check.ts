import type { VercelRequest, VercelResponse } from '@vercel/node';
import { google, Auth } from 'googleapis';
import { verifyAdmin } from '../_lib/adminAuth.js';
import { GOOGLE_CALENDAR_ID } from '../_lib/salon-config.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-admin-pin');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const isAdmin = await verifyAdmin(req);
  if (!isAdmin) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const result: {
    calendarId: boolean;
    serviceAccount: boolean;
    connected: boolean;
    calendarName?: string;
    error?: string;
  } = {
    calendarId: !!GOOGLE_CALENDAR_ID,
    serviceAccount: !!process.env.GOOGLE_SERVICE_ACCOUNT_KEY,
    connected: false,
  };

  if (!GOOGLE_CALENDAR_ID || !process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
    return res.status(200).json(result);
  }

  try {
    const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_KEY!;
    const jsonStr = credentials.trim().startsWith('{')
      ? credentials
      : Buffer.from(credentials, 'base64').toString('utf-8');
    const key = JSON.parse(jsonStr);

    if (!key.private_key) {
      result.error = 'サービスアカウントキーにprivate_keyがありません';
      return res.status(200).json(result);
    }

    const auth = new Auth.GoogleAuth({
      credentials: { client_email: key.client_email, private_key: key.private_key },
      scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    });
    const authClient = await auth.getClient();
    const calendar = google.calendar({ version: 'v3', auth: authClient as Auth.OAuth2Client });

    const calendarInfo = await calendar.calendars.get({ calendarId: GOOGLE_CALENDAR_ID });
    result.connected = true;
    result.calendarName = calendarInfo.data.summary || undefined;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    result.error = message;
  }

  return res.status(200).json(result);
}
