import {registerPlugin} from './vendor/capacitor/core.js';
// The native bridge is injected by Capacitor. This module never loads a web OAuth UI.
// Provider tokens are returned only to Firebase JS signInWithCredential; never persist or log them.
// 7.0.0 준비: 아이폰 앱도 같은 길(앱 안 구글 로그인 → Firebase JS)로
export function isNative() {
  return ['android','ios'].includes(globalThis.Capacitor?.getPlatform?.());
}
export const isIOS = () => globalThis.Capacitor?.getPlatform?.() === 'ios';

export function nativeAuthAvailable() {
  return isNative() && !!globalThis.Capacitor?.isPluginAvailable?.('FirebaseAuthentication');
}

function plugin() {
  if (!nativeAuthAvailable()) {
    throw Error('로그인 모듈이 포함된 최신 앱으로 업데이트해 주세요.');
  }
  return (globalThis.Capacitor.registerPlugin || registerPlugin)('FirebaseAuthentication');
}

export async function signInNativeGoogle() {
  const result = await plugin().signInWithGoogle({skipNativeAuth:true, useCredentialManager:true});
  const idToken = result?.credential?.idToken;
  if (typeof idToken !== 'string' || !idToken) throw Error('Google 인증 결과를 확인하지 못했어요. 다시 로그인해 주세요.');
  return {idToken};
}

// 애플로 로그인(아이폰만): 애플 심사 규칙(4.8) — 구글·카카오 로그인이 있으면 함께 둔다.
// authorizationCode는 계정 삭제 때 애플 연결을 끊는 데만 쓰고 저장하지 않는다.
export async function signInNativeApple() {
  const result = await plugin().signInWithApple({skipNativeAuth:true});
  const c = result?.credential || {};
  if (typeof c.idToken !== 'string' || !c.idToken || !c.nonce) throw Error('Apple 인증 결과를 확인하지 못했어요. 다시 로그인해 주세요.');
  return {idToken:c.idToken, nonce:c.nonce, authorizationCode:c.authorizationCode||''};
}

export async function signOutNativeGoogle() {
  if (nativeAuthAvailable()) await plugin().signOut();
}

export const nativeGoogleSignIn = signInNativeGoogle;
export const nativeGoogleSignOut = signOutNativeGoogle;

