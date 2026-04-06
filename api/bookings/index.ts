import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from '../_lib/firebase.js';
import { FieldValue } from 'firebase-admin/firestore';
import axios from 'axios';
import { google, Auth } from 'googleapis';
import { SALON_ID, GOOGLE_CALENDAR_ID, generateTimeSlots } from '../_lib/salon-config.js';

async function addCalendarEvent(
  summary: string, date: string, startTime: string, endTime: string
): Promise<string | null> {
  const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!credentials) return null;

  try {
    const jsonStr = credentials.trim().startsWith('{')
      ? credentials
      : Buffer.from(credentials, 'base64').toString('utf-8');
    const key = JSON.parse(jsonStr);
    if (!key.private_key) return null;

    const auth = new Auth.GoogleAuth({
      credentials: { client_email: key.client_email, private_key: key.private_key },
      scopes: ['https://www.googleapis.com/auth/calendar'],
    });
    const authClient = await auth.getClient();
    const calendar = google.calendar({ version: 'v3', auth: authClient as Auth.OAuth2Client });

    const response = await calendar.events.insert({
      calendarId: GOOGLE_CALENDAR_ID,
      requestBody: {
        summary,
        start: { dateTime: `${date}T${startTime}:00`, timeZone: 'Asia/Tokyo' },
        end: { dateTime: `${date}T${endTime}:00`, timeZone: 'Asia/Tokyo' },
      },
    });
    return response.data.id || null;
  } catch (error) {
    console.error('Calendar event creation failed:', error);
    return null;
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const profile = await verifyLiffToken(req);
  if (!profile) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const db = getDb();
    const usersRef = db.collection('users');

    // ユーザーを取得または作成
    const userSnapshot = await usersRef.where('lineUserId', '==', profile.userId).limit(1).get();

    let userId: string;
    let userDisplayName: string;

    if (userSnapshot.empty) {
      const now = FieldValue.serverTimestamp();
      const newUserRef = await usersRef.add({
        lineUserId: profile.userId,
        displayName: profile.displayName,
        pictureUrl: profile.pictureUrl || null,
        createdAt: now,
        updatedAt: now,
      });
      userId = newUserRef.id;
      userDisplayName = profile.displayName;
    } else {
      const userDoc = userSnapshot.docs[0];
      userId = userDoc.id;
      userDisplayName = userDoc.data().displayName;
    }

    if (req.method === 'GET') {
      const bookingsSnapshot = await db.collection('bookings')
        .where('salonId', '==', SALON_ID)
        .where('userId', '==', userId)
        .get();

      const bookings = bookingsSnapshot.docs.map(doc => {
        const data = doc.data();
        const createdAt = data.createdAt?.toDate?.() ? data.createdAt.toDate().toISOString() : new Date().toISOString();
        return {
          id: doc.id,
          date: data.timeSlotDate,
          startTime: data.timeSlotStartTime,
          endTime: data.timeSlotEndTime,
          status: data.status,
          menuName: data.menuName || null,
          menuPrice: data.menuPrice || null,
          staffName: data.staffName || null,
          notes: data.notes,
          createdAt,
        };
      });

      bookings.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return res.status(200).json(bookings);
    }

    if (req.method === 'POST') {
      const { timeSlotId, menuId, staffId, notes } = req.body;

      if (!timeSlotId) {
        return res.status(400).json({ error: 'timeSlotId is required' });
      }

      let slotDate: string;
      let slotStartTime: string;
      let slotEndTime: string;
      let actualTimeSlotId = timeSlotId;

      // 動的に生成されたスロットかどうかをチェック
      if (timeSlotId.startsWith('dynamic-')) {
        const parts = timeSlotId.split('-');
        slotDate = `${parts[1]}-${parts[2]}-${parts[3]}`;
        const slotIndex = parseInt(parts[4], 10);

        const dateObj = new Date(slotDate + 'T00:00:00+09:00');
        const defaultSlots = generateTimeSlots(dateObj.getDay());
        const slotInfo = defaultSlots[slotIndex];

        if (!slotInfo) {
          return res.status(400).json({ error: 'Invalid time slot' });
        }

        slotStartTime = slotInfo.startTime;
        slotEndTime = slotInfo.endTime;

        // Firestoreで既存のTimeSlotを検索
        const existingSlotSnapshot = await db.collection('timeSlots')
          .where('salonId', '==', SALON_ID)
          .where('date', '==', slotDate)
          .where('startTime', '==', slotStartTime)
          .limit(1)
          .get();

        if (!existingSlotSnapshot.empty) {
          const existingSlotDoc = existingSlotSnapshot.docs[0];
          actualTimeSlotId = existingSlotDoc.id;

          const bookingCount = await db.collection('bookings')
            .where('timeSlotId', '==', actualTimeSlotId)
            .where('status', '==', 'CONFIRMED')
            .count()
            .get();

          const maxCapacity = existingSlotDoc.data().maxCapacity || 1;
          if (bookingCount.data().count >= maxCapacity) {
            return res.status(400).json({ error: 'This time slot is fully booked' });
          }
        } else {
          const newSlotRef = await db.collection('timeSlots').add({
            salonId: SALON_ID,
            date: slotDate,
            startTime: slotStartTime,
            endTime: slotEndTime,
            maxCapacity: 1,
            isActive: true,
            createdAt: FieldValue.serverTimestamp(),
          });
          actualTimeSlotId = newSlotRef.id;
        }
      } else {
        const slotDoc = await db.collection('timeSlots').doc(timeSlotId).get();
        if (!slotDoc.exists) {
          return res.status(404).json({ error: 'Time slot not found' });
        }

        const slotData = slotDoc.data()!;
        slotDate = slotData.date;
        slotStartTime = slotData.startTime;
        slotEndTime = slotData.endTime;

        const bookingCount = await db.collection('bookings')
          .where('timeSlotId', '==', timeSlotId)
          .where('status', '==', 'CONFIRMED')
          .count()
          .get();

        if (bookingCount.data().count >= (slotData.maxCapacity || 1)) {
          return res.status(400).json({ error: 'This time slot is fully booked' });
        }
      }

      // 重複チェック
      const existingBookingSnapshot = await db.collection('bookings')
        .where('userId', '==', userId)
        .where('timeSlotId', '==', actualTimeSlotId)
        .where('status', '==', 'CONFIRMED')
        .limit(1)
        .get();

      if (!existingBookingSnapshot.empty) {
        return res.status(400).json({ error: 'You have already booked this time slot' });
      }

      // メニュー情報を取得（非正規化用）
      let menuName: string | null = null;
      let menuPrice: number | null = null;
      if (menuId) {
        const menuDoc = await db.collection('menus').doc(menuId).get();
        if (menuDoc.exists) {
          menuName = menuDoc.data()!.name;
          menuPrice = menuDoc.data()!.price;
        }
      }

      // スタッフ情報を取得（非正規化用）
      let staffName: string | null = null;
      if (staffId) {
        const staffDoc = await db.collection('staff').doc(staffId).get();
        if (staffDoc.exists) {
          staffName = staffDoc.data()!.name;
        }
      }

      // 予約を作成（非正規化データを含む）
      const now = new Date();
      const bookingRef = await db.collection('bookings').add({
        salonId: SALON_ID,
        userId,
        timeSlotId: actualTimeSlotId,
        menuId: menuId || null,
        staffId: staffId || null,
        timeSlotDate: slotDate,
        timeSlotStartTime: slotStartTime,
        timeSlotEndTime: slotEndTime,
        menuName,
        menuPrice,
        staffName,
        userDisplayName,
        status: 'CONFIRMED',
        notes: notes || null,
        calendarEventId: null,
        createdAt: now,
        updatedAt: now,
      });

      const formattedDate = formatDateStr(slotDate);
      const timeRange = `${slotStartTime}〜${slotEndTime}`;

      // Googleカレンダーに追加
      const calendarSummary = `【polaris予約】${userDisplayName}様 - ${menuName || '施術'}`;
      const calendarEventId = await addCalendarEvent(
        calendarSummary, slotDate, slotStartTime, slotEndTime
      );

      if (calendarEventId) {
        await bookingRef.update({ calendarEventId });
      }

      // LINE通知
      sendLineNotification(userDisplayName, menuName || '施術', formattedDate, timeRange, 'created');

      return res.status(201).json({
        id: bookingRef.id,
        date: slotDate,
        startTime: slotStartTime,
        endTime: slotEndTime,
        status: 'CONFIRMED',
        menuName,
        menuPrice,
        createdAt: now.toISOString(),
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
