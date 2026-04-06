import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, parseISO, addDays, startOfDay } from 'date-fns';
import { ja } from 'date-fns/locale';
import { Header } from '../../components/common/Header';
import { Loading } from '../../components/common/Loading';
import { useBookingStore } from '../../stores/bookingStore';
import { slotApi, bookingApi, type TimeSlot } from '../../lib/api';
import { salonConfig } from '../../../salon.config';

export const BookingPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    menus,
    selectedMenuId,
    selectedDate,
    selectedSlotId,
    setSelectedMenu,
    setSelectedDate,
    setSelectedSlot,
    fetchMenus,
  } = useBookingStore();

  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState(1); // 1: メニュー, 2: 日時, 3: 確認
  const [activeCategory, setActiveCategory] = useState<string>('すべて');

  const selectedMenu = menus.find((m) => m.id === selectedMenuId);

  // メニュー取得
  useEffect(() => {
    fetchMenus();
  }, [fetchMenus]);

  // カテゴリ一覧
  const categories = ['すべて', ...Array.from(new Set(menus.map((m) => m.category)))];
  const filteredMenus = activeCategory === 'すべて'
    ? menus
    : menus.filter((m) => m.category === activeCategory);

  // 2週間分の日付
  const dates = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(startOfDay(new Date()), i);
    return format(date, 'yyyy-MM-dd');
  });

  // 定休日チェック（日曜=0）
  const isClosedDay = (dateStr: string) => {
    const d = parseISO(dateStr);
    return d.getDay() === 0; // 日曜定休
  };

  // スロット取得
  useEffect(() => {
    if (selectedDate && selectedMenu) {
      const fetchSlots = async () => {
        setIsLoading(true);
        try {
          const slotsData = await slotApi.getByDate(selectedDate, selectedMenu.duration);
          setSlots(slotsData);
        } catch (error) {
          console.error('Failed to fetch slots:', error);
          setSlots([]);
        } finally {
          setIsLoading(false);
        }
      };
      fetchSlots();
    }
  }, [selectedDate, selectedMenu]);

  const handleSubmit = async () => {
    if (!selectedSlotId || !selectedDate) return;

    setIsSubmitting(true);
    try {
      await bookingApi.create({
        timeSlotId: selectedSlotId,
        date: selectedDate,
        menuId: selectedMenuId || undefined,
      });
      navigate('/booking/complete');
    } catch (error) {
      console.error('Booking failed:', error);
      alert('予約に失敗しました。もう一度お試しください。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedSlot = slots.find((s) => s.id === selectedSlotId);

  const { coupon } = salonConfig;

  const formatPrice = (price: number) =>
    `¥${price.toLocaleString()}`;

  const getCouponPrice = (price: number) =>
    Math.floor(price * (1 - coupon.discountPercent / 100));

  return (
    <div className="min-h-screen bg-salon-light">
      <Header title="予約" showBack />

      <main className="p-4 pb-24">
        {/* ステップ表示 */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {[1, 2, 3].map((s) => (
            <React.Fragment key={s}>
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  s <= step ? 'bg-salon-primary text-white' : 'bg-gray-200 text-gray-500'
                }`}
              >
                {s}
              </div>
              {s < 3 && <div className={`w-8 h-0.5 ${s < step ? 'bg-salon-primary' : 'bg-gray-200'}`} />}
            </React.Fragment>
          ))}
        </div>

        {/* Step 1: メニュー選択 */}
        {step === 1 && (
          <div className="space-y-4">
            {/* 初回クーポンバナー */}
            {coupon.enabled && (
              <div className="bg-gradient-to-r from-salon-primary to-salon-primary-dark rounded-xl p-4 text-white">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-lg font-bold">{coupon.discountPercent}%OFF</span>
                  <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">初回限定</span>
                </div>
                <p className="text-sm opacity-90">{coupon.name}</p>
                <p className="text-xs opacity-75 mt-1">LINE友だち登録済みの方に初回ご予約時適用</p>
              </div>
            )}

            <div className="card">
              <h3 className="font-semibold mb-3">メニューを選択</h3>

              {/* カテゴリタブ */}
              <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition ${
                      activeCategory === cat
                        ? 'bg-salon-primary text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* メニューリスト */}
              <div className="space-y-2">
                {filteredMenus.map((menu) => (
                  <button
                    key={menu.id}
                    onClick={() => setSelectedMenu(menu.id)}
                    className={`w-full text-left p-3 rounded-lg border transition ${
                      selectedMenuId === menu.id
                        ? 'border-salon-primary bg-salon-primary/5'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {menu.isPopular && (
                            <span className="text-xs bg-salon-primary/10 text-salon-primary px-2 py-0.5 rounded-full">
                              人気
                            </span>
                          )}
                          <span className="text-xs text-gray-400">{menu.category}</span>
                        </div>
                        <p className="font-medium text-sm leading-tight">{menu.name}</p>
                        {menu.description && (
                          <p className="text-xs text-gray-500 mt-1">{menu.description}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-1">所要時間: {menu.duration}分</p>
                      </div>
                      <div className="ml-3 shrink-0 text-right">
                        {coupon.enabled && (
                          <p className="text-xs text-gray-400 line-through">
                            {formatPrice(menu.price)}
                          </p>
                        )}
                        <p className="text-salon-primary font-bold text-lg">
                          {coupon.enabled
                            ? formatPrice(getCouponPrice(menu.price))
                            : formatPrice(menu.price)}
                        </p>
                        {coupon.enabled && (
                          <p className="text-xs text-red-500 font-medium">初回{coupon.discountPercent}%OFF</p>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 2: 日時選択 */}
        {step === 2 && (
          <div className="space-y-6">
            {/* 選択中メニュー表示 */}
            {selectedMenu && (
              <div className="card bg-salon-primary/5 border border-salon-primary/20">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm font-medium">{selectedMenu.name}</p>
                    <p className="text-xs text-gray-500">{selectedMenu.duration}分</p>
                  </div>
                  <div className="text-right">
                    {coupon.enabled && (
                      <p className="text-xs text-gray-400 line-through">{formatPrice(selectedMenu.price)}</p>
                    )}
                    <p className="text-salon-primary font-bold">
                      {coupon.enabled
                        ? formatPrice(getCouponPrice(selectedMenu.price))
                        : formatPrice(selectedMenu.price)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 日付選択 */}
            <div className="card">
              <h3 className="font-semibold mb-3">日付を選択</h3>
              <div className="grid grid-cols-4 gap-2">
                {dates.map((date) => {
                  const dateObj = parseISO(date);
                  const isToday = date === format(new Date(), 'yyyy-MM-dd');
                  const closed = isClosedDay(date);
                  return (
                    <button
                      key={date}
                      onClick={() => {
                        if (!closed) {
                          setSelectedDate(date);
                          setSelectedSlot(null);
                        }
                      }}
                      disabled={closed}
                      className={`p-2 rounded-lg border text-center transition ${
                        closed
                          ? 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed'
                          : selectedDate === date
                          ? 'border-salon-primary bg-salon-primary/10 text-salon-primary'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <p className={`text-xs ${closed ? 'text-gray-300' : dateObj.getDay() === 0 ? 'text-red-400' : dateObj.getDay() === 6 ? 'text-blue-400' : 'text-gray-500'}`}>
                        {isToday ? '今日' : format(dateObj, 'E', { locale: ja })}
                      </p>
                      <p className="font-medium">{format(dateObj, 'M/d')}</p>
                      {closed && <p className="text-xs">休</p>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 時間枠選択 */}
            {selectedDate && (
              <div className="card">
                <h3 className="font-semibold mb-3">
                  {format(parseISO(selectedDate), 'M月d日(E)', { locale: ja })}の時間を選択
                </h3>
                {isLoading ? (
                  <div className="py-8">
                    <Loading text="読み込み中..." />
                  </div>
                ) : slots.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">この日は予約枠がありません</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {slots.map((slot) => (
                      <button
                        key={slot.id}
                        onClick={() => slot.available && setSelectedSlot(slot.id)}
                        disabled={!slot.available}
                        className={`p-3 rounded-lg border text-center transition ${
                          !slot.available
                            ? 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed'
                            : selectedSlotId === slot.id
                            ? 'border-salon-primary bg-salon-primary/10 text-salon-primary'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <p className="font-medium">{slot.startTime}</p>
                        {!slot.available && <p className="text-xs">満席</p>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Step 3: 確認 */}
        {step === 3 && (
          <div className="card">
            <h3 className="font-semibold mb-4">予約内容の確認</h3>
            <div className="space-y-3">
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-500">メニュー</span>
                <span className="font-medium text-right text-sm max-w-[60%]">{selectedMenu?.name}</span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-500">料金</span>
                <div className="text-right">
                  {coupon.enabled && selectedMenu && (
                    <span className="text-xs text-gray-400 line-through mr-2">
                      {formatPrice(selectedMenu.price)}
                    </span>
                  )}
                  <span className="font-medium text-salon-primary">
                    {selectedMenu && (coupon.enabled
                      ? formatPrice(getCouponPrice(selectedMenu.price))
                      : formatPrice(selectedMenu.price))}
                  </span>
                </div>
              </div>
              {coupon.enabled && (
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-500">適用クーポン</span>
                  <span className="text-sm text-red-500 font-medium">
                    {coupon.name}（{coupon.discountPercent}%OFF）
                  </span>
                </div>
              )}
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-500">日付</span>
                <span className="font-medium">
                  {selectedDate && format(parseISO(selectedDate), 'yyyy年M月d日(E)', { locale: ja })}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b">
                <span className="text-gray-500">時間</span>
                <span className="font-medium">
                  {selectedSlot?.startTime}〜{selectedSlot?.endTime}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-500">所要時間</span>
                <span className="font-medium">{selectedMenu?.duration}分</span>
              </div>
            </div>
            <p className="text-sm text-gray-500 mt-4">
              ※ キャンセルは予約一覧から行えます
            </p>
          </div>
        )}
      </main>

      {/* フッターボタン */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4">
        <div className="flex gap-3">
          {step > 1 && (
            <button
              onClick={() => setStep(step - 1)}
              className="btn-secondary flex-1"
            >
              戻る
            </button>
          )}
          {step < 3 ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={
                (step === 1 && !selectedMenuId) ||
                (step === 2 && !selectedSlotId)
              }
              className="btn-primary flex-1"
            >
              次へ
            </button>
          ) : (
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="btn-primary flex-1"
            >
              {isSubmitting ? '予約中...' : '予約を確定する'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
