/** Koordinatlar PDF noktası (1/72 inç), başlangıç sol üst köşe. */
export interface Box { x: number; y: number; w: number; h: number }
export interface Word { text: string; box: Box }
export interface Line { text: string; box: Box; words: Word[] }

/** 0.5 pt çözünürlüklü "mürekkep" ızgarası: 0 boş, 2 koyu içerik, 64+ soluk içerik (alt 6 bit renk kodu). */
export interface InkGrid { cols: number; rows: number; data: Uint8Array }

export interface PageData {
  no: number;
  width: number;
  height: number;
  words: Word[];
  ink: InkGrid;
  source: "metin" | "ocr" | "yok";
  /** Taranmış sayfanın yazıları okunamadı */
  ocrFailed?: boolean;
}

export interface Region extends Box { page: number }
export interface DetectedOption { label: string; text: string }

export interface DetectedQuestion {
  order: number;
  number: number;
  /** Aynı belgede numara baştan başlıyorsa kaçıncı test olduğu (0'dan). */
  test: number;
  regions: Region[];
  /** Ortak metin/şekil ("7 ve 8. soruları ...") bölgeleri. */
  sharedRegions: Region[];
  text: string;
  options: DetectedOption[];
  answer: string | null;
  cropConfidence: number;
  textConfidence: number;
  warnings: string[];
}

export interface DetectionResult {
  questions: DetectedQuestion[];
  warnings: string[];
  columns: number;
  answerKeyFound: boolean;
}
