import { LockIcon, MoonIcon, PlusIcon, SunIcon } from './Icons.jsx';
import { LogoMark } from './Logo.jsx';

/** 애플 스타일 반투명(블러) 상단 내비게이션 */
export default function NavBar({ businessName, theme, onToggleTheme, onCreate, isAdmin, onAdminPage, openCount = 0 }) {
  return (
    <nav className="nav">
      <div className="nav-inner">
        <a href="#top" className="brand" aria-label={`${businessName} 홈`}>
          <LogoMark size={28} />
          {businessName}
        </a>
        <div className="nav-links">
          <a href="#best">시공 사례</a>
          <a href="#schedule">진행 일정</a>
          <a href="#board">의뢰 게시판</a>
          <a href="#reviews">후기</a>
          <a href="#guide">이용 안내</a>
        </div>
        <div className="nav-actions">
          <a
            href="#admin"
            className={`icon-btn${isAdmin ? ' icon-btn--admin' : ''}${onAdminPage ? ' is-active' : ''}`}
            aria-label={isAdmin ? '관리자 대시보드' : '관리자 로그인'}
            title={isAdmin ? '관리자 대시보드' : '관리자 로그인'}
          >
            <LockIcon width={18} height={18} />
            {isAdmin && openCount > 0 && <span className="nav-count">{openCount > 99 ? '99+' : openCount}</span>}
          </a>
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onCreate()}>
            <PlusIcon width={16} height={16} />
            의뢰하기
          </button>
        </div>
      </div>
    </nav>
  );
}
