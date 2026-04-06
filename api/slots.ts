import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from './_lib/firebase.js';
import { google, Auth } from 'googleapis';
import { SALON_ID, BUSINESS_HOURS, GOOGLE_CALENDAR_ID, generateTimeSlots } from './_lib/salon-config.js';

interface CalendarEvent {
  start: string;
  end: string;
  summary?: string;
}

async function getCalendarEvents(date: string): Promise<CalendarEvent[]> {
  const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!credentials) return [];

  try {
    const jsonStr = credentials.trim().startsWith('{')
      ? credentials
      : Buffer.from(credentials, 'base64').toString('utf-8');

    const key = JSON.parse(jsonStr);
    if (!key.private_key) return [];

    const auth = new Auth.GoogleAuth({
      credentials: {
        client_email: key.client_email,
        private_key: key.private_key,
      },
      scopes: ['https://www.googleapis.com/auth/calendar.readonly'],
    });

    const authClient = await auth.getClient();
    const calendar = google.calendar({ version: 'v3', auth: authClient as Auth.OAuth2Client });

    const timeMin = new Date(`${date}T00:00:00+09:00`).toISOString();
    const timeMax = new Date(`${date}T23:59:59+09:00`).toISOString();

    const response = await calendar.events.list({
      calendarId: GOOGLE_CALENDAR_ID,
      timeMin,
      timeMax,
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events: CalendarEvent[] = [];
    if (response.data.items) {
      for (const event of response.data.items) {
        if (event.start && event.end) {
          const start = event.start.dateTime || event.start.date || '';
          const end = event.end.dateTime || event.end.date || '';
          if (start && end) {
            events.push({ start, end, summary: event.summary || '' });
          }
        }
      }
    }
    return events;
  } catch (error) {
    console.error('Failed to fetch calendar events:', error);
    return [];
  }
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function isSlotOverlapping(
  slotStart: number,
  slotEnd: number,
  events: CalendarEvent[],
): boolean {
  for (const event of events) {
    if (event.start.length === 10 || event.end.length === 10) continue;

    try {
      const eventStartDate = new Date(event.start);
      const eventEndDate = new Date(event.end);

      const eventStartHours = parseInt(eventStartDate.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', hour12: false }));
      const eventStartMinutes = parseInt(eventStartDate.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', minute: '2-digit' }));
      const eventStart = eventStartHours * 60 + eventStartMinutes;

      const eventEndHours = parseInt(eventEndDate.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', hour12: false }));
      const eventEndMinutes = parseInt(eventEndDate.toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', minute: '2-digit' }));
      const eventEnd = eventEndHours * 60 + eventEndMinutes;

      if (slotStart < eventEnd && slotEnd > eventStart) {
        return true;
      }
    } catch {
      continue;
    }
  }
  return false;
}

function getJSTDateString(date: Date): string {
  const jstDate = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const year = jstDate.getUTCFullYear();
  const month = String(jstDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(jstDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { date, duration } = req.query;

  try {
    if (date && typeof date === 'string') {
      const durationMinutes = duration ? parseInt(String(duration), 10) : undefined;

      const dateObj = new Date(date + 'T00:00:00+09:00');
      const dayOfWeek = dateObj.getDay();

      if (!BUSINESS_HOURS[dayOfWeek]) {
        return res.status(200).json([]); // 定休日
      }

      const calendarEvents = await getCalendarEvents(date);

      const db = getDb();

      // Firestoreからその日のTimeSlotを取得
      let existingSlots: Array<{
        id: string;
        date: string;
        startTime: string;
        endTime: string;
        maxCapacity: number;
        confirmedBookings: number;
      }> = [];

      try {
        const slotsSnapshot = await db.collection('timeSlots')
          .where('salonId', '==', SALON_ID)
          .where('date', '==', date)
          .where('isActive', '==', true)
          .get();

        if (!slotsSnapshot.empty) {
          slotsSnapshot.docs.sort((a, b) => (a.data().startTime || '').localeCompare(b.data().startTime || ''));
          const slotIds = slotsSnapshot.docs.map(doc => doc.id);

          const bookingCounts: Record<string, number> = {};
          for (let i = 0; i < slotIds.length; i += 30) {
            const chunk = slotIds.slice(i, i + 30);
            const bookingsSnapshot = await db.collection('bookings')
              .where('salonId', '==', SALON_ID)
              .where('timeSlotId', 'in', chunk)
              .where('status', '==', 'CONFIRMED')
              .get();

            for (const doc of bookingsSnapshot.docs) {
              const data = doc.data();
              bookingCounts[data.timeSlotId] = (bookingCounts[data.timeSlotId] || 0) + 1;
            }
          }

          existingSlots = slotsSnapshot.docs.map(doc => {
            const data = doc.data();
            return {
              id: doc.id,
              date: data.date,
              startTime: data.startTime,
              endTime: data.endTime,
              maxCapacity: data.maxCapacity || 1,
              confirmedBookings: bookingCounts[doc.id] || 0,
            };
          });
        }
      } catch (dbError) {
        console.log('Firestore query failed, using default time slots:', dbError);
        existingSlots = [];
      }

      let response;

      if (existingSlots.length > 0) {
        response = existingSlots
          .map((slot) => {
            const slotStartMinutes = timeToMinutes(slot.startTime);
            const slotEndMinutes = timeToMinutes(slot.endTime);
            if (isSlotOverlapping(slotStartMinutes, slotEndMinutes, calendarEvents)) {
              return null;
            }
            return {
              id: slot.id,
              date: slot.date,
              startTime: slot.startTime,
              endTime: slot.endTime,
              maxCapacity: slot.maxCapacity,
              currentBookings: slot.confirmedBookings,
              available: slot.confirmedBookings < slot.maxCapacity,
            };
          })
          .filter((slot) => slot !== null);
      } else {
        const defaultSlots = generateTimeSlots(dayOfWeek, durationMinutes);

        const now = new Date();
        const todayStr = getJSTDateString(now);
        const isToday = date === todayStr;

        const jstNow = new Date(now.getTime() + 9 * 60 * 60 * 1000);
        const currentHours = jstNow.getUTCHours();
        const currentMins = jstNow.getUTCMinutes();
        const currentMinutes = isToday ? currentHours * 60 + currentMins + 60 : 0;

        response = defaultSlots
          .map((slot, index) => {
            const slotStartMinutes = timeToMinutes(slot.startTime);
            const slotEndMinutes = timeToMinutes(slot.endTime);

            if (slotStartMinutes < currentMinutes) return null;
            if (isSlotOverlapping(slotStartMinutes, slotEndMinutes, calendarEvents)) return null;

            return {
              id: `dynamic-${date}-${index}`,
              date: date,
              startTime: slot.startTime,
              endTime: slot.endTime,
              maxCapacity: 1,
              currentBookings: 0,
              available: true,
            };
          })
          .filter((slot) => slot !== null);
      }

      return res.status(200).json(response);
    }

    return res.status(200).json([]);
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
