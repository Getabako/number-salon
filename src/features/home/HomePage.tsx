import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HiCalendarDays, HiClipboardDocumentList, HiSparkles, HiCog6Tooth } from 'react-icons/hi2';
import { Header } from '../../components/common/Header';
import { Loading } from '../../components/common/Loading';
import { userApi, type User } from '../../lib/api';
import { salonConfig } from '../../../salon.config';
import { getLiffProfile } from '../../lib/liff';

const ADMIN_LINE_USER_ID = (import.meta.env.VITE_ADMIN_LINE_USER_ID || '').trim();

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const userData = await userApi.getMe();
        setUser(userData);
        // 管理者判定
        if (ADMIN_LINE_USER_ID) {
          const profile = await getLiffProfile();
          if (profile && profile.userId === ADMIN_LINE_USER_ID) {
            setIsAdmin(true);
          }
        }
      } catch (error) {
        console.error('Failed to fetch user:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchUser();
  }, []);

  if (isLoading) {
    return <Loading fullScreen text="読み込み中..." />;
  }

  return (
    <div className="min-h-screen bg-salon-light">
      <Header title="N° 秋田店" />

      <main className="p-4 pb-8 space-y-6">
        {/* ウェルカムカード */}
        <div className="card">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-salon-primary/10 flex items-center justify-center">
              <HiSparkles className="w-8 h-8 text-salon-primary" />
            </div>
            <div>
              <p className="text-gray-500 text-sm">ようこそ</p>
              <p className="text-lg font-semibold">{user?.displayName ?? 'ゲスト'}さん</p>
            </div>
          </div>
        </div>

        {/* 初回クーポンバナー */}
        {salonConfig.coupon.enabled && (
          <button
            onClick={() => navigate('/booking')}
            className="w-full bg-gradient-to-r from-salon-primary to-salon-primary-dark rounded-xl p-4 text-white text-left"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-2xl font-bold">{salonConfig.coupon.discountPercent}%OFF</span>
                  <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">初回限定</span>
                </div>
                <p className="text-sm opacity-90">{salonConfig.coupon.name}</p>
              </div>
              <div className="text-white/80 text-2xl">→</div>
            </div>
          </button>
        )}

        {/* メインアクション */}
        <div className="card">
          <h2 className="text-lg font-semibold mb-2">メニューを選んで予約</h2>
          <p className="text-sm text-gray-500 mb-4">
            トレンド×似合わせで、あなたらしいスタイルを
          </p>
          <button
            onClick={() => navigate('/booking')}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            <HiCalendarDays className="w-5 h-5" />
            予約へ進む
          </button>
        </div>

        {/* 予約履歴へのリンク */}
        <button
          onClick={() => navigate('/bookings')}
          className="card w-full flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
            <HiClipboardDocumentList className="w-6 h-6 text-gray-600" />
          </div>
          <div className="text-left">
            <p className="font-medium">予約履歴</p>
            <p className="text-sm text-gray-500">予約の確認・キャンセル</p>
          </div>
        </button>

        {/* 管理画面リンク（管理者のみ） */}
        {isAdmin && (
          <button
            onClick={() => navigate('/admin')}
            className="card w-full flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-full bg-salon-primary/10 flex items-center justify-center">
              <HiCog6Tooth className="w-6 h-6 text-salon-primary" />
            </div>
            <div className="text-left">
              <p className="font-medium">管理画面</p>
              <p className="text-sm text-gray-500">予約管理・CSV出力</p>
            </div>
          </button>
        )}

        {/* サロン情報 */}
        <div className="card">
          <h3 className="font-semibold mb-3">サロン情報</h3>
          <dl className="text-sm space-y-2">
            <div className="flex gap-2">
              <dt className="text-gray-500 w-16 shrink-0">営業時間</dt>
              <dd>9:00〜20:00</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-gray-500 w-16 shrink-0">定休日</dt>
              <dd>年中無休</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-gray-500 w-16 shrink-0">住所</dt>
              <dd>秋田県秋田市保戸野八丁5-4<br />OPビル1F</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-gray-500 w-16 shrink-0">電話</dt>
              <dd>018-838-4747</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-gray-500 w-16 shrink-0">駐車場</dt>
              <dd>あり（店前4台＋第2駐車場4台）</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-gray-500 w-16 shrink-0">アクセス</dt>
              <dd>秋田駅から車で約10分</dd>
            </div>
          </dl>
        </div>

        {/* スタッフ紹介 */}
        <div className="card">
          <h3 className="font-semibold mb-3">スタイリスト</h3>
          <div className="grid grid-cols-3 gap-3">
            {salonConfig.staff.map((member) => (
              <div key={member.id} className="text-center">
                <div className="w-12 h-12 mx-auto rounded-full bg-salon-primary/10 flex items-center justify-center">
                  <HiSparkles className="w-5 h-5 text-salon-primary" />
                </div>
                <p className="text-sm font-medium mt-1">{member.name}</p>
                <p className="text-xs text-salon-primary">{member.role}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};
