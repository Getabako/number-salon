// サロン設定 - このファイルを編集してサロン情報をカスタマイズ
export const salonConfig = {
  // 基本情報
  name: 'N° 秋田店',
  nameShort: 'N°',
  type: 'hair',
  tagline: 'トレンド×似合わせで、あなたらしいスタイルを',

  // 連絡先
  address: '秋田県秋田市保戸野八丁5-4 OPビル1F',
  access: '秋田駅から車で約10分 / 駐車場あり（店前4台＋第2駐車場4台）',
  phone: '018-838-4747',

  // 営業時間
  businessHours: {
    weekday: { start: '09:00', end: '20:00' },
    saturday: { start: '09:00', end: '20:00' },
    sunday: { start: '09:00', end: '20:00' },
  } as Record<string, { start: string; end: string } | null>,
  closedDays: ['年中無休'],
  slotInterval: 60,

  // デザイン
  colors: {
    primary: '#3D3D3D',
    primaryDark: '#2A2A2A',
    light: '#F8F6F4',
  },

  // LINE友だち初回クーポン
  coupon: {
    enabled: false,
    name: 'LINE友だち初回限定クーポン',
    discountPercent: 10,
    description: 'LINE友だち登録で全メニュー10%OFF',
    firstTimeOnly: true,
  },

  // メニュー
  menus: [
    {
      id: 'menu-1',
      category: 'カット',
      name: 'カット+シャンプー',
      price: 4000,
      duration: 60,
      description: 'お客様の骨格・髪質に合わせた似合わせカット',
      isPopular: true,
      sortOrder: 1,
    },
    {
      id: 'menu-2',
      category: 'カット',
      name: 'メンズカット+眉カット',
      price: 5000,
      duration: 60,
      description: 'カットに加え眉カットで清潔感のあるスタイルに',
      isPopular: true,
      sortOrder: 2,
    },
    {
      id: 'menu-3',
      category: 'カラー',
      name: 'イルミナカラー',
      price: 7500,
      duration: 90,
      description: 'ツヤと透明感を引き出すイルミナカラー',
      isPopular: true,
      sortOrder: 3,
    },
    {
      id: 'menu-4',
      category: 'カラー',
      name: 'カット+イルミナカラー',
      price: 9000,
      duration: 120,
      description: 'カットとイルミナカラーのお得なセットメニュー',
      isPopular: true,
      sortOrder: 4,
    },
    {
      id: 'menu-5',
      category: 'トリートメント',
      name: 'TOKIOトリートメント',
      price: 6000,
      duration: 60,
      description: '特許技術インカラミで髪の内部から補修するTOKIOトリートメント',
      isPopular: false,
      sortOrder: 5,
    },
    {
      id: 'menu-6',
      category: 'トリートメント',
      name: 'カット+TOKIOトリートメント',
      price: 9400,
      duration: 90,
      description: 'カットとTOKIOトリートメントのセットで美髪に',
      isPopular: true,
      sortOrder: 6,
    },
    {
      id: 'menu-7',
      category: 'パーマ',
      name: 'カット+コスメパーマ',
      price: 11000,
      duration: 150,
      description: 'ダメージを抑えたコスメパーマで柔らかなウェーブ',
      isPopular: false,
      sortOrder: 7,
    },
    {
      id: 'menu-8',
      category: 'パーマ',
      name: 'カット+TOKIO縮毛矯正',
      price: 14000,
      duration: 180,
      description: 'TOKIOトリートメント配合の縮毛矯正でダメージレスなストレートヘア',
      isPopular: false,
      sortOrder: 8,
    },
    {
      id: 'menu-9',
      category: 'ブリーチ',
      name: 'ケアブリーチ+カット+カラー',
      price: 17500,
      duration: 180,
      description: 'ダメージを最小限に抑えたケアブリーチとカット・カラーのセット',
      isPopular: false,
      sortOrder: 9,
    },
    {
      id: 'menu-10',
      category: 'セットメニュー',
      name: 'カット+カラー+TOKIOトリートメント',
      price: 11500,
      duration: 150,
      description: 'カット・カラー・トリートメントの人気セットメニュー',
      isPopular: true,
      sortOrder: 10,
    },
  ],

  // スタッフ
  staff: [
    {
      id: 'staff-1',
      name: 'ai',
      role: '副店長',
      bio: '',
    },
    {
      id: 'staff-2',
      name: 'Tomoe',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-3',
      name: 'KOUKO',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-4',
      name: 'momoco',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-5',
      name: 'chihiro',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-6',
      name: 'Kazuki',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-7',
      name: 'HARU',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-8',
      name: 'sato arisa',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-9',
      name: 'sora',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-10',
      name: 'goto',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-11',
      name: 'MAYUKI',
      role: 'スタイリスト',
      bio: '',
    },
    {
      id: 'staff-12',
      name: 'number',
      role: 'スタイリスト',
      bio: '',
    },
  ],
  allowStaffSelection: true,

  // カレンダーイベント
  calendarEventTitle: '【N°秋田店予約】{userName}様 - {menuName}',

  // LINE通知テンプレート
  notification: {
    created: 'N° 秋田店\n🆕 新規予約\n\n👤 {userName}\n📋 {menuName}\n📅 {date}\n🕐 {time}',
    cancelled: 'N° 秋田店\n❌ キャンセル\n\n👤 {userName}\n📋 {menuName}\n📅 {date}\n🕐 {time}',
  },
} as const;
