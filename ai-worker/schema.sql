-- 사용자별·날짜별 AI 정리 횟수(하루 한도용). 기록 내용은 저장하지 않는다.
CREATE TABLE IF NOT EXISTS usage (
  uid TEXT NOT NULL,
  day TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (uid, day)
);

-- 4.17.0 기능별 하루 사용 횟수(사진·리뷰·묻기·레시피). 기록 내용은 저장하지 않는다.
CREATE TABLE IF NOT EXISTS usage_feature (
  uid TEXT NOT NULL,
  day TEXT NOT NULL,
  feature TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (uid, day, feature)
);
-- 같은 사진 재시도 감지(사진 내용이 아니라 SHA-256 해시만, 하루 단위)
CREATE TABLE IF NOT EXISTS photo_seen (
  uid TEXT NOT NULL,
  day TEXT NOT NULL,
  hash TEXT NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (uid, day, hash)
);
-- 4.29.x 같은 요청 되풀이 막기(내용은 저장하지 않고 해시·시각만, 사람별로 1분 지난 것은 지움)
CREATE TABLE IF NOT EXISTS recent_req (
  uid TEXT NOT NULL,
  hash TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (uid, hash)
);

-- 5.13.34 서버 알림(웹 푸시): 기기 구독(주소의 해시가 열쇠), 방별 알림 끄기, 받은 알림함(서비스워커가 가져가면 지움)
CREATE TABLE IF NOT EXISTS push_subs (hash TEXT PRIMARY KEY, uid TEXT NOT NULL, endpoint TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS push_subs_uid ON push_subs (uid);
CREATE TABLE IF NOT EXISTS push_mutes (uid TEXT NOT NULL, room TEXT NOT NULL, PRIMARY KEY (uid, room));
CREATE TABLE IF NOT EXISTS push_inbox (hash TEXT NOT NULL, id TEXT NOT NULL, at INTEGER NOT NULL, title TEXT, body TEXT, tag TEXT, url TEXT, PRIMARY KEY (hash, id));
-- 6.2.8 오류 자동 수집(서버가 처음 쓸 때 스스로도 만든다)
CREATE TABLE IF NOT EXISTS err_log (k TEXT PRIMARY KEY, day TEXT NOT NULL, v TEXT, page TEXT, msg TEXT, stack TEXT, n INTEGER NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL);
