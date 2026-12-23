import { useState } from 'react';

/**
 * 작업 전/후 비교 슬라이더.
 * 두 사진을 겹쳐 놓고 '작업 전' 사진을 clip-path 로 잘라 보여준다.
 * 조작은 네이티브 range input 이라 키보드(←/→)와 스크린리더로도 사용 가능하다.
 */
export default function BeforeAfter({ before, after }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="ba" style={{ '--pos': `${pos}%` }}>
      <img className="ba-img" src={after} alt="작업 후" draggable="false" />
      <img className="ba-img ba-before" src={before} alt="작업 전" draggable="false" />
      <span className="ba-tag ba-tag--before">작업 전</span>
      <span className="ba-tag ba-tag--after">작업 후</span>
      <span className="ba-handle" aria-hidden="true" />
      <input
        className="ba-range"
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="작업 전후 비교 위치"
      />
    </div>
  );
}
