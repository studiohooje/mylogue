// 7.0.0 준비(전체 검사 🟠 '누구나 Firebase 무료 한도를 바닥낼 수 있음'): 앱 인증(App Check).
// 마이로그 웹·앱에서 온 요청에만 표를 붙여, 콘솔에서 '시행'을 켜면 스크립트로 두드리는 요청은 Firestore가 거절한다.
// 기본은 꺼짐 — 대표님이 콘솔에서 키를 만들고 아래 값을 채우면 켜진다(채우기 전엔 지금과 똑같이 동작).
// 웹: reCAPTCHA Enterprise 사이트 키(공개값). 설치 앱: 안드로이드 Play Integrity·아이폰 App Attest(네이티브 플러그인).
// shortcut: 네이티브 플러그인(@capacitor-firebase/app-check)은 아직 안 넣음 — 아이폰 SPM에서 firebase-ios-sdk의 'app-check' 패키지와 이름이 부딪혀 빌드가 깨짐. 스토어 출시 때 콘솔 설정과 함께 우회해서 넣는다(그 전엔 앱에서 자동으로 꺼짐).
// 이 파일은 app.js를 import하지 않는다.
export const APP_CHECK = {webSiteKey: '', native: false};

export async function startAppCheck(app, {cfg = APP_CHECK, C = globalThis.Capacitor, load = () => import('./vendor/firebase/firebase-app-check.js')} = {}) {
  const native = !!C?.isNativePlatform?.();
  if (native ? !cfg.native : !cfg.webSiteKey) return 'off';
  try {
    const sdk = await load();
    let provider;
    if (native) {
      if (!C.isPluginAvailable?.('FirebaseAppCheck')) return 'off';
      const plug = C.registerPlugin('FirebaseAppCheck');
      await plug.initialize({isTokenAutoRefreshEnabled: true});
      provider = new sdk.CustomProvider({getToken: async () => { const r = await plug.getToken({forceRefresh: false}); return {token: r.token, expireTimeMillis: r.expireTimeMillis || Date.now() + 30 * 60e3}; }});
    } else provider = new sdk.ReCaptchaEnterpriseProvider(cfg.webSiteKey);
    sdk.initializeAppCheck(app, {provider, isTokenAutoRefreshEnabled: true});
    return 'on';
  } catch (e) { console.warn('앱 인증을 켜지 못했어요', e); return 'error'; }
}
