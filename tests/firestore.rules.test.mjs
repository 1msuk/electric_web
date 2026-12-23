/**
 * Firestore 보안 규칙 테스트 (Firebase 에뮬레이터 + node:test)
 * 실행: npm run test:rules
 *
 * 고객(익명)·다른 고객·관리자·비로그인 4가지 역할로
 * "해야 할 것은 되고, 하면 안 되는 것은 막히는지"를 검증한다.
 */
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

const PROJECT_ID = 'demo-wonseok';
const JPEG = 'data:image/jpeg;base64,AAAA';
let env;

const requestData = (uid, extra = {}) => ({
  title: '분전반 교체 문의',
  category: 'panel',
  region: '대구 북구 ○○동',
  description: '차단기가 자주 떨어집니다. 확인 부탁드려요.',
  nickname: '김고객',
  preferredDate: '',
  status: 'open',
  completedAt: null,
  photoCount: 1,
  thumb: JPEG,
  uid,
  createdAt: serverTimestamp(),
  sample: false,
  customerType: 'home',
  urgency: 'normal',
  business: null,
  statusUpdatedAt: serverTimestamp(),
  visitDate: '',
  ...extra,
});

const businessExtra = (hasDrawing = true) => ({
  customerType: 'business',
  urgency: 'soon',
  business: { phase: 'three', capacityKw: 75, availableTime: '평일 18시 이후', hasDrawing },
});

/** 실제 앱과 동일한 배치로 의뢰를 생성 */
function createRequestBatch(db, uid, id = 'r1', extra = {}, { drawing = false, companyName } = {}) {
  const b = writeBatch(db);
  b.set(doc(db, 'requests', id), requestData(uid, extra));
  b.set(doc(db, 'requests', id, 'photos', '0'), { data: JPEG });
  b.set(doc(db, 'requests', id, 'private', 'contact'), {
    phone: '01012345678',
    consentAt: serverTimestamp(),
    ...(companyName ? { companyName } : {}),
  });
  if (drawing) {
    b.set(doc(db, 'requests', id, 'private', 'drawing'), { name: 'plan.pdf', data: 'data:application/pdf;base64,JVBERi0=' });
  }
  b.set(doc(db, 'rateLimits', uid), { lastPostAt: serverTimestamp() });
  return b.commit();
}

const customer = () => env.authenticatedContext('customer', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const other = () => env.authenticatedContext('other', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const admin = () => env.authenticatedContext('admin1', { email: 'admin@example.com' }).firestore();
const guest = () => env.unauthenticatedContext().firestore();

/** 규칙을 우회해 초기 상태를 만든다 (콘솔 작업에 해당) */
async function seed(fn) {
  await env.withSecurityRulesDisabled(async (ctx) => fn(ctx.firestore()));
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed((db) => setDoc(doc(db, 'admins', 'admin1'), { role: 'owner' }));
});

describe('의뢰', () => {
  it('고객은 회원가입 없이(익명) 의뢰를 등록할 수 있다', async () => {
    await assertSucceeds(createRequestBatch(customer(), 'customer'));
  });

  it('비로그인 사용자도 의뢰를 읽을 수 있다', async () => {
    await createRequestBatch(customer(), 'customer');
    await assertSucceeds(getDoc(doc(guest(), 'requests', 'r1')));
  });

  it('연락처는 작성자와 관리자만 읽을 수 있다', async () => {
    await createRequestBatch(customer(), 'customer');
    await assertSucceeds(getDoc(doc(customer(), 'requests/r1/private/contact')));
    await assertSucceeds(getDoc(doc(admin(), 'requests/r1/private/contact')));
    await assertFails(getDoc(doc(other(), 'requests/r1/private/contact')));
    await assertFails(getDoc(doc(guest(), 'requests/r1/private/contact')));
  });

  it('공개 문서에 허용되지 않은 필드(연락처 등)를 넣으면 거부된다', async () => {
    await assertFails(createRequestBatch(customer(), 'customer', 'r1', { phone: '01012345678' }));
  });

  it('60초 안에 두 번째 의뢰는 거부된다 (도배 방지)', async () => {
    await createRequestBatch(customer(), 'customer', 'r1');
    await assertFails(createRequestBatch(customer(), 'customer', 'r2'));
  });

  it('고객은 상태를 바꿀 수 없고, 관리자만 해결 완료 처리할 수 있다', async () => {
    await createRequestBatch(customer(), 'customer');
    const done = { status: 'done', completedAt: serverTimestamp(), statusUpdatedAt: serverTimestamp(), visitDate: '' };
    await assertFails(updateDoc(doc(customer(), 'requests', 'r1'), done));
    await assertSucceeds(updateDoc(doc(admin(), 'requests', 'r1'), done));
  });

  it('관리자만 예시 의뢰(sample)를 상태·시각 지정해 등록할 수 있다', async () => {
    const sample = (uid) =>
      requestData(uid, {
        sample: true,
        status: 'done',
        createdAt: new Date('2026-12-01'),
        statusUpdatedAt: new Date('2026-12-03'),
        completedAt: new Date('2026-12-03'),
      });
    await assertSucceeds(setDoc(doc(admin(), 'requests', 's1'), sample('admin1')));
    await assertFails(setDoc(doc(customer(), 'requests', 's2'), sample('customer')));
  });

  it('고객은 sample 필드를 true 로 위장할 수 없다', async () => {
    await assertFails(createRequestBatch(customer(), 'customer', 'r1', { sample: true }));
  });

  it('관리자는 6단계 상태(방문 예정 + 방문일)로 바꿀 수 있고, 상태 외 필드는 못 바꾼다', async () => {
    await createRequestBatch(customer(), 'customer');
    const visit = { status: 'visit', visitDate: '2026-12-26', completedAt: null, statusUpdatedAt: serverTimestamp() };
    await assertSucceeds(updateDoc(doc(admin(), 'requests', 'r1'), visit));
    await assertFails(updateDoc(doc(admin(), 'requests', 'r1'), { ...visit, status: 'unknown' }));
    await assertFails(updateDoc(doc(admin(), 'requests', 'r1'), { title: '제목 변경 시도', statusUpdatedAt: serverTimestamp() }));
  });

  it('업체 의뢰: 도면 PDF·상호는 작성자와 관리자만 열람한다', async () => {
    await assertSucceeds(
      createRequestBatch(customer(), 'customer', 'r1', businessExtra(true), { drawing: true, companyName: '○○정밀' }),
    );
    await assertSucceeds(getDoc(doc(customer(), 'requests/r1/private/drawing')));
    await assertSucceeds(getDoc(doc(admin(), 'requests/r1/private/drawing')));
    await assertFails(getDoc(doc(other(), 'requests/r1/private/drawing')));
    await assertFails(getDoc(doc(guest(), 'requests/r1/private/drawing')));
  });

  it('도면 없음으로 표시한 의뢰에는 도면을 붙일 수 없고, 가정 의뢰는 업체 정보를 가질 수 없다', async () => {
    await assertFails(createRequestBatch(customer(), 'customer', 'r1', businessExtra(false), { drawing: true }));
    await assertFails(
      createRequestBatch(customer(), 'customer', 'r2', { ...businessExtra(false), customerType: 'home' }),
    );
  });

  it('삭제는 작성자 본인과 관리자만 가능하다', async () => {
    await createRequestBatch(customer(), 'customer');
    await assertFails(deleteDoc(doc(other(), 'requests', 'r1')));
    await assertSucceeds(deleteDoc(doc(customer(), 'requests', 'r1')));
    await seed((db) => setDoc(doc(db, 'requests', 'r2'), requestData('customer', { createdAt: new Date() })));
    await assertSucceeds(deleteDoc(doc(admin(), 'requests', 'r2')));
  });
});

describe('후기', () => {
  const review = (uid, extra = {}) => ({
    requestId: 'r1',
    rating: 5,
    content: '친절하고 빠르게 처리해 주셨어요.',
    nickname: '김고객',
    uid,
    requestTitle: '분전반 교체 문의',
    category: 'panel',
    region: '대구 북구 ○○동',
    createdAt: serverTimestamp(),
    ...extra,
  });

  it('해결 완료 전에는 후기를 쓸 수 없다', async () => {
    await seed((db) => setDoc(doc(db, 'requests', 'r1'), requestData('customer', { createdAt: new Date() })));
    await assertFails(setDoc(doc(customer(), 'reviews', 'r1'), review('customer')));
  });

  it('완료된 본인 의뢰에만 후기를 쓸 수 있고, 다른 사람은 못 쓴다', async () => {
    await seed((db) =>
      setDoc(doc(db, 'requests', 'r1'), requestData('customer', { status: 'done', createdAt: new Date(), completedAt: new Date() })),
    );
    await assertFails(setDoc(doc(other(), 'reviews', 'r1'), review('other')));
    await assertSucceeds(setDoc(doc(customer(), 'reviews', 'r1'), review('customer')));
  });

  it('별점 범위(1~5)를 벗어나면 거부된다', async () => {
    await seed((db) =>
      setDoc(doc(db, 'requests', 'r1'), requestData('customer', { status: 'done', createdAt: new Date(), completedAt: new Date() })),
    );
    await assertFails(setDoc(doc(customer(), 'reviews', 'r1'), review('customer', { rating: 9 })));
  });

  it('관리자는 후기를 삭제할 수 있고, 제3자는 못 한다', async () => {
    await seed((db) => setDoc(doc(db, 'reviews', 'r1'), { ...review('customer'), createdAt: new Date() }));
    await assertFails(deleteDoc(doc(other(), 'reviews', 'r1')));
    await assertSucceeds(deleteDoc(doc(admin(), 'reviews', 'r1')));
  });
});

describe('일정 · 베스트 사례 · 관리자', () => {
  const schedule = () => ({
    title: '분전반 교체',
    region: '대구 북구',
    startDate: '2026-12-20',
    endDate: '2026-12-24',
    note: '',
    status: 'active',
    requestId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  it('일정은 관리자만 등록하고 누구나 읽는다', async () => {
    await assertFails(setDoc(doc(customer(), 'schedules', 's1'), schedule()));
    await assertSucceeds(setDoc(doc(admin(), 'schedules', 's1'), schedule()));
    await assertSucceeds(getDoc(doc(guest(), 'schedules', 's1')));
  });

  it('종료일이 시작일보다 빠르면 거부된다', async () => {
    await assertFails(setDoc(doc(admin(), 'schedules', 's1'), { ...schedule(), endDate: '2026-12-01' }));
  });

  it('베스트 사례는 관리자만 등록한다', async () => {
    const sc = {
      title: '분전반 하루 만에 교체',
      summary: '노후 분전반을 최신 누전차단기로 교체했습니다.',
      category: 'panel',
      region: '대구 북구',
      photoCount: 0,
      thumb: '',
      requestId: 'r1',
      review: { rating: 5, content: '최고예요', nickname: '김고객' },
      beforeCount: 0,
      createdAt: serverTimestamp(),
    };
    await assertFails(setDoc(doc(customer(), 'showcases', 'b1'), sc));
    await assertSucceeds(setDoc(doc(admin(), 'showcases', 'b1'), sc));
  });

  it('베스트 사례의 작업 전 사진 수는 전체 사진 수를 넘을 수 없다', async () => {
    const sc = (beforeCount) => ({
      title: '분전반 교체 전후',
      summary: '노후 분전반을 교체한 전후 사진입니다.',
      category: 'panel',
      region: '대구 북구',
      photoCount: 2,
      thumb: JPEG,
      requestId: '',
      review: null,
      beforeCount,
      createdAt: serverTimestamp(),
    });
    await assertSucceeds(setDoc(doc(admin(), 'showcases', 'b2'), sc(1)));
    await assertFails(setDoc(doc(admin(), 'showcases', 'b3'), sc(3)));
  });

  it('이용 안내(출장비·A/S·FAQ)는 누구나 읽고 관리자만 수정한다', async () => {
    const settings = {
      callFee: '대구 3만 원',
      callFeeNote: '작업 진행 시 견적에 포함',
      warranty: '1년',
      warrantyNote: '시공 부위 무상',
      hours: '평일 08:00 ~ 18:00',
      emergency: '긴급 출동 가능',
      phone: '053-000-0000',
      faq: [{ q: '주말 작업 되나요?', a: '협의 후 가능합니다.' }],
      updatedAt: serverTimestamp(),
    };
    await assertFails(setDoc(doc(customer(), 'settings', 'business'), settings));
    await assertSucceeds(setDoc(doc(admin(), 'settings', 'business'), settings));
    await assertSucceeds(getDoc(doc(guest(), 'settings', 'business')));
    await assertFails(setDoc(doc(admin(), 'settings', 'other'), settings));
  });

  it('클라이언트는 스스로 관리자가 될 수 없다 (권한 상승 차단)', async () => {
    await assertFails(setDoc(doc(customer(), 'admins', 'customer'), { role: 'owner' }));
  });
});
