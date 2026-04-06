import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { HiArrowLeft, HiArrowDownTray, HiCalendarDays, HiCheckCircle, HiXCircle } from 'react-icons/hi2';
import { adminApi, type AdminBooking, type CalendarStatus } from '../../lib/api';
import { getAccessToken } from '../../lib/liff';

function getToday(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMonthRange(): { from: string; to: string } {
  const today = new Date();
  const from = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const to = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${lastDay}`;
  return { from, to };
}

const statusLabels: Record<string, string> = {
  CONFIRMED: '確定',
  CANCELLED: 'キャンセル',
  COMPLETED: '完了',
  NO_SHOW: '無断キャンセル',
};

const statusColors: Record<string, string> = {
  CONFIRMED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-gray-100 text-gray-500',
  COMPLETED: 'bg-blue-100 text-blue-800',
  NO_SHOW: 'bg-red-100 text-red-800',
};

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const [authenticated, setAuthenticated] = useState(false);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  const { from: defaultFrom, to: defaultTo } = getMonthRange();
  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);
  const [statusFilter, setStatusFilter] = useState('');

  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [loading, setLoading] = useState(false);

  const [calendarStatus, setCalendarStatus] = useState<CalendarStatus | null>(null);
  const [calendarLoading, setCalendarLoading] = useState(false);

  const getAuthHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {};
    const token = getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    headers['x-admin-pin'] = pin;
    return headers;
  }, [pin]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    try {
      // PINで認証テスト
      await adminApi.getBookings({ from: getToday(), to: getToday() }, { 'x-admin-pin': pin });
      setAuthenticated(true);
      // 認証成功後に今月のデータを読み込み
      loadBookings(pin);
      loadCalendarStatus(pin);
    } catch {
      setPinError('PINが正しくありません');
    }
  };

  const loadBookings = async (currentPin?: string) => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      const token = getAccessToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
      headers['x-admin-pin'] = currentPin || pin;

      const data = await adminApi.getBookings(
        { from: dateFrom, to: dateTo, status: statusFilter || undefined },
        headers,
      );
      setBookings(data);
    } catch (error) {
      console.error('Failed to load bookings:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadCalendarStatus = async (currentPin?: string) => {
    setCalendarLoading(true);
    try {
      const headers: Record<string, string> = {};
      const token = getAccessToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
      headers['x-admin-pin'] = currentPin || pin;

      const data = await adminApi.getCalendarStatus(headers);
      setCalendarStatus(data);
    } catch (error) {
      console.error('Failed to load calendar status:', error);
    } finally {
      setCalendarLoading(false);
    }
  };

  const handleExportCSV = () => {
    const params = new URLSearchParams();
    if (dateFrom) params.set('from', dateFrom);
    if (dateTo) params.set('to', dateTo);
    if (statusFilter) params.set('status', statusFilter);

    const baseUrl = import.meta.env.VITE_API_URL || '/api';
    const url = `${baseUrl}/admin/export?${params}`;

    // fetchでPINヘッダー付きリクエスト
    const headers = getAuthHeaders();
    fetch(url, { headers })
      .then(res => {
        if (!res.ok) throw new Error('Export failed');
        return res.blob();
      })
      .then(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `bookings_${dateFrom}_${dateTo}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
      })
      .catch(err => console.error('CSV export failed:', err));
  };

  // PIN認証画面
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-salon-light flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-sm p-6 w-full max-w-sm">
          <h1 className="text-xl font-bold text-center mb-6">管理画面</h1>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">管理者PIN</label>
              <input
                type="password"
                value={pin}
                onChange={e => setPin(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-salon-primary"
                placeholder="PINを入力"
                autoFocus
              />
            </div>
            {pinError && <p className="text-red-500 text-sm">{pinError}</p>}
            <button type="submit" className="btn-primary w-full">ログイン</button>
          </form>
          <button
            onClick={() => navigate('/')}
            className="mt-4 text-sm text-gray-500 w-full text-center"
          >
            トップに戻る
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-salon-light">
      {/* ヘッダー */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-3 px-4 py-3">
          <button onClick={() => navigate('/')} className="text-gray-600">
            <HiArrowLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold">管理画面</h1>
        </div>
      </header>

      <main className="p-4 space-y-4 pb-8">
        {/* Google Calendar ステータス */}
        <div className="bg-white rounded-xl shadow-sm p-4">
          <div className="flex items-center gap-2 mb-2">
            <HiCalendarDays className="w-5 h-5 text-salon-primary" />
            <h2 className="font-semibold">Google Calendar 連携</h2>
          </div>
          {calendarLoading ? (
            <p className="text-sm text-gray-500">確認中...</p>
          ) : calendarStatus ? (
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2">
                {calendarStatus.connected ? (
                  <HiCheckCircle className="w-4 h-4 text-green-500" />
                ) : (
                  <HiXCircle className="w-4 h-4 text-red-500" />
                )}
                <span>
                  {calendarStatus.connected
                    ? `接続済み: ${calendarStatus.calendarName || 'カレンダー'}`
                    : '未接続'}
                </span>
              </div>
              {!calendarStatus.calendarId && (
                <p className="text-gray-500 ml-6">GOOGLE_CALENDAR_ID が未設定です</p>
              )}
              {!calendarStatus.serviceAccount && (
                <p className="text-gray-500 ml-6">GOOGLE_SERVICE_ACCOUNT_KEY が未設定です</p>
              )}
              {calendarStatus.error && (
                <p className="text-red-500 ml-6 text-xs">{calendarStatus.error}</p>
              )}
              {!calendarStatus.connected && (
                <details className="ml-6 mt-2">
                  <summary className="text-salon-primary cursor-pointer text-xs">設定手順</summary>
                  <ol className="list-decimal ml-4 mt-1 text-xs text-gray-600 space-y-1">
                    <li>Google Cloud Console でサービスアカウント作成</li>
                    <li>Google Calendar API を有効化</li>
                    <li>カレンダーでサービスアカウントに編集権限を付与</li>
                    <li>Vercel 環境変数に GOOGLE_CALENDAR_ID と GOOGLE_SERVICE_ACCOUNT_KEY を設定</li>
                    <li>再デプロイ</li>
                  </ol>
                </details>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-400">データなし</p>
          )}
        </div>

        {/* フィルタ */}
        <div className="bg-white rounded-xl shadow-sm p-4 space-y-3">
          <h2 className="font-semibold">予約検索</h2>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-gray-500">開始日</label>
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500">終了日</label>
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500">ステータス</label>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm"
            >
              <option value="">すべて</option>
              <option value="CONFIRMED">確定</option>
              <option value="CANCELLED">キャンセル</option>
              <option value="COMPLETED">完了</option>
              <option value="NO_SHOW">無断キャンセル</option>
            </select>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => loadBookings()}
              className="btn-primary flex-1 text-sm py-2"
            >
              検索
            </button>
            <button
              onClick={handleExportCSV}
              className="flex items-center justify-center gap-1 flex-1 border border-salon-primary text-salon-primary rounded-lg text-sm py-2"
            >
              <HiArrowDownTray className="w-4 h-4" />
              CSV
            </button>
          </div>
        </div>

        {/* 予約一覧 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-semibold">予約一覧</h2>
            <span className="text-sm text-gray-500">{bookings.length}件</span>
          </div>

          {loading ? (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center text-gray-500">
              読み込み中...
            </div>
          ) : bookings.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center text-gray-400">
              予約がありません
            </div>
          ) : (
            bookings.map(booking => (
              <div key={booking.id} className="bg-white rounded-xl shadow-sm p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-medium">{booking.userDisplayName || '不明'}</p>
                    <p className="text-sm text-gray-500">
                      {booking.date} {booking.startTime}〜{booking.endTime}
                    </p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[booking.status] || 'bg-gray-100'}`}>
                    {statusLabels[booking.status] || booking.status}
                  </span>
                </div>
                {booking.menuName && (
                  <p className="text-sm text-gray-600">
                    {booking.menuName}
                    {booking.menuPrice ? ` / ¥${booking.menuPrice.toLocaleString()}` : ''}
                  </p>
                )}
                {booking.notes && (
                  <p className="text-xs text-gray-400 mt-1">{booking.notes}</p>
                )}
                {booking.calendarEventId && (
                  <p className="text-xs text-green-500 mt-1">Google Calendar 登録済み</p>
                )}
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
};
