import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * 빌드 결과물에 Content-Security-Policy 메타 태그를 주입한다.
 * - 인라인 스크립트(테마 초기화)는 SHA-256 해시로만 허용 → 주입된 악성 인라인 스크립트 실행 차단(XSS 완화)
 * - 개발 서버는 HMR 용 인라인 스크립트를 사용하므로 build 단계에만 적용한다.
 * 참고: GitHub Pages 는 응답 헤더를 설정할 수 없어 메타 태그 방식을 사용한다.
 */
function cspPlugin() {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
        ([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`,
      );
      const policy = [
        "default-src 'self'",
        `script-src 'self' ${hashes.join(' ')}`,
        "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
        'font-src https://cdn.jsdelivr.net',
        "img-src 'self' data: blob:",
        // Firestore / Firebase Auth(익명 로그인) 엔드포인트
        "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com",
        'frame-src https://*.firebaseapp.com',
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ');
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
      );
    },
  };
}

// GitHub Pages 프로젝트 페이지는 /<저장소명>/ 경로에서 서비스되므로
// 빌드·프리뷰 시에만 base 경로를 지정하고, 로컬 개발 서버는 루트(/)를 사용한다.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? process.env.VITE_BASE_PATH || '/electric_web/' : '/',
  plugins: [react(), cspPlugin()],
  build: {
    // Firebase SDK를 별도 청크로 분리해 초기 로딩과 캐시 효율을 높인다.
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
        },
      },
    },
  },
}));
