import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from '../_lib/firebase.js';
import { verifyAdmin } from '../_lib/adminAuth.js';
import { SALON_ID } from '../_lib/salon-config.js';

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

  try {
    const db = getDb();
    const { from, to, status } = req.query;

    let query: FirebaseFirestore.Query = db.collection('bookings').where('salonId', '==', SALON_ID);

    if (from && typeof from === 'string') {
      query = query.where('timeSlotDate', '>=', from);
    }
    if (to && typeof to === 'string') {
      query = query.where('timeSlotDate', '<=', to);
    }

    const snapshot = await query.get();

    let bookings = snapshot.docs.map(doc => {
      const data = doc.data();
      const createdAt = data.createdAt?.toDate?.()
        ? data.createdAt.toDate().toISOString()
        : data.createdAt instanceof Date
          ? data.createdAt.toISOString()
          : typeof data.createdAt === 'string'
            ? data.createdAt
            : new Date().toISOString();
      return {
        id: doc.id,
        userId: data.userId,
        date: data.timeSlotDate,
        startTime: data.timeSlotStartTime,
        endTime: data.timeSlotEndTime,
        menuName: data.menuName || null,
        menuPrice: data.menuPrice || null,
        staffName: data.staffName || null,
        userDisplayName: data.userDisplayName || null,
        status: data.status,
        notes: data.notes || null,
        calendarEventId: data.calendarEventId || null,
        createdAt,
      };
    });

    // ステータスフィルタ（メモリ上で行う：Firestoreの複合インデックス不要）
    if (status && typeof status === 'string') {
      bookings = bookings.filter(b => b.status === status);
    }

    // 日付昇順 → 開始時間昇順
    bookings.sort((a, b) => {
      const dateCompare = (a.date || '').localeCompare(b.date || '');
      if (dateCompare !== 0) return dateCompare;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });

    return res.status(200).json(bookings);
  } catch (error) {
    console.error('Admin bookings API error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
