// 実験説明書（オンライン実験用）。~/Documents/修士研究/動画評価実験本調査/実験説明書.pdf（2026-12-20）の
// 各ページを画像にしたもの（consent/page1〜4.png、200dpi。余白とページ番号を切った）。PDF は consent/explanation.pdf。
// 説明書が変わったら、PDF を差し替えて画像を作り直す（PyMuPDF。文字のある範囲を切り出して get_pixmap(dpi=200)）。
const CONSENT_PAGES = ["consent/page1.png", "consent/page2.png", "consent/page3.png", "consent/page4.png"];
const CONSENT_HTML = CONSENT_PAGES
  .map((src, i) => `<a href="${src}?v=20261220e" target="_blank" rel="noopener"><img src="${src}?v=20261220e" alt="実験説明書 ${i + 1}ページ目" class="consent-page"></a>`)
  .join("");
