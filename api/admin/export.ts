import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from '../_lib/firebase.js';
import { verifyAdmin } from '../_lib/adminAuth.js';
import { SALON_ID } from '../_lib/salon-config.js';

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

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
            : '';
      return {
        date: data.timeSlotDate || '',
        startTime: data.timeSlotStartTime || '',
        endTime: data.timeSlotEndTime || '',
        menuName: data.menuName || '',
        menuPrice: data.menuPrice || 0,
        userDisplayName: data.userDisplayName || '',
        status: data.status || '',
        createdAt,
        notes: data.notes || '',
      };
    });

    if (status && typeof status === 'string') {
      bookings = bookings.filter(b => b.status === status);
    }

    bookings.sort((a, b) => {
      const dateCompare = a.date.localeCompare(b.date);
      if (dateCompare !== 0) return dateCompare;
      return a.startTime.localeCompare(b.startTime);
    });

    const statusLabels: Record<string, string> = {
      CONFIRMED: '確定',
      CANCELLED: 'キャンセル',
      COMPLETED: '完了',
      NO_SHOW: '無断キャンセル',
    };

    const header = '予約日,開始時間,終了時間,メニュー名,金額(税込),お客様名,ステータス,予約登録日時,備考';
    const rows = bookings.map(b =>
      [
        escapeCSV(b.date),
        escapeCSV(b.startTime),
        escapeCSV(b.endTime),
        escapeCSV(b.menuName),
        String(b.menuPrice),
        escapeCSV(b.userDisplayName),
        escapeCSV(statusLabels[b.status] || b.status),
        escapeCSV(b.createdAt),
        escapeCSV(b.notes),
      ].join(',')
    );

    // UTF-8 BOM + CSV
    const bom = '\uFEFF';
    const csv = bom + header + '\n' + rows.join('\n');

    const fromStr = from || 'all';
    const toStr = to || 'all';
    const filename = `bookings_${fromStr}_${toStr}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (error) {
    console.error('Admin export API error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
