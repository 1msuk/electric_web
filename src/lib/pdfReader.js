/**
 * 업체 도면 PDF 읽기.
 *
 * Storage(유료) 없이 Firestore 비공개 문서에 Data URL 로 저장하므로
 * - 원본 600KB 이하 (Base64 ≈ 800KB → 문서 1MiB 한도 + 규칙 상한 900,000자 이내)
 * - 확장자/MIME 만 믿지 않고 파일 앞 5바이트가 "%PDF-" 인지 매직 넘버로 확인한다.
 */
import { LIMITS } from './validators.js';

export class PdfError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PdfError';
  }
}

const readAs = (file, method) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new PdfError('파일을 읽지 못했습니다.'));
    reader[method](file);
  });

/**
 * @param {File} file
 * @returns {Promise<{ name: string, size: number, dataUrl: string }>}
 */
export async function readPdf(file) {
  if (!file) throw new PdfError('파일을 선택해 주세요.');
  if (file.size > LIMITS.maxPdfBytes) {
    throw new PdfError(`도면 PDF는 ${Math.round(LIMITS.maxPdfBytes / 1024)}KB 이하만 올릴 수 있어요. 용량이 크면 메일로 따로 보내 주세요.`);
  }
  const head = new Uint8Array(await readAs(file.slice(0, 5), 'readAsArrayBuffer'));
  const magic = String.fromCharCode(...head);
  if (magic !== '%PDF-') throw new PdfError('PDF 파일만 올릴 수 있어요.');

  const raw = await readAs(file, 'readAsDataURL');
  // 브라우저마다 MIME 이 비어 있거나 다를 수 있어 규칙이 기대하는 접두사로 통일
  const base64 = String(raw).slice(String(raw).indexOf(',') + 1);
  const name = file.name.replace(/[^\w.\-가-힣 ()]/g, '_').slice(-80) || 'drawing.pdf';
  return { name, size: file.size, dataUrl: `data:application/pdf;base64,${base64}` };
}

/** 관리자/작성자 다운로드: Data URL → Blob URL 로 변환해 새 창 차단(data: 내비게이션) 문제를 피한다 */
export function downloadDataUrl(dataUrl, name) {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name || 'drawing.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
