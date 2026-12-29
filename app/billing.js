// 7.0.0 준비(대표님 2026-12-22): 플러스 결제는 앱에서만 — 구글 플레이·애플 결제를 레브뉴캣(RevenueCat) 한 부품으로.
// 웹은 결제하지 않고 '앱에서 구독' 안내. 결제가 끝나면 레브뉴캣 → AI 서버(/rc-webhook) → 계정 문서 plan이 바뀐다.
// 이 파일은 app.js를 import하지 않는다.
// 레브뉴캣 '공개 SDK 키'(앱 안에 넣는 용도, 비밀 아님) — 대표님이 레브뉴캣 화면에서 받아 넣는다. 비어 있으면 '결제는 곧 열려요'.
export const RC_KEYS = {android: '', ios: ''};
export const ENTITLEMENT = 'plus';

const cap = () => globalThis.Capacitor;
export const storePlatform = () => (cap()?.isNativePlatform?.() ? cap().getPlatform() : 'web');
export const canBuy = () => !!RC_KEYS[storePlatform()] && !!cap()?.isPluginAvailable?.('Purchases');
export const isActive = info => !!info?.entitlements?.active?.[ENTITLEMENT];
export const isCancel = e => !!e?.userCancelled || /cancel/i.test(String(e?.code || '') + String(e?.message || ''));

let rc = null, who = '';
async function ready(uid) {
  if (!canBuy()) throw Error('이 기기에서는 아직 구독할 수 없어요.');
  if (!uid) throw Error('로그인하면 구독할 수 있어요.');
  rc ||= cap().registerPlugin('Purchases');
  if (!who) await rc.configure({apiKey: RC_KEYS[storePlatform()], appUserID: uid}); // 계정 uid로 묶어야 서버가 누구 결제인지 안다
  else if (who !== uid) await rc.logIn({appUserID: uid});
  who = uid;
  return rc;
}
// 결과: true(플러스 됨) · false(결제했지만 아직 확인 안 됨) · null(사용자가 취소)
export async function buyPlus(uid, term = 'monthly') {
  const p = await ready(uid), o = await p.getOfferings(), pkg = o?.current?.[term === 'yearly' ? 'annual' : 'monthly']; // 고른 주기의 상품만 산다. 6.10.5 덱스 5차 08: 화면은 '월 4,900원' — 월 상품이 없으면 다른 주기를 사게 하지 않는다
  if (!pkg) throw Error('구독 상품을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.');
  try { return isActive((await p.purchasePackage({aPackage: pkg}))?.customerInfo); } catch (e) { if (isCancel(e)) return null; throw e; }
}
export async function restorePlus(uid) { return isActive((await (await ready(uid)).restorePurchases())?.customerInfo); }
// 스토어 결제로 받은 플러스는 기한(+사흘 여유)이 지나면 끈다(서버 알림이 늦거나 빠졌을 때 대비). 운영자가 준 플러스는 기한 없음.
export function planFrom(data = {}, now = Date.now()) {
  if (data.plan !== 'plus') return 'free';
  const until = data.planUntil?.toMillis?.() ?? (data.planUntil ? Date.parse(data.planUntil) : NaN);
  return data.planBy === 'store' && Number.isFinite(until) && until + 3 * 864e5 < now ? 'free' : 'plus';
}
