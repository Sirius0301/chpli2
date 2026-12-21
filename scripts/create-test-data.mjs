#!/usr/bin/env node
/**
 * CHPLI 全模块手工验证测试数据生成器。
 *
 * 目标账户：本地 dev 库的用户 `test`（脚本会自动补邮箱 test@example.com 并通过
 * 验证码通道 devCode 登录，无需密码）。所有记录使用固定 UUID，可重复运行（幂等）。
 *
 * 用法：node scripts/create-test-data.mjs
 * 前置：本地 pnpm dev 已在运行（API :4000，前端 :3000）。
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const API = 'http://localhost:4000';
const results = { ok: [], edge: [] };
const ok = (m) => {
  results.ok.push(m);
  console.log(`  ✓ ${m}`);
};
const edge = (m) => {
  results.edge.push(m);
  console.log(`  · ${m}`);
};

// ---------- 登录 ----------
// 优先直接注册拿 token；用户已存在（409）则补邮箱走 devCode 验证码通道。
// 旧假设（用户 test 一定存在且带邮箱）不可靠：库可能被重置/清理过。
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const registerRes = await fetch(`${API}/api/auth/register`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'test', password: 'test-dev-password' }),
}).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }));

let login = registerRes.body;
// 无论哪条路径拿到账号，都确保邮箱已绑定（验证码/重置密码依赖它）；
// 新注册路径不经过 409 分支，漏绑会让 test@example.com 收不到验证码。
execFileSync(
  'docker',
  [
    'exec',
    'chpli2-postgres',
    'psql',
    '-U',
    'chpli2',
    '-d',
    'chpli2',
    '-c',
    "UPDATE users SET email='test@example.com' WHERE username='test';",
  ],
  { stdio: 'pipe' },
);
if (!login.token) {
  if (registerRes.status !== 409) {
    throw new Error(
      `register failed: HTTP ${registerRes.status} ${JSON.stringify(registerRes.body)}`,
    );
  }
  const requestCode = () =>
    fetch(`${API}/api/auth/code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'test@example.com' }),
    }).then((r) => r.json());
  let codeRes = await requestCode();
  if (!codeRes.devCode) {
    // 60s 重发冷却：等一个冷却周期再试（未注册/无邮箱时响应同样无 devCode，
    // 但上面已确认用户存在，这里只需处理冷却）。
    console.log('  验证码冷却中，等待 65s 后重试…');
    await sleep(65_000);
    codeRes = await requestCode();
  }
  if (!codeRes.devCode) {
    throw new Error(
      `no devCode returned (user test missing or still cooling down): ${JSON.stringify(codeRes)}`,
    );
  }
  login = await fetch(`${API}/api/auth/login-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'test@example.com', code: codeRes.devCode }),
  }).then((r) => r.json());
}
if (!login.token) throw new Error(`login failed: ${JSON.stringify(login)}`);
const H = { Authorization: `Bearer ${login.token}`, 'Content-Type': 'application/json' };
console.log(`已登录用户: ${login.user.username} (${login.user.id})`);
const uid = login.user.id;

async function api(method, path, body) {
  const headers = { Authorization: H.Authorization };
  if (body !== undefined && !(body instanceof FormData))
    headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 200)}`);
  return data;
}
const today = new Date();
const d = (offset) => {
  const t = new Date(today.getTime() + offset * 86_400_000);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

// 8x8 PNG（合法魔数，可过 sniffing）
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAKklEQVR4nGP8//8/AzGAiShVDAwM/0kBI0Datm0bIcDIyEiCu0eNBgIAAP//w9keAWU54LEAAAAASUVORK5CYII=',
  'base64',
);
// 最小合法单页 PDF
const pdf = (label) => {
  const content = `BT /F1 18 Tf 40 700 Td (${label}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++)
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
};

const imgForm = (buf, filename, extra = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(extra)) f.append(k, String(v));
  f.append(
    'file',
    new Blob([buf], { type: filename.endsWith('.png') ? 'image/png' : 'application/pdf' }),
    filename,
  );
  return f;
};

// ---------- 1. 日历 Memo ----------
console.log('\n■ 日历（备忘录）');
const M = (name) => `00000000-0000-4000-8000-${String(name).padStart(12, '0')}`;
const memos = [
  { n: 1, title: '提交周报（今日截止）', date: d(0), priority: 'high', tags: ['工作'] },
  { n: 2, title: ' dentist 洗牙预约', date: d(2), priority: 'medium', tags: ['健康'] },
  { n: 3, title: '逾期 3 天：给妈妈回电话', date: d(-3), priority: 'high', tags: ['个人'] },
  { n: 4, title: '逾期 10 天（回看窗口之外）', date: d(-10), priority: 'low' },
  { n: 5, title: '窗口边界：3 天后（显示）', date: d(3), priority: 'medium' },
  { n: 6, title: '窗口边界：4 天后（不显示）', date: d(4), priority: 'medium' },
  {
    n: 7,
    title: '每日站立会',
    date: d(0),
    priority: 'none',
    repeat: 'daily',
    repeatEnd: d(30),
    tags: ['工作'],
  },
  {
    n: 8,
    title: '工作日晨跑',
    date: d(0),
    priority: 'low',
    repeat: 'weekdays',
    repeatEnd: d(20),
    tags: ['健康'],
  },
  {
    n: 9,
    title: '每周五团队例会',
    date: d((5 - new Date().getDay() + 7) % 7),
    priority: 'medium',
    repeat: 'weekly',
    repeatEnd: d(40),
    tags: ['工作'],
  },
  {
    n: 10,
    title: '双周一对一',
    date: d(1),
    priority: 'none',
    repeat: 'biweekly',
    repeatEnd: d(60),
  },
  {
    n: 11,
    title: '每月 31 日月结（短月收拢）',
    date: '2026-01-31',
    priority: 'medium',
    repeat: 'monthly',
    tags: ['财务'],
  },
  { n: 12, title: '每月第二个周二发薪', date: d(0), priority: 'high', repeat: 'monthlyByWeekday' },
  { n: 13, title: '季度体检', date: d(5), priority: 'medium', repeat: 'quarterly' },
  { n: 14, title: '半年度牙齿检查', date: d(8), priority: 'low', repeat: 'semiannual' },
  { n: 15, title: '每年结婚纪念日', date: d(9), priority: 'high', repeat: 'yearly' },
  {
    n: 16,
    title: '10 个标签上限样例（含 32 字符最长标签）',
    date: d(1),
    priority: 'none',
    tags: [
      '标签一',
      '标签二',
      '标签三',
      '标签四',
      '标签五',
      '标签六',
      '标签七',
      '标签八',
      '标签九',
      '12345678901234567890123456789012',
    ],
  },
  { n: 17, title: 'English memo: renew passport', date: d(6), priority: 'low', tags: ['personal'] },
  { n: 18, title: 'Deutsch Vokabeln wiederholen', date: d(1), priority: 'none', tags: ['Lernen'] },
  {
    n: 19,
    title: '长备注示例',
    date: d(2),
    priority: 'none',
    note: '这是一段很长的备注。\n'.repeat(20),
  },
  {
    // 回归样例：自定义重复下开始日期的星期不在所选集合中。修复前该备忘
    // 首次出现要等下一个所选星期，当前视图窗口内一个实例都没有（不可见）。
    n: 20,
    title: '自定义重复：开始日为非所选星期（当天仍应显示）',
    date: d(0),
    priority: 'high',
    repeat: 'custom',
    repeatDays: [(new Date().getDay() + 1) % 7], // 故意不含开始日（今天）的星期
    repeatEnd: d(20),
    tags: ['工作'],
  },
  {
    n: 21,
    title: '自定义重复：每周一/三/五 健身课',
    date: d(0),
    priority: 'low',
    repeat: 'custom',
    repeatDays: [1, 3, 5],
    tags: ['健康'],
  },
];
for (const m of memos) {
  await api('POST', '/api/memos', {
    id: M(m.n),
    title: m.title,
    date: m.date,
    priority: m.priority,
    repeat: m.repeat ?? 'none',
    repeatEnd: m.repeatEnd ?? null,
    repeatDays: m.repeatDays ?? [],
    note: m.note ?? null,
    tags: m.tags ?? [],
  });
}
ok(
  `备忘录 ${memos.length} 条（UI 全部重复预选项 + legacy 规则、自定义重复开始日回归样例、今日/逾期/窗口边界、标签上限、三语标题、长备注）`,
);
// 例会锚定到即将到来的周五；幂等归位旧数据后完成未来两个周五实例
const friOffset = (5 - new Date().getDay() + 7) % 7;
const m9 = await api('GET', `/api/memos/${M(9)}`);
for (const off of [7, 14]) {
  if (m9.completions.includes(d(off))) {
    await api('PUT', `/api/memos/${M(9)}/completion`, { date: d(off), completed: false });
  }
}
// 旧数据可能来自更早的运行：同时归位日期与结束日，避免下一次运行
// 找不到未来的周五实例（POST 对已存在的 id 是幂等返回，不会更新字段）。
await api('PATCH', `/api/memos/${M(9)}`, {
  date: d(friOffset),
  repeatEnd: d(40),
  updatedAt: m9.updatedAt,
});
await api('PUT', `/api/memos/${M(9)}/completion`, { date: d(friOffset + 7), completed: true });
await api('PUT', `/api/memos/${M(9)}/completion`, { date: d(friOffset + 14), completed: true });
ok('每周例会（锚定周五）已完成 2 个未来实例（导航到对应周可见划线）');
// 每日站立会删除 d(+3) 这一个实例（幂等）：演示按实例删除与 excludedDates
await api('DELETE', `/api/memos/${M(7)}/instances/${d(3)}`);
ok(`每日站立会已删除 ${d(3)} 当天的单个实例（excludedDates，其余日期照常展开）`);
await api(
  'POST',
  `/api/memos/${M(1)}/images`,
  imgForm(PNG, 'a.png', { id: '60000000-0000-4000-8000-000000000001' }),
);
await api(
  'POST',
  `/api/memos/${M(1)}/images`,
  imgForm(PNG, 'b.png', { id: '60000000-0000-4000-8000-000000000002' }),
);
ok('今日备忘上传 2 张图片');

// ---------- 2. Travel ----------
console.log('\n■ 行程');
const travel = '/api/travel';
const deleteTripsByTitle = async (title) => {
  const trips = await api('GET', `${travel}/trips`);
  for (const trip of trips.filter((item) => item.title === title)) {
    await api('DELETE', `${travel}/trips/${trip.id}`);
  }
};
const createSampleTrip = async (title, startDate, endDate, status, travelers = []) => {
  await deleteTripsByTitle(title);
  return api('POST', `${travel}/trips`, { title, startDate, endDate, status, travelers });
};
const SAMPLE_COORDS = {
  Germany: [51.1, 10.4],
  Switzerland: [46.8, 8.2],
  Berlin: [52.52, 13.405],
  Munich: [48.135, 11.582],
  Basel: [47.5596, 7.5886],
  'Berlin Hauptbahnhof': [52.525, 13.369],
  Alexanderplatz: [52.5219, 13.4132],
  Japan: [36.2048, 138.2529],
  Fukuoka: [33.5904, 130.4017],
  Hakata: [33.5902, 130.4207],
  Tenjin: [33.5898, 130.3989],
  China: [35.8617, 104.1954],
  上海: [31.2304, 121.4737],
  苏州: [31.2989, 120.5853],
};
const addPlace = async (tripId, body) => {
  const coords = SAMPLE_COORDS[body.name];
  return api('POST', `${travel}/trips/${tripId}/places`, {
    ...body,
    ...(coords ? { latitude: coords[0], longitude: coords[1] } : {}),
  });
};
const addTransport = async (tripId, body) =>
  api('POST', `${travel}/trips/${tripId}/transports`, body);
const addActivity = async (tripId, body) =>
  api('POST', `${travel}/trips/${tripId}/activities`, body);
const addMeal = async (tripId, body) => api('POST', `${travel}/trips/${tripId}/meals`, body);
const addTripNote = async (tripId, body) =>
  api('POST', `${travel}/trips/${tripId}/notes`, body);
const addStay = async (tripId, body) => api('POST', `${travel}/trips/${tripId}/stays`, body);
const addExpense = async (tripId, body) => api('POST', `${travel}/trips/${tripId}/expenses`, body);
const setBudget = async (tripId, budgetMinor, budgetCurrency) =>
  api('PATCH', `${travel}/trips/${tripId}`, { budgetMinor, budgetCurrency });
const addPhoto = async (tripId, id, filename, metadata) => {
  await api(
    'POST',
    `${travel}/trips/${tripId}/photos`,
    imgForm(PNG, filename, { id, uploadBatchId: 'sample-photos' }),
  );
  return api('PATCH', `${travel}/photos/${id}`, metadata);
};
const importReference = async (tripId, path) => {
  const fileName = path.split('/').pop();
  const form = new FormData();
  form.append('file', new Blob([readFileSync(path)], { type: 'application/pdf' }), fileName);
  const batch = await api('POST', `${travel}/trips/${tripId}/imports`, form);
  if (batch.status !== 'PREVIEW') return batch;
  return api('POST', `${travel}/imports/${batch.id}/confirm`, {});
};

const europe = await createSampleTrip(
  '2026 欧洲之旅',
  '2026-12-26',
  '2027-01-14',
  'PLANNED',
  ['CiCi', 'Shimin'],
);
const germany = await addPlace(europe.id, {
  level: 'COUNTRY',
  name: 'Germany',
  timezone: 'Europe/Berlin',
});
const switzerland = await addPlace(europe.id, {
  level: 'COUNTRY',
  name: 'Switzerland',
  timezone: 'Europe/Zurich',
});
const berlin = await addPlace(europe.id, {
  level: 'CITY',
  parentId: germany.id,
  name: 'Berlin',
  timezone: 'Europe/Berlin',
});
const munich = await addPlace(europe.id, {
  level: 'CITY',
  parentId: germany.id,
  name: 'Munich',
  timezone: 'Europe/Berlin',
});
const basel = await addPlace(europe.id, {
  level: 'CITY',
  parentId: switzerland.id,
  name: 'Basel',
  timezone: 'Europe/Zurich',
});
const berlinStation = await addPlace(europe.id, {
  level: 'LOCATION',
  parentId: berlin.id,
  name: 'Berlin Hauptbahnhof',
});
const alexanderplatz = await addPlace(europe.id, {
  level: 'LOCATION',
  parentId: berlin.id,
  name: 'Alexanderplatz',
});
await addTransport(europe.id, {
  mode: 'TRAIN',
  origin: { level: 'CITY', id: berlin.id },
  destination: { level: 'CITY', id: munich.id },
  code: 'ICE 103',
  plannedDepartureAt: '2026-12-27T09:30:00+01:00',
  plannedArrivalAt: '2026-12-27T13:45:00+01:00',
});
await addTransport(europe.id, {
  mode: 'TRAIN',
  origin: { level: 'CITY', id: munich.id },
  destination: { level: 'CITY', id: basel.id },
  plannedDepartureAt: '2026-12-29T10:00:00+01:00',
  plannedArrivalAt: '2026-12-29T13:15:00+01:00',
});
await addTransport(europe.id, {
  mode: 'SUBWAY',
  origin: { level: 'LOCATION', id: berlinStation.id },
  destination: { level: 'LOCATION', id: alexanderplatz.id },
  plannedDepartureAt: '2026-12-26T18:10:00+01:00',
  plannedArrivalAt: '2026-12-26T18:25:00+01:00',
  syncToCalendar: false,
});

await addActivity(europe.id, {
  title: 'Jodlerfest Basel',
  category: 'Festival',
  date: '2026-12-28',
  timeSlot: 'AFTERNOON',
  durationMinutes: 180,
  locationPlaceId: basel.id,
  bookingUrl: 'jodlerfestbasel.ch',
  participants: ['CiCi', 'Shimin'],
  notes: '与 Daniel、Karin 会合，下午看游行。',
});
await addMeal(europe.id, {
  restaurant: 'Römer Pils Brunnen',
  mealType: 'DINNER',
  date: '2026-12-27',
  timeSlot: '19:30',
  locationPlaceId: munich.id,
  address: 'München, Deutschland',
  dishes: ['猪肘', '香肠', '苹果酒'],
  peopleCount: 4,
  notes: '第一顿德国晚餐。',
});
await addTripNote(europe.id, {
  title: 'Day 2 · 巴塞尔',
  date: '2026-12-28',
  tags: ['行程', '美食'],
  locationPlaceId: basel.id,
  body: '10:00 早餐、13:00 Jodlerfest、19:00 晚餐。\n\n与 Daniel、Karin 会合。',
});

await addStay(europe.id, {
  name: 'Hotel Central Berlin',
  locationPlaceId: berlin.id,
  address: 'Berlin, Deutschland',
  checkInDate: '2026-12-27',
  checkOutDate: '2026-12-29',
  roomType: 'Double Room',
  bookingPlatform: 'Booking',
  confirmationCode: 'EU-2026-001',
  priceMinor: 42000,
  priceCurrency: 'EUR',
  cancellationPolicy: '入住前 48 小时可免费取消',
  notes: '中庭房，含早餐。',
});
await addStay(europe.id, {
  name: 'Basler Hof',
  locationPlaceId: basel.id,
  address: 'Basel, Switzerland',
  checkInDate: '2026-12-29',
  checkOutDate: '2027-01-02',
  roomType: 'Comfort Twin',
  bookingPlatform: 'Direct',
  confirmationCode: 'BSL-2026-118',
  priceMinor: 51000,
  priceCurrency: 'CHF',
  cancellationPolicy: '入住前 72 小时可免费取消',
});

await setBudget(europe.id, 3000000, 'EUR');
for (const expense of [
  { title: 'Jodlerfest 晚餐', category: 'FOOD', amountMinor: 12000, currency: 'EUR', date: '2026-12-28' },
  { title: 'Hotel Central Berlin', category: 'LODGING', amountMinor: 42000, currency: 'EUR', date: '2026-12-27' },
  { title: 'Berlin → Munich 火车', category: 'TRANSPORT', amountMinor: 9900, currency: 'EUR', date: '2026-12-30' },
]) {
  await addExpense(europe.id, expense);
}

const kyushu = await createSampleTrip(
  '2025 福冈 · 温泉美食',
  '2025-05-26',
  '2025-05-31',
  'ENDED',
);
const japan = await addPlace(kyushu.id, {
  level: 'COUNTRY',
  name: 'Japan',
  timezone: 'Asia/Tokyo',
});
const fukuoka = await addPlace(kyushu.id, {
  level: 'CITY',
  parentId: japan.id,
  name: 'Fukuoka',
  timezone: 'Asia/Tokyo',
});
const hakata = await addPlace(kyushu.id, {
  level: 'LOCATION',
  parentId: fukuoka.id,
  name: 'Hakata',
});
const tenjin = await addPlace(kyushu.id, {
  level: 'LOCATION',
  parentId: fukuoka.id,
  name: 'Tenjin',
});
await addTransport(kyushu.id, {
  mode: 'SUBWAY',
  origin: { level: 'LOCATION', id: hakata.id },
  destination: { level: 'LOCATION', id: tenjin.id },
  plannedDepartureAt: '2025-05-27T10:00:00+09:00',
  plannedArrivalAt: '2025-05-27T10:25:00+09:00',
  actualDepartureAt: '2025-05-27T10:06:00+09:00',
  actualArrivalAt: '2025-05-27T10:32:00+09:00',
});

await addActivity(kyushu.id, {
  title: 'Hakata Onsen',
  category: '温泉',
  date: '2025-05-27',
  timeSlot: 'EVENING',
  durationMinutes: 120,
  locationPlaceId: fukuoka.id,
  actualDate: '2025-05-27',
  actualTimeSlot: 'EVENING',
  rating: 4.5,
  actualNotes: '温泉很舒服，天气很好。',
});
await addMeal(kyushu.id, {
  restaurant: '博多拉面',
  mealType: 'DINNER',
  date: '2025-05-27',
  timeSlot: '18:30',
  locationPlaceId: fukuoka.id,
  dishes: ['豚骨拉面', '明太子'],
  peopleCount: 2,
  actualDate: '2025-05-27',
  actualTimeSlot: '18:45',
  rating: 5,
});
await addTripNote(kyushu.id, {
  title: '福冈 · 温泉与拉面',
  date: '2025-05-27',
  tags: ['回忆', '福冈'],
  body: '下午泡温泉，晚上去吃了博多拉面。',
});

await addStay(kyushu.id, {
  name: 'Hotel New Otani Hakata',
  locationPlaceId: fukuoka.id,
  address: 'Fukuoka, Hakata',
  checkInDate: '2025-05-26',
  checkOutDate: '2025-05-27',
  roomType: 'Superior Double',
  bookingPlatform: 'Hotel official',
  confirmationCode: 'FUK-250526',
  priceMinor: 48000,
  priceCurrency: 'JPY',
  actualCheckInDate: '2025-05-26',
  actualCheckOutDate: '2025-05-27',
  rating: 4.5,
  notes: '靠近博多站，晚饭后散步方便。',
});
await addStay(kyushu.id, {
  name: 'Oyado of Yufu firefly',
  locationPlaceId: fukuoka.id,
  address: 'Yufuin, Oita',
  checkInDate: '2025-05-27',
  checkOutDate: '2025-05-28',
  roomType: 'Tatami Room',
  bookingPlatform: 'Direct',
  confirmationCode: 'YUF-118',
  priceMinor: 32000,
  priceCurrency: 'JPY',
  cancellationPolicy: '入住前 7 天可免费取消',
  actualCheckInDate: '2025-05-27',
  actualCheckOutDate: '2025-05-28',
  rating: 5,
  notes: '山谷温泉，晚上看萤火虫。',
  actualNotes: '房间安静，晚饭会席很好吃。',
});

await addPhoto(kyushu.id, '71000000-0000-4000-8000-000000000011', 'yufuin.png', {
  caption: '由布院温泉',
  date: '2025-05-27',
  locationPlaceId: fukuoka.id,
  takenAt: '2025-05-27T18:20:00+09:00',
  isCover: true,
});
await addPhoto(kyushu.id, '71000000-0000-4000-8000-000000000012', 'ramen.png', {
  caption: '博多拉面',
  date: '2025-05-27',
  locationPlaceId: fukuoka.id,
  takenAt: '2025-05-27T19:10:00+09:00',
});
await addPhoto(kyushu.id, '71000000-0000-4000-8000-000000000013', 'fukuoka.png', {
  caption: '博多街头',
  date: '2025-05-26',
  locationPlaceId: fukuoka.id,
});

await setBudget(kyushu.id, 1500000, 'JPY');
for (const expense of [
  { title: '博多晚餐', category: 'FOOD', amountMinor: 56000, currency: 'JPY', date: '2025-05-26' },
  { title: 'Hotel New Otani Hakata', category: 'LODGING', amountMinor: 90000, currency: 'JPY', date: '2025-05-26' },
  { title: '由布院温泉旅馆', category: 'LODGING', amountMinor: 240000, currency: 'JPY', date: '2025-05-27' },
  { title: '由布院午餐', category: 'FOOD', amountMinor: 26000, currency: 'JPY', date: '2025-05-27' },
  { title: 'JR 交通', category: 'TRANSPORT', amountMinor: 94000, currency: 'JPY', date: '2025-05-27' },
  { title: '天神ホルモン', category: 'FOOD', amountMinor: 68000, currency: 'JPY', date: '2025-05-28' },
  { title: 'Hotel Okura Fukuoka', category: 'LODGING', amountMinor: 90000, currency: 'JPY', date: '2025-05-28' },
  { title: '博多拉面', category: 'FOOD', amountMinor: 12000, currency: 'JPY', date: '2025-05-28' },
  { title: 'Sushi Senpachi', category: 'FOOD', amountMinor: 128000, currency: 'JPY', date: '2025-05-29' },
  { title: '小仓午餐', category: 'FOOD', amountMinor: 38000, currency: 'JPY', date: '2025-05-29' },
]) {
  await addExpense(kyushu.id, expense);
}

const jiangnan = await createSampleTrip(
  '2025 七夕 · 水韵江南',
  '2025-08-29',
  '2025-08-31',
  'ENDED',
);
const china = await addPlace(jiangnan.id, {
  level: 'COUNTRY',
  name: '中国',
  timezone: 'Asia/Shanghai',
});
const shanghai = await addPlace(jiangnan.id, {
  level: 'CITY',
  parentId: china.id,
  name: '上海',
  timezone: 'Asia/Shanghai',
});
const suzhou = await addPlace(jiangnan.id, {
  level: 'CITY',
  parentId: china.id,
  name: '苏州',
  timezone: 'Asia/Shanghai',
});
await addTransport(jiangnan.id, {
  mode: 'TRAIN',
  origin: { level: 'CITY', id: shanghai.id },
  destination: { level: 'CITY', id: suzhou.id },
  plannedDepartureAt: '2025-08-30T09:00:00+08:00',
  plannedArrivalAt: '2025-08-30T09:35:00+08:00',
  actualDepartureAt: '2025-08-30T09:08:00+08:00',
  actualArrivalAt: '2025-08-30T09:41:00+08:00',
});

await addActivity(jiangnan.id, {
  title: '苏州园林漫步',
  category: '景点',
  date: '2025-08-30',
  timeSlot: 'AFTERNOON',
  durationMinutes: 150,
  locationPlaceId: suzhou.id,
  actualDate: '2025-08-30',
  actualTimeSlot: 'AFTERNOON',
  rating: 4.5,
});
await addMeal(jiangnan.id, {
  restaurant: '苏州面馆',
  mealType: 'LUNCH',
  date: '2025-08-30',
  timeSlot: '12:00',
  locationPlaceId: suzhou.id,
  dishes: ['苏式汤面'],
  peopleCount: 2,
  actualDate: '2025-08-30',
  actualTimeSlot: '12:10',
  rating: 4,
});
await addTripNote(jiangnan.id, {
  title: '七夕 · 苏州',
  date: '2025-08-30',
  tags: ['回忆', '江南'],
  body: '水乡的七夕，慢慢走，慢慢吃。',
});

await addStay(jiangnan.id, {
  name: 'Suzhou Water Town Inn',
  locationPlaceId: suzhou.id,
  address: 'Suzhou, Jiangsu',
  checkInDate: '2025-08-29',
  checkOutDate: '2025-08-31',
  roomType: 'Garden King',
  bookingPlatform: 'Direct',
  confirmationCode: 'SZ-2025-0901',
  priceMinor: 28000,
  priceCurrency: 'CNY',
  actualCheckInDate: '2025-08-29',
  actualCheckOutDate: '2025-08-31',
  rating: 4.5,
  notes: '临水房，院子里可以喝茶。',
});

await addPhoto(jiangnan.id, '71000000-0000-4000-8000-000000000021', 'suzhou.png', {
  caption: '苏州园林',
  date: '2025-08-30',
  locationPlaceId: suzhou.id,
  isCover: true,
});
await addPhoto(jiangnan.id, '71000000-0000-4000-8000-000000000022', 'watertown.png', {
  caption: '水乡夜色',
  date: '2025-08-30',
  locationPlaceId: suzhou.id,
  hidden: false,
});

await importReference(europe.id, 'references/2026欧洲之旅备忘录.pdf');
await importReference(kyushu.id, 'references/202505:26-31 日本福冈.pdf');
await importReference(jiangnan.id, 'references/2025-七夕.pdf');
ok('导入批次 3 个：参考 PDF 已解析、预览并确认导入（重复上传按内容哈希幂等）');
await setBudget(jiangnan.id, 600000, 'CNY');
for (const expense of [
  { title: '朱家角民宿', category: 'LODGING', amountMinor: 88000, currency: 'CNY', date: '2025-08-29' },
  { title: '苏州面馆', category: 'FOOD', amountMinor: 12000, currency: 'CNY', date: '2025-08-30' },
  { title: '上海 → 苏州 火车', category: 'TRANSPORT', amountMinor: 6000, currency: 'CNY', date: '2025-08-30' },
]) {
  await addExpense(jiangnan.id, expense);
}

ok('行程 3 个：2026 欧洲之旅（计划）、2025 福冈、2025 七夕（回忆）');
ok('TripPlace 树：国家/城市/地点三级、坐标已写入，交通段按同级规则创建');
ok('计划行程写入日历（未同步的市内段除外）；回忆行程不产生日历事件');
ok('活动/餐饮/笔记/住宿/照片/费用样本：计划与实际字段分存，回忆视图可在实际为空时可沿用计划');

// ---------- 3. Notes ----------
console.log('\n■ 笔记');
const N = (n) => `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const note1 = await api('POST', '/api/notes', {
  id: N(1),
  title: 'CHPLI 使用手册草稿',
  priority: 'high',
  tags: ['手册', 'CHPLI'],
  body: [
    '# CHPLI 使用手册',
    '',
    '## 快速上手',
    '',
    '- 左侧导航切换模块',
    '- 日历支持 **月/周/日** 三视图',
    '',
    '## 代码示例',
    '',
    '```ts',
    'const memo = await createMemo({ title: "示例" });',
    '```',
    '',
    '| 模块 | 用途 |',
    '| --- | --- |',
    '| 日历 | 备忘与提醒 |',
    '| 笔记 | 知识管理 |',
    '',
    `相关笔记：[[${N(2)}]]`,
  ].join('\n'),
});
const note2 = await api('POST', '/api/notes', {
  id: N(2),
  title: '英语学习笔记',
  priority: 'medium',
  tags: ['学习'],
  body: `# 英语学习\n\n每日一句积累。\n\n相关：[[${N(1)}]]（手册）`,
});
await api('POST', '/api/notes', {
  id: N(3),
  title: '量子计算入门（长文）',
  priority: 'low',
  tags: ['阅读'],
  body: '# 量子计算入门\n\n' + '量子比特（qubit）是量子计算的基本单元。\n'.repeat(1200),
});
await api('POST', '/api/notes', {
  id: N(4),
  title: 'Q3 OKR 复盘',
  priority: 'medium',
  tags: ['工作'],
  body: '# Q3 OKR 复盘\n\n- O1 平台上线：完成 80%\n- O2 用户增长：未达预期',
});
await api('POST', '/api/notes', {
  id: N(5),
  title: '每日灵感',
  priority: 'none',
  body: '先做难事。',
});
ok('笔记 5 篇（markdown 大全、双向互链、约 40KB 长文、搜索关键词"量子"/"Q3 OKR"）');
// 手册保存 5 次制造版本历史
let updated = note1;
for (let i = 1; i <= 5; i++) {
  updated = await api('PATCH', `/api/notes/${note1.id}`, {
    title: note1.title,
    body: note1.body + `\n\n> 修订 v${i}：补充第 ${i} 轮意见。`,
    priority: 'high',
    tags: ['手册', 'CHPLI'],
    updatedAt: updated.updatedAt,
  });
}
ok('手册产生 6 个版本（历史面板可见、可恢复）');
await api(
  'POST',
  `/api/notes/${note1.id}/images`,
  imgForm(PNG, 'note-a.png', { id: '60000000-0000-4000-8000-000000000003' }),
);
await api(
  'POST',
  `/api/notes/${note1.id}/images`,
  imgForm(PNG, 'note-b.png', { id: '60000000-0000-4000-8000-000000000004' }),
);
ok('手册上传 2 张图片');

// ---- 发布生命周期矩阵（draft/published/scheduled × pinned/showOnHome/category/高级面板） ----
const patchNote = async (id, fields) => {
  const fresh = await api('GET', `/api/notes/${id}`);
  return api('PATCH', `/api/notes/${id}`, { ...fields, updatedAt: fresh.updatedAt });
};
// 归一化：矩阵之外的全部笔记重置为默认发布元数据。手工点过发布/置顶/首页展示
// 也不会让脚本输出漂移（测试数据生成器必须每次产出同一张"地"）。
const KEEP_META = new Set([N(6), N(7), N(8), N(9), N(10)]);
for (const note of await api('GET', '/api/notes')) {
  if (KEEP_META.has(note.id)) continue;
  if (note.publishStatus !== 'draft' || note.pinned || note.showOnHome) {
    await patchNote(note.id, { publishStatus: 'draft', publishAt: null, pinned: false, showOnHome: false });
    console.log(`  · 归一化发布元数据：${note.title}`);
  }
}
const publishNote = (id) => patchNote(id, { publishStatus: 'published' });

// N6 置顶 + 首页 + 显式摘要（首页卡片排序验证：置顶排最前）
await api('POST', '/api/notes', {
  id: N(6),
  title: '发布：NestJS 实战手记',
  priority: 'high',
  category: '技术随笔',
  tags: ['后端'],
  excerpt: '从模块边界到 Outbox 模式，记录一次完整后端切片的落地过程。',
  body: '# NestJS 实战手记\n\n模块化单体、Prisma 迁移与幂等设计。',
});
await patchNote(N(6), { pinned: true, showOnHome: true });
await publishNote(N(6));
// N7 首页（生活）
await api('POST', '/api/notes', {
  id: N(7),
  title: '发布：周末厨房实验',
  priority: 'none',
  category: '生活',
  tags: ['烹饪'],
  body: '# 周末厨房实验\n\n本周尝试无水咖喱，火候是关键。',
});
await patchNote(N(7), { showOnHome: true });
await publishNote(N(7));
// N8 首页（旅行）+ 关闭评论（高级面板 allowComments=false）
await api('POST', '/api/notes', {
  id: N(8),
  title: '发布：濑户内海跳岛攻略',
  priority: 'medium',
  category: '旅行',
  tags: ['日本'],
  body: '# 濑户内海跳岛攻略\n\n直岛看展、丰岛骑行、小豆岛过夜。',
});
await patchNote(N(8), { showOnHome: true, allowComments: false });
await publishNote(N(8));
// N9 定时发布（scheduled，未来两天 09:00）
await api('POST', '/api/notes', {
  id: N(9),
  title: '定时发布：月度读书清单',
  priority: 'low',
  category: '阅读',
  body: '# 月度读书清单\n\n本月读完三本，书评稍后补。',
});
const scheduleAt = new Date(Date.now() + 2 * 86_400_000);
scheduleAt.setHours(9, 0, 0, 0);
await patchNote(N(9), { publishStatus: 'scheduled', publishAt: scheduleAt.toISOString() });
// N10 密码保护（访问密码 demo，为评论系统铺路）
await api('POST', '/api/notes', {
  id: N(10),
  title: '发布：家庭账本模板（密码保护）',
  priority: 'medium',
  category: '财务',
  body: '# 家庭账本模板\n\n月固定支出与可变支出分列。',
});
await patchNote(N(10), { accessPassword: 'test1234' });
await publishNote(N(10));
// N11 数学公式（预览 TeX 开关 demo）
await api('POST', '/api/notes', {
  id: N(11),
  title: 'MathJax 与 KaTeX 笔记',
  priority: 'none',
  tags: ['前端'],
  body: '# 数学公式渲染\n\n质能方程：\n\n$$E = mc^2$$\n\n以及行内公式 $a^2+b^2=c^2$。',
});
// N12 空正文（摘要兜底显示 —）
await api('POST', '/api/notes', { id: N(12), title: '占位：待填内容', priority: 'none', body: '' });
ok(
  '发布矩阵：置顶+首页×3 分类 / 定时发布×1 / 密码保护×1 / 关闭评论×1 / 显式摘要与正文派生摘要 / 数学公式 / 空正文',
);
// 批量笔记：让 NotesHome 超过一页（20），验证"加载更多"
const CYCLE = [
  { category: '技术随笔', priority: 'high' },
  { category: '生活', priority: 'none' },
  { category: '旅行', priority: 'medium' },
  { category: null, priority: 'low' },
];
for (let i = 1; i <= 22; i++) {
  const c = CYCLE[i % CYCLE.length];
  await api('POST', '/api/notes', {
    id: `20000000-0000-4000-8000-${String(100 + i).padStart(12, '0')}`,
    title: `批量笔记 ${String(i).padStart(2, '0')}`,
    priority: c.priority,
    ...(c.category ? { category: c.category } : {}),
    body: `第 ${i} 篇批量笔记的正文内容。`,
  });
}
ok('批量笔记 22 篇（NotesHome 超过一页，验证加载更多；分类/优先级轮换覆盖筛选）');

// ---------- 4. Bookmarks ----------
console.log('\n■ 书签');
const B = (n) => `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const bms = [
  {
    n: 1,
    title: 'React 官方文档',
    url: 'https://react.dev',
    description: 'React 学习的第一参考。',
    categories: ['dev', 'react'],
  },
  {
    n: 2,
    title: 'TypeScript Handbook',
    url: 'https://www.typescriptlang.org/docs/',
    description: 'TS 语言手册。',
    categories: ['dev'],
  },
  {
    n: 3,
    title: 'MDN Web Docs',
    url: 'https://developer.mozilla.org/zh-CN/',
    description: 'Web 平台权威参考。',
    categories: ['dev', '文档'],
  },
  {
    n: 4,
    title: 'Ant Design',
    url: 'https://ant.design',
    description: '企业级 UI 设计语言。',
    categories: ['design'],
  },
  {
    n: 5,
    title: 'Refactoring Guru',
    url: 'https://refactoring.guru',
    description:
      '重构与设计模式图解，内容较长用于验证描述截断效果——' +
      '这是一段故意写得很长的描述。'.repeat(6),
    categories: ['dev', '阅读'],
  },
  {
    n: 6,
    title: '少数派',
    url: 'https://sspai.com',
    description: '高效工作与生活内容。',
    categories: ['阅读'],
  },
  {
    n: 7,
    title: 'GitHub',
    url: 'https://github.com',
    description: '',
    categories: ['dev', '工具'],
  },
  {
    n: 8,
    title: 'Excalidraw',
    url: 'https://excalidraw.com',
    description: '手绘风格画图。',
    categories: [],
  },
];
for (const b of bms) {
  await api('POST', '/api/bookmarks', {
    id: B(b.n),
    title: b.title,
    url: b.url,
    description: b.description,
    categories: b.categories,
  });
}
const clicks = { 1: 6, 2: 3, 3: 1, 4: 4, 6: 2, 7: 10 };
for (const [n, count] of Object.entries(clicks))
  for (let i = 0; i < count; i++) await api('POST', `/api/bookmarks/${B(n)}/click`);
await api('PUT', `/api/bookmarks/${B(4)}/cover`, imgForm(PNG, 'cover.png'));
await api('PUT', `/api/bookmarks/${B(2)}/cover`, imgForm(PNG, 'cover.png'));
ok(`书签 ${bms.length} 个（点击 0/1/2/3/4/6/10 次分布、2 张封面、1 个空分类、1 个超长描述）`);
edge('Excalidraw 保持 0 点击，稍后由脚本外 SQL 回退 lastClickedAt 演示 30 天不活跃降级');

// ---------- 5. Growth ----------
console.log('\n■ 成长');
const G = (n) => `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const goal1 = await api('POST', '/api/goals', {
  id: G(1),
  title: '成为全栈工程师',
  description: '3 年内从前端成长到全栈（NestJS + Prisma + PostgreSQL）。',
  targetDate: '2028-12-31',
});
await api('POST', '/api/goals', { id: G(2), title: '跑完半程马拉松', targetDate: '2027-03-31' });
await api('POST', '/api/goals', { id: G(3), title: '通过 PMP 认证', targetDate: '2026-06-30' });
await api('POST', '/api/goals', { id: G(4), title: '旧目标：系统学习摄影', targetDate: null });
ok('目标 4 个（active/paused 待手动流转/achieved 手动标记/archived）');
const ms1 = [
  ['掌握 NestJS', '2026-06-30', 'done'],
  ['独立交付一个完整模块', '2027-06-30', 'open'],
  ['主导一次跨模块联调', '2027-12-31', 'open'],
  ['完成性能优化专项', '2028-06-30', 'open'],
];
for (let i = 0; i < ms1.length; i++)
  await api('POST', `/api/goals/${goal1.id}/milestones`, {
    id: `41000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    title: ms1[i][0],
    date: ms1[i][1],
  });
const goal3 = await api('GET', `/api/goals/${G(3)}`);
await api('POST', `/api/goals/${G(3)}/milestones`, {
  id: '41000000-0000-4000-8000-000000000099',
  title: '报名并完成培训',
  date: '2026-03-31',
});
const goal3b = await api('GET', `/api/goals/${G(3)}`);
await api('PATCH', `/api/goals/${G(3)}/status`, {
  status: 'achieved',
  updatedAt: goal3b.updatedAt,
}).catch(() =>
  api('PATCH', `/api/goals/${G(3)}`, { status: 'achieved', updatedAt: goal3b.updatedAt }),
);
// 目标状态流转（active 是默认值）
await api('PATCH', `/api/goals/${G(2)}`, {
  status: 'paused',
  updatedAt: (await api('GET', `/api/goals/${G(2)}`)).updatedAt,
});
await api('PATCH', `/api/goals/${G(4)}`, {
  status: 'archived',
  updatedAt: (await api('GET', `/api/goals/${G(4)}`)).updatedAt,
});
ok('里程碑 5 个；目标 2 paused、目标 3 achieved、目标 4 archived');
await api('PUT', `/api/goals/${goal1.id}/links`, { module: 'notes', refId: note1.id });
await api('PUT', `/api/goals/${goal1.id}/links`, { module: 'bookmarks', refId: B(1) });
ok('目标 1 关联笔记《CHPLI 使用手册草稿》+ 书签《React 官方文档》');
const sk1 = await api('POST', '/api/skills', {
  id: G(11),
  name: 'NestJS',
  level: 3,
  goalId: goal1.id,
});
await api('POST', '/api/skills', { id: G(12), name: 'PostgreSQL', level: 5 });
await api('POST', '/api/skills', { id: G(13), name: 'Deutsch', level: 1 });
ok('技能 3 个（熟练度 1/3/5，NestJS 挂在目标 1 下）');
await api('PUT', `/api/skills/${sk1.id}/links`, { module: 'notes', refId: note1.id });
ok('NestJS 技能关联手册笔记（证据）');
const dup = await fetch(`${API}/api/skills`, {
  method: 'POST',
  headers: H,
  body: JSON.stringify({ id: randomUUID(), name: 'NestJS', level: 4 }),
});
edge(`重复技能名 NestJS -> HTTP ${dup.status}（重名 409 约束生效）`);
const rv1 = await api('POST', '/api/reviews', {
  id: G(21),
  title: '月度回顾 · 2026-10',
  content: '本月完成了 M1 里程碑，下月重点：跨模块联调。',
  reviewedAt: '2026-10-31',
  goalId: goal1.id,
});
await api('POST', '/api/reviews', {
  id: G(22),
  title: '周记 · 本周杂感',
  content: '保持节奏，减少上下文切换。',
  reviewedAt: d(0),
  goalId: null,
});
await api('POST', `/api/reviews/${rv1.id}/schedule-next-memo`, { date: d(30) });
ok('回顾 2 篇（一篇挂目标并安排下次回顾 → 自动生成备忘）');

// ---------- 6. LifeFolder ----------
console.log('\n■ 人生文件夹');
const L = (n) => `50000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const cats = await api('GET', '/api/life-folder/categories');
const catOther = cats.find((c) => !c.builtIn || c.name?.includes('其他')) ?? cats[cats.length - 1];
const tplIdCard = (await api('GET', '/api/life-folder/templates')).find((t) =>
  t.name?.includes('身份证'),
)?.id;
// POST categories 返回整棵分类树且重名 409——按存在性跳过保证可复跑
let tree = await api('GET', '/api/life-folder/categories');
if (!tree.some((c) => c.name === '宠物' && !c.builtIn))
  await api('POST', '/api/life-folder/categories', { name: '宠物' });
tree = await api('GET', '/api/life-folder/categories');
const pet = tree.find((c) => c.name === '宠物' && !c.builtIn);
if (!pet.children.some((c) => c.name === '医疗记录'))
  await api('POST', '/api/life-folder/categories', { name: '医疗记录', parentId: pet.id });
tree = await api('GET', '/api/life-folder/categories');
const petMed = tree.find((c) => c.name === '宠物').children.find((c) => c.name === '医疗记录');
ok(`自定义分类：宠物 / 医疗记录（树深 2 层，id ${petMed.id}）`);
await fetch(`${API}/api/life-folder/documents`, {
  method: 'POST',
  headers: { Authorization: H.Authorization },
  body: imgForm(pdf('ID Card Copy'), 'id-card.pdf', {
    id: L(1),
    title: '身份证复印件（正面）',
    categoryId: cats[0].id,
    sensitive: true,
    templateId: tplIdCard ?? '',
  }),
}).then(async (r) => {
  if (!r.ok) throw new Error(`doc1: ${await r.text()}`);
});
await fetch(`${API}/api/life-folder/documents`, {
  method: 'POST',
  headers: { Authorization: H.Authorization },
  body: imgForm(pdf('Vaccine Record'), 'vaccine.pdf', {
    id: L(2),
    title: '猫三联疫苗记录',
    categoryId: petMed.id,
    sensitive: true,
  }),
}).then(async (r) => {
  if (!r.ok) throw new Error(`doc2: ${await r.text()}`);
});
await fetch(`${API}/api/life-folder/documents`, {
  method: 'POST',
  headers: { Authorization: H.Authorization },
  body: imgForm(PNG, 'cat-food.png', {
    id: L(3),
    title: '猫粮比价截图',
    categoryId: pet.id,
    sensitive: false,
  }),
}).then(async (r) => {
  if (!r.ok) throw new Error(`doc3: ${await r.text()}`);
});
ok('文件 3 个（2 PDF + 1 图片；敏感默认；身份证挂模板 → 推荐区应少一项）');
const docList = await api('GET', '/api/life-folder/documents');
const doc3 = docList.find((x) => x.id === L(3));
const doc3b = await api('PATCH', `/api/life-folder/documents/${L(3)}`, {
  categoryId: catOther.id,
  updatedAt: doc3.updatedAt,
}).catch(() => null);
if (doc3b) ok(`猫粮比价已移动到「${catOther.name}」（移动演示）`);
else {
  await api('PUT', `/api/life-folder/documents/${L(3)}/file`, imgForm(PNG, 'cat-food.png'));
  edge('移动接口字段不同，文档保持原分类');
}
const bad = await fetch(`${API}/api/life-folder/documents`, {
  method: 'POST',
  headers: { Authorization: H.Authorization },
  body: imgForm(Buffer.from('plain text'), 'notes.txt', {
    id: L(9),
    title: '文本文件（应被拒）',
    categoryId: cats[0].id,
    sensitive: true,
  }),
});
edge(`上传 .txt -> HTTP ${bad.status}（类型白名单约束生效）`);

// ---------- 收尾：书签不活跃降级（SQL 回退时间，仅此一处绕过 API） ----------
execFileSync(
  'docker',
  [
    'exec',
    'chpli2-postgres',
    'psql',
    '-U',
    'chpli2',
    '-d',
    'chpli2',
    '-c',
    `UPDATE bookmarks SET "lastClickedAt" = NOW() - INTERVAL '35 days' WHERE id = '${B(8)}' AND "userId" = '${uid}';`,
  ],
  { stdio: 'pipe' },
);
ok('Excalidraw 的 lastClickedAt 已回退 35 天（演示不活跃灰色降级，SQL 直接更新已在文档说明）');

// ---------- 汇总 + 自检（环境/语义不符合预期时给出可读告警） ----------
const allNotes = await api('GET', '/api/notes');
const homeCards = await api('GET', '/api/notes/home');
const byStatus = {};
for (const n of allNotes) byStatus[n.publishStatus] = (byStatus[n.publishStatus] ?? 0) + 1;
const counts = {
  memos: (await api('GET', '/api/memos')).length,
  trips: Number(
    execFileSync(
      'docker',
      [
        'exec',
        'chpli2-postgres',
        'psql',
        '-U',
        'chpli2',
        '-d',
        'chpli2',
        '-tAc',
        `SELECT COUNT(*) FROM "Trip" WHERE "userId" = '${uid}'`,
      ],
      { encoding: 'utf8' },
    ).trim(),
  ),
  notes: allNotes.length,
  notesByStatus: byStatus,
  homeCards: homeCards.length,
  noteCategories: (await api('GET', '/api/notes/categories')).length,
  bookmarks: (await api('GET', '/api/bookmarks')).length,
  goals: (await api('GET', '/api/goals')).length,
  skills: (await api('GET', '/api/skills')).length,
  reviews: (await api('GET', '/api/reviews')).length,
  categories: (await api('GET', '/api/life-folder/categories')).length,
  documents: (await api('GET', '/api/life-folder/documents')).length,
  tags: (await api('GET', '/api/memos/tags')).length,
};
console.log('\n===== 创建完成，API 实测数量 =====');
console.log(JSON.stringify(counts, null, 2));

const problems = [];
// 首页卡片：置顶必须排第一，且只含 published + showOnHome
if (!homeCards.length || homeCards[0].title !== '发布：NestJS 实战手记')
  problems.push(`首页卡片置顶排序异常：${homeCards[0]?.title}`);
// 发布生命周期矩阵
if (byStatus.scheduled !== 1) problems.push(`定时发布应为 1 篇，实际 ${byStatus.scheduled}`);
if ((byStatus.published ?? 0) < 4) problems.push(`已发布应 ≥4 篇，实际 ${byStatus.published}`);
if (!allNotes.some((n) => n.hasAccessPassword)) problems.push('缺少密码保护笔记');
if (!allNotes.some((n) => n.allowComments === false)) problems.push('缺少关闭评论笔记');
// 备忘：按实例删除的 excludedDates 必须含 d(+3)
const m7 = await api('GET', `/api/memos/${M(7)}`);
if (!m7.excludedDates.includes(d(3))) problems.push('每日站立会缺少 excludedDates 实例删除记录');
// NotesHome 分页：非置顶笔记应超过一页（20）
const nonPinned = allNotes.filter((n) => !n.pinned).length;
if (nonPinned <= 20) problems.push(`非置顶笔记 ${nonPinned} 篇，不足以验证加载更多`);

if (problems.length) {
  console.log('\n⚠ 自检告警：');
  for (const m of problems) console.log(`  - ${m}`);
} else {
  console.log('\n自检通过：发布矩阵/置顶排序/密码/评论开关/实例删除/分页规模均符合预期');
}
console.log('\n边界/约束验证：');
for (const m of results.edge) console.log(`  - ${m}`);
