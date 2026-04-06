import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from '../_lib/firebase.js';
import axios from 'axios';
import { google, Auth } from 'googleapis';

const GOOGLE_CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || '';

async function getCalendarClient() {
  const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!credentials) return null;

  try {
    const jsonStr = credentials.trim().startsWith('{')
      ? credentials
      : Buffer.from(credentials, 'base64').toString('utf-8');
    const key = JSON.parse(jsonStr);
    const auth = new Auth.GoogleAuth({
      credentials: { client_email: key.client_email, private_key: key.private_key },
      scopes: ['https://www.googleapis.com/auth/calendar'],
    });
    const authClient = await auth.getClient();
    return google.calendar({ version: 'v3', auth: authClient as Auth.OAuth2Client });
  } catch (error) {
    console.error('Failed to initialize calendar client:', error);
    return null;
  }
}

async function deleteCalendarEvent(eventId: string): Promise<boolean> {
  const calendar = await getCalendarClient();
  if (!calendar) return false;

  try {
    await calendar.events.delete({ calendarId: GOOGLE_CALENDAR_ID, eventId });
    return true;
  } catch (error) {
    console.error('Calendar event deletion failed:', error);
    return false;
  }
}

async function sendLineNotification(
  userName: string, menuName: string, dateStr: string, time: string, action: 'created' | 'cancelled'
): Promise<void> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const adminUserId = process.env.LINE_ADMIN_USER_ID;
  if (!token || !adminUserId) return;

  const prefix = action === 'created'
    ? '隠れ家サロン polaris\n🆕 新規予約'
    : '隠れ家サロン polaris\n❌ キャンセル';
  const message = `${prefix}\n\n👤 ${userName}\n📋 ${menuName}\n📅 ${dateStr}\n🕐 ${time}`;

  try {
    await axios.post(
      'https://api.line.me/v2/bot/message/push',
      { to: adminUserId, messages: [{ type: 'text', text: message }] },
      { headers: { Authorization: `Bearer ${token}` } }
    );
  } catch (error) {
    console.error('LINE notification failed:', error);
  }
}

interface LiffProfile {
  userId: string;
  displayName: string;
  pictureUrl?: string;
}

async function verifyLiffToken(req: VercelRequest): Promise<LiffProfile | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;

  const accessToken = authHeader.substring(7);

  if (process.env.NODE_ENV !== 'production' && accessToken === 'mock-access-token-for-development') {
    return { userId: 'U_dev_user_12345', displayName: '開発ユーザー' };
  }

  try {
    const response = await axios.get<LiffProfile>('https://api.line.me/v2/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return response.data;
  } catch {
    return null;
  }
}

function formatDateStr(dateStr: string): string {
  const days = ['日', '月', '火', '水', '木', '金', '土'];
  const date = new Date(dateStr + 'T00:00:00+09:00');
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const day = days[date.getDay()];
  return `${y}年${m}月${d}日(${day})`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const profile = await verifyLiffToken(req);
  if (!profile) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { id } = req.query;
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'Booking ID is required' });
  }

  try {
    const db = getDb();

    // ユーザーを取得
    const userSnapshot = await db.collection('users')
      .where('lineUserId', '==', profile.userId)
      .limit(1)
      .get();

    if (userSnapshot.empty) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userId = userSnapshot.docs[0].id;

    // 予約を取得
    const bookingDoc = await db.collection('bookings').doc(id).get();

    if (!bookingDoc.exists) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const bookingData = bookingDoc.data()!;

    // ユーザーの予約かどうかを確認
    if (bookingData.userId !== userId) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (req.method === 'GET') {
      return res.status(200).json({
        id: bookingDoc.id,
        date: bookingData.timeSlotDate,
        startTime: bookingData.timeSlotStartTime,
        endTime: bookingData.timeSlotEndTime,
        status: bookingData.status,
        menuName: bookingData.menuName || null,
        notes: bookingData.notes,
        createdAt: bookingData.createdAt?.toDate?.() ? bookingData.createdAt.toDate().toISOString() : new Date().toISOString(),
      });
    }

    if (req.method === 'DELETE') {
      if (bookingData.status !== 'CONFIRMED') {
        return res.status(400).json({ error: 'Only confirmed bookings can be cancelled' });
      }

      await bookingDoc.ref.update({
        status: 'CANCELLED',
        updatedAt: new Date(),
      });

      if (bookingData.calendarEventId) {
        deleteCalendarEvent(bookingData.calendarEventId);
      }

      const formattedDate = formatDateStr(bookingData.timeSlotDate);
      const timeRange = `${bookingData.timeSlotStartTime}〜${bookingData.timeSlotEndTime}`;
      sendLineNotification(bookingData.userDisplayName, bookingData.menuName || '施術', formattedDate, timeRange, 'cancelled');

      return res.status(200).json({ message: 'Booking cancelled' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
