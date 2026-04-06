import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from '../_lib/firebase.js';
import axios from 'axios';
import { FieldValue } from 'firebase-admin/firestore';

interface LiffProfile {
  userId: string;
  displayName: string;
  pictureUrl?: string;
}

async function verifyLiffToken(req: VercelRequest): Promise<LiffProfile | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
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

    if (req.method === 'GET') {
      const snapshot = await usersRef.where('lineUserId', '==', profile.userId).limit(1).get();

      let userData;
      let userId: string;

      if (snapshot.empty) {
        const now = FieldValue.serverTimestamp();
        const newUserRef = await usersRef.add({
          lineUserId: profile.userId,
          displayName: profile.displayName,
          pictureUrl: profile.pictureUrl || null,
          createdAt: now,
          updatedAt: now,
        });
        const newDoc = await newUserRef.get();
        userId = newUserRef.id;
        userData = newDoc.data();
      } else {
        const doc = snapshot.docs[0];
        userId = doc.id;
        userData = doc.data();
      }

      return res.status(200).json({
        id: userId,
        lineUserId: userData!.lineUserId,
        displayName: userData!.displayName,
        pictureUrl: userData!.pictureUrl,
        createdAt: userData!.createdAt?.toDate?.() ? userData!.createdAt.toDate().toISOString() : new Date().toISOString(),
        updatedAt: userData!.updatedAt?.toDate?.() ? userData!.updatedAt.toDate().toISOString() : new Date().toISOString(),
      });
    }

    if (req.method === 'PUT') {
      const { displayName } = req.body;

      const snapshot = await usersRef.where('lineUserId', '==', profile.userId).limit(1).get();
      if (snapshot.empty) {
        return res.status(404).json({ error: 'User not found' });
      }

      const doc = snapshot.docs[0];
      const updateData: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
      if (displayName) updateData.displayName = displayName;

      await doc.ref.update(updateData);

      const updatedDoc = await doc.ref.get();
      const userData = updatedDoc.data()!;

      return res.status(200).json({
        id: doc.id,
        lineUserId: userData.lineUserId,
        displayName: userData.displayName,
        pictureUrl: userData.pictureUrl,
        createdAt: userData.createdAt?.toDate?.() ? userData.createdAt.toDate().toISOString() : new Date().toISOString(),
        updatedAt: userData.updatedAt?.toDate?.() ? userData.updatedAt.toDate().toISOString() : new Date().toISOString(),
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
