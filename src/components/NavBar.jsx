import { BoltIcon, MoonIcon, PlusIcon, SunIcon } from './Icons.jsx';

/** 애플 스타일 반투명(블러) 상단 내비게이션 */
export default function NavBar({ businessName, theme, onToggleTheme, onCreate }) {
  return (
    <nav className="nav">
      <div className="nav-inner">
        <a href="#top" className="brand" aria-label={`${businessName} 홈`}>
          <span className="brand-mark">
            <BoltIcon width={16} height={16} />
          </span>
          {businessName}
        </a>
        <div className="nav-links">
          <a href="#services">서비스</a>
          <a href="#board">의뢰 게시판</a>
        </div>
        <div className="nav-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onCreate}>
            <PlusIcon width={16} height={16} />
            의뢰하기
          </button>
        </div>
      </div>
    </nav>
  );
}
