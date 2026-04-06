import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from '../_lib/firebase.js';
import { FieldValue } from 'firebase-admin/firestore';
import { SALON_ID } from '../_lib/salon-config.js';

// salon.config.ts と同期したメニュー・スタッフデータ
const MENUS = [
  {
    category: 'カット',
    name: 'カット+シャンプー',
    price: 4000,
    duration: 60,
    description: 'お客様の骨格・髪質に合わせた似合わせカット',
    isPopular: true,
    sortOrder: 1,
  },
  {
    category: 'カット',
    name: 'メンズカット+眉カット',
    price: 5000,
    duration: 60,
    description: 'カットに加え眉カットで清潔感のあるスタイルに',
    isPopular: true,
    sortOrder: 2,
  },
  {
    category: 'カラー',
    name: 'イルミナカラー',
    price: 7500,
    duration: 90,
    description: 'ツヤと透明感を引き出すイルミナカラー',
    isPopular: true,
    sortOrder: 3,
  },
  {
    category: 'カラー',
    name: 'カット+イルミナカラー',
    price: 9000,
    duration: 120,
    description: 'カットとイルミナカラーのお得なセットメニュー',
    isPopular: true,
    sortOrder: 4,
  },
  {
    category: 'トリートメント',
    name: 'TOKIOトリートメント',
    price: 6000,
    duration: 60,
    description: '特許技術インカラミで髪の内部から補修するTOKIOトリートメント',
    isPopular: false,
    sortOrder: 5,
  },
  {
    category: 'トリートメント',
    name: 'カット+TOKIOトリートメント',
    price: 9400,
    duration: 90,
    description: 'カットとTOKIOトリートメントのセットで美髪に',
    isPopular: true,
    sortOrder: 6,
  },
  {
    category: 'パーマ',
    name: 'カット+コスメパーマ',
    price: 11000,
    duration: 150,
    description: 'ダメージを抑えたコスメパーマで柔らかなウェーブ',
    isPopular: false,
    sortOrder: 7,
  },
  {
    category: 'パーマ',
    name: 'カット+TOKIO縮毛矯正',
    price: 14000,
    duration: 180,
    description: 'TOKIOトリートメント配合の縮毛矯正でダメージレスなストレートヘア',
    isPopular: false,
    sortOrder: 8,
  },
  {
    category: 'ブリーチ',
    name: 'ケアブリーチ+カット+カラー',
    price: 17500,
    duration: 180,
    description: 'ダメージを最小限に抑えたケアブリーチとカット・カラーのセット',
    isPopular: false,
    sortOrder: 9,
  },
  {
    category: 'セットメニュー',
    name: 'カット+カラー+TOKIOトリートメント',
    price: 11500,
    duration: 150,
    description: 'カット・カラー・トリートメントの人気セットメニュー',
    isPopular: true,
    sortOrder: 10,
  },
];

const STAFF = [
  { name: 'ai', role: '副店長', bio: '', sortOrder: 1 },
  { name: 'Tomoe', role: 'スタイリスト', bio: '', sortOrder: 2 },
  { name: 'KOUKO', role: 'スタイリスト', bio: '', sortOrder: 3 },
  { name: 'momoco', role: 'スタイリスト', bio: '', sortOrder: 4 },
  { name: 'chihiro', role: 'スタイリスト', bio: '', sortOrder: 5 },
  { name: 'Kazuki', role: 'スタイリスト', bio: '', sortOrder: 6 },
  { name: 'HARU', role: 'スタイリスト', bio: '', sortOrder: 7 },
  { name: 'sato arisa', role: 'スタイリスト', bio: '', sortOrder: 8 },
  { name: 'sora', role: 'スタイリスト', bio: '', sortOrder: 9 },
  { name: 'goto', role: 'スタイリスト', bio: '', sortOrder: 10 },
  { name: 'MAYUKI', role: 'スタイリスト', bio: '', sortOrder: 11 },
  { name: 'number', role: 'スタイリスト', bio: '', sortOrder: 12 },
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
