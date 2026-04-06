import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from '../_lib/firebase.js';
import { FieldValue } from 'firebase-admin/firestore';
import { SALON_ID } from '../_lib/salon-config.js';

// salon.config.ts と同期したメニュー・スタッフデータ
const MENUS = [
  {
    category: 'リンパマッサージ',
    name: 'リンパマッサージ 60分',
    price: 6000,
    duration: 60,
    description: '全身のリンパの流れを整え、むくみや疲れをスッキリ解消',
    isPopular: true,
    sortOrder: 1,
  },
  {
    category: 'リンパマッサージ',
    name: 'リンパマッサージ 90分',
    price: 8800,
    duration: 90,
    description: 'じっくり全身をほぐし、深いリラクゼーションを体感',
    isPopular: true,
    sortOrder: 2,
  },
  {
    category: 'リンパマッサージ',
    name: 'アロマリンパマッサージ 120分',
    price: 11000,
    duration: 120,
    description: '上半身中心にアロマオイルでじっくりケア',
    isPopular: false,
    sortOrder: 3,
  },
  {
    category: 'よもぎ蒸し+マッサージ',
    name: 'よもぎ蒸し30分+リンパマッサージ60分',
    price: 8800,
    duration: 90,
    description: 'よもぎ蒸しで温めてからリンパを流す人気のセットコース',
    isPopular: true,
    sortOrder: 4,
  },
  {
    category: 'よもぎ蒸し+マッサージ',
    name: 'よもぎ蒸し30分+リンパマッサージ90分',
    price: 11200,
    duration: 120,
    description: '体調改善・腰痛ケアにおすすめのじっくりコース',
    isPopular: false,
    sortOrder: 5,
  },
  {
    category: 'よもぎ蒸し+マッサージ',
    name: 'よもぎ蒸し30分+リンパマッサージ120分',
    price: 14000,
    duration: 150,
    description: '全身を徹底的にケアする贅沢コース',
    isPopular: false,
    sortOrder: 6,
  },
  {
    category: 'ヘッドマッサージ',
    name: 'ヘッドマッサージ+リンパマッサージ 120分',
    price: 11000,
    duration: 120,
    description: '頭蓋骨調整を含むヘッドマッサージとリンパケアのセット',
    isPopular: false,
    sortOrder: 7,
  },
  {
    category: 'ボディケア',
    name: '全身整体 60分',
    price: 3500,
    duration: 60,
    description: '脚の疲れに特化したボディケアアプローチ',
    isPopular: false,
    sortOrder: 8,
  },
  {
    category: 'フラワーエッセンス',
    name: 'フラワーエッセンス ボディヒーリング',
    price: 11000,
    duration: 90,
    description: 'フラワーエッセンスを使った心と体のヒーリング',
    isPopular: false,
    sortOrder: 9,
  },
  {
    category: 'スペシャルコース',
    name: 'スペシャルコース 150分',
    price: 15500,
    duration: 150,
    description: 'よもぎ蒸し+ヘッドマッサージ+リンパマッサージの贅沢フルコース',
    isPopular: false,
    sortOrder: 10,
  },
];

const STAFF = [
  {
    name: 'オーナーセラピスト',
    role: 'セラピスト',
    bio: 'お悩みに合わせたオーダーメイドの施術で、心と体の両面から癒しをご提供します。カウンセリングを大切にし、お客様に最適なメニューをご提案いたします。',
    sortOrder: 1,
  },
];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const db = getDb();

    // メニューをupsert（salonIdプレフィックス付きでサロン間衝突防止）
    let menuCount = 0;
    for (const menu of MENUS) {
      const docId = `${SALON_ID}-menu-${menu.sortOrder}`;
      await db.collection('menus').doc(docId).set({
        ...menu,
        salonId: SALON_ID,
        isActive: true,
        createdAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      menuCount++;
    }

    // スタッフをupsert
    let staffCount = 0;
    for (const staff of STAFF) {
      const docId = `${SALON_ID}-staff-${staff.sortOrder}`;
      await db.collection('staff').doc(docId).set({
        ...staff,
        salonId: SALON_ID,
        isActive: true,
        createdAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      staffCount++;
    }

    return res.status(200).json({
      message: 'Seed completed',
      menus: menuCount,
      staff: staffCount,
    });
  } catch (error) {
    console.error('Seed Error:', error);
    return res.status(500).json({ error: 'Seed failed' });
  }
}
