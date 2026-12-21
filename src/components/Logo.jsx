/**
 * 원석전기 로고 컴포넌트.
 * 로고 원본은 검정 단색 + 투명 배경 PNG 이며, 다크모드에서는 CSS(filter: invert)로 흰색으로 뒤집는다.
 * 이미지 경로는 GitHub Pages 하위 경로(/electric_web/)를 고려해 BASE_URL 기준으로 만든다.
 */
const asset = (name) => `${import.meta.env.BASE_URL}${name}`;

/** 내비게이션용 다이아몬드 마크 */
export function LogoMark({ size = 26 }) {
  return (
    <img
      className="logo-img"
      src={asset('logo-mark.png')}
      alt=""
      width={size}
      height={Math.round(size * 0.914)}
      decoding="async"
    />
  );
}

/** 섹션·모달 로딩 표시: 로고가 은은하게 숨 쉬듯 깜빡인다 */
export function LogoLoader({ label = '불러오는 중', size = 64 }) {
  return (
    <div className="logo-loader" role="status" aria-label={label}>
      <img className="logo-img" src={asset('logo-mark.png')} alt="" width={size} height={Math.round(size * 0.914)} />
    </div>
  );
}

/** 전체 로고 (푸터 등) */
export function LogoFull({ height = 72 }) {
  return (
    <img
      className="logo-img"
      src={asset('logo-full.png')}
      alt="원석전기 WONSEOK ELECTRIC"
      height={height}
      width={Math.round(height * 0.788)}
      loading="lazy"
      decoding="async"
    />
  );
}

const SPLASH_MIN_MS = 800; // 너무 빨리 사라져 깜빡임처럼 보이지 않도록 최소 노출 시간 보장

/** 첫 진입 스플래시(index.html 의 정적 마크업)를 페이드아웃 후 제거 */
export function hideSplash() {
  const el = document.getElementById('splash');
  if (!el || el.dataset.hiding) return;
  el.dataset.hiding = '1';
  const wait = Math.max(0, SPLASH_MIN_MS - performance.now());
  setTimeout(() => {
    el.classList.add('is-hidden');
    setTimeout(() => el.remove(), 600);
  }, wait);
}
