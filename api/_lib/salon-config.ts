// サーバー側サロン共通設定（salon.config.tsと同期）

export const SALON_ID = process.env.SALON_ID || 'number-salon';
export const SALON_NAME = 'N° 秋田店';

export const BUSINESS_HOURS: Record<number, { start: string; end: string } | null> = {
  0: { start: '09:00', end: '20:00' },  // 日曜
  1: { start: '09:00', end: '20:00' },  // 月曜
  2: { start: '09:00', end: '20:00' },  // 火曜
  3: { start: '09:00', end: '20:00' },  // 水曜
  4: { start: '09:00', end: '20:00' },  // 木曜
  5: { start: '09:00', end: '20:00' },  // 金曜
  6: { start: '09:00', end: '20:00' },  // 土曜
};

export const SLOT_INTERVAL = 60; // 分

export const GOOGLE_CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || '';

export function generateTimeSlots(
  dayOfWeek: number,
  durationMinutes?: number,
): Array<{ startTime: string; endTime: string }> {
  const hours = BUSINESS_HOURS[dayOfWeek];
  if (!hours) return [];

  const interval = durationMinutes || SLOT_INTERVAL;
  const slots: Array<{ startTime: string; endTime: string }> = [];

  const [startH, startM] = hours.start.split(':').map(Number);
  const [endH, endM] = hours.end.split(':').map(Number);
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  for (let t = startMinutes; t + interval <= endMinutes; t += interval) {
    const sh = Math.floor(t / 60);
    const sm = t % 60;
    const eh = Math.floor((t + interval) / 60);
    const em = (t + interval) % 60;
    slots.push({
      startTime: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
      endTime: `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`,
    });
  }

  return slots;
}
