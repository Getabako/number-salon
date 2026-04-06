import type { VercelRequest } from '@vercel/node';
import axios from 'axios';

/**
 * 管理者認証
 * 方式1: LINEアクセストークン → User IDが LINE_ADMIN_USER_ID と一致
 * 方式2: x-admin-pin ヘッダーが ADMIN_PIN 環境変数と一致
 */
export async function verifyAdmin(req: VercelRequest): Promise<boolean> {
  // 方式2: PIN認証
  const pin = req.headers['x-admin-pin'] as string | undefined;
  const adminPin = process.env.ADMIN_PIN;
  if (adminPin && pin && pin === adminPin) {
    return true;
  }

  // 方式1: LINEアクセストークンからUser ID判定
  const authHeader = req.headers.authorization;
  const adminUserId = process.env.LINE_ADMIN_USER_ID;
  if (!authHeader || !authHeader.startsWith('Bearer ') || !adminUserId) {
    return false;
  }

  const accessToken = authHeader.substring(7);

  try {
    const response = await axios.get<{ userId: string }>('https://api.line.me/v2/profile', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return response.data.userId === adminUserId;
  } catch {
    return false;
  }
}
