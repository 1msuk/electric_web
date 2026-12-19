/**
 * 클라이언트 측 이미지 압축기.
 *
 * 왜 클라이언트에서 압축하는가?
 *  1) Firebase Storage 는 신규 프로젝트에서 유료(Blaze) 요금제가 필요하므로,
 *     무료(Spark) 요금제에서도 동작하도록 JPEG Data URL 을 Firestore 문서에 저장한다.
 *  2) Canvas 로 다시 인코딩하면 EXIF(촬영 위치 GPS 등) 메타데이터가 제거되어
 *     공개 게시판에 사진을 올릴 때 개인정보 노출을 막을 수 있다.
 *
 * 크기 제한은 firestore.rules 의 isJpegDataUrl(maxLen) 과 맞춰야 한다.
 */

export const PHOTO_MAX_CHARS = 280_000; // 규칙 상한 300,000 보다 여유 있게
export const THUMB_MAX_CHARS = 55_000; // 규칙 상한 60,000
const MAX_SOURCE_BYTES = 20 * 1024 * 1024; // 원본 20MB 초과 파일은 거부

export class ImageProcessingError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ImageProcessingError';
  }
}

/** 파일을 디코딩해 그릴 수 있는 이미지 소스로 만든다. (EXIF 회전 반영) */
async function decode(file) {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      /* 일부 브라우저는 옵션 미지원 → 아래 <img> 방식으로 폴백 */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function render(source, maxEdge, quality) {
  const w = source.width;
  const h = source.height;
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  // 투명 PNG 가 검게 변하지 않도록 흰 배경을 먼저 칠한다.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * 목표 문자열 길이 이하가 될 때까지 품질 → 해상도 순으로 단계적으로 낮춘다.
 * 최악의 경우 반복 횟수는 상수(≈ 품질 4단계 × 해상도 5단계)라 O(1) 회 인코딩.
 */
function encodeWithin(source, { maxEdge, maxChars }) {
  let edge = maxEdge;
  for (let round = 0; round < 5; round += 1) {
    for (const q of [0.82, 0.72, 0.6, 0.5]) {
      const dataUrl = render(source, edge, q);
      if (dataUrl.length <= maxChars) return dataUrl;
    }
    edge = Math.round(edge * 0.75);
  }
  throw new ImageProcessingError('사진 용량을 충분히 줄이지 못했습니다. 다른 사진을 선택해 주세요.');
}

/**
 * @param {File} file
 * @returns {Promise<{ full: string, thumb: string }>} JPEG Data URL 쌍
 */
export async function compressImage(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new ImageProcessingError('이미지 파일만 올릴 수 있습니다.');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new ImageProcessingError('20MB 이하의 사진만 올릴 수 있습니다.');
  }

  let source;
  try {
    source = await decode(file);
  } catch {
    // iPhone HEIC 등 브라우저가 해석하지 못하는 포맷
    throw new ImageProcessingError('이 형식의 사진은 열 수 없습니다. JPG 또는 PNG로 올려 주세요.');
  }

  try {
    const full = encodeWithin(source, { maxEdge: 1280, maxChars: PHOTO_MAX_CHARS });
    const thumb = encodeWithin(source, { maxEdge: 480, maxChars: THUMB_MAX_CHARS });
    return { full, thumb };
  } finally {
    if (typeof source.close === 'function') source.close(); // ImageBitmap 메모리 해제
  }
}
