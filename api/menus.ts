import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from './_lib/firebase.js';
import { SALON_ID } from './_lib/salon-config.js';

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

  try {
    const db = getDb();
    const snapshot = await db.collection('menus')
      .where('salonId', '==', SALON_ID)
      .where('isActive', '==', true)
      .get();

    const menus = snapshot.docs.map(doc => ({
      id: doc.id,
      category: doc.data().category,
      name: doc.data().name,
      price: doc.data().price,
      duration: doc.data().duration,
      description: doc.data().description || null,
      imageUrl: doc.data().imageUrl || null,
      isPopular: doc.data().isPopular || false,
      sortOrder: doc.data().sortOrder || 0,
    }));

    menus.sort((a, b) => a.sortOrder - b.sortOrder);

    return res.status(200).json(menus);
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
