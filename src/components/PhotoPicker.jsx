import { useRef, useState } from 'react';
import { compressImage } from '../lib/imageCompressor.js';
import { LIMITS } from '../lib/validators.js';
import { CameraIcon, CloseIcon } from './Icons.jsx';

/**
 * 사진 선택기 (최대 3장).
 * 선택 즉시 압축을 수행해 등록 버튼을 누를 때 대기 시간을 줄이고,
 * 실패한 파일만 건너뛰어 나머지 사진은 유지한다.
 */
export default function PhotoPicker({ photos, onChange, disabled }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remaining = LIMITS.maxPhotos - photos.length;

  const handleFiles = async (fileList) => {
    setError('');
    const files = Array.from(fileList || []);
    if (files.length > remaining) {
      setError(`사진은 최대 ${LIMITS.maxPhotos}장까지 올릴 수 있어요. 앞의 ${remaining}장만 추가합니다.`);
    }
    setBusy(true);
    const next = [...photos];
    for (const file of files.slice(0, remaining)) {
      try {
        // 순차 처리: 대용량 사진 여러 장을 동시에 디코딩하면 모바일에서 메모리 부족이 발생할 수 있다.
        const result = await compressImage(file);
        next.push({ ...result, key: `${file.name}-${file.lastModified}-${Math.random()}` });
      } catch (e) {
        setError(e.message || '사진을 처리하지 못했습니다.');
      }
    }
    onChange(next);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = ''; // 같은 파일 재선택 허용
  };

  return (
    <div className="photo-picker">
      <div className="photo-row">
        {photos.map((p, i) => (
          <div key={p.key} className="photo-thumb">
            <img src={p.thumb} alt={`첨부 사진 ${i + 1}`} />
            <button
              type="button"
              className="photo-remove"
              aria-label={`사진 ${i + 1} 삭제`}
              disabled={disabled}
              onClick={() => onChange(photos.filter((x) => x.key !== p.key))}
            >
              <CloseIcon width={14} height={14} />
            </button>
          </div>
        ))}
        {remaining > 0 && (
          <button
            type="button"
            className="photo-add"
            disabled={disabled || busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? <span className="spinner" aria-label="사진 처리 중" /> : <CameraIcon />}
            <span>
              {photos.length}/{LIMITS.maxPhotos}
            </span>
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => handleFiles(e.target.files)}
      />
      <p className="hint">사진 속 위치 정보(EXIF)는 자동으로 제거돼요.</p>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}
