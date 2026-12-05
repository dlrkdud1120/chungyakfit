/**
 * 발표 대본(md)을 공유용 HTML로 바꾸기
 *   node scripts/script-html.mjs
 * docs/presentation-final-demo.md    → public/presentation/demo.html
 * docs/presentation-final-process.md → public/presentation/process.html
 * 대본을 고친 뒤 다시 실행하면 됩니다. (대본에 쓰는 문법만 지원: 제목, 인용, 표, 번호 목록, 구분선, 굵게, 코드, [화면 동작])
 */

import fs from "node:fs";

const PAGES = [
  { src: "docs/presentation-final-demo.md", out: "public/presentation/demo.html", nav: "시연 대본" },
  { src: "docs/presentation-final-process.md", out: "public/presentation/process.html", nav: "제작 과정 대본" },
];
const NAV = [
  { href: "/presentation/index.html", label: "발표 자료" },
  { href: "/presentation/demo.html", label: "시연 대본" },
  { href: "/presentation/process.html", label: "제작 과정 대본" },
];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inline(raw) {
  // 코드 조각을 먼저 빼 두고 나머지를 바꾼 뒤 되돌림
  const codes = [];
  let s = esc(raw).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(https?:\/\/[^\s<·)]+)/g, '<a href="$1">$1</a>');
  s = s.replace(/\[([^\]]+)\]/g, '<span class="cue">[$1]</span>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
}

function convert(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let title = "";
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const h = line.match(/^(#{1,3}) (.*)$/);
    if (h) {
      if (h[1] === "#") title = h[2];
      out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
      i++;
      continue;
    }
    if (/^---+$/.test(line)) {
      out.push("<hr>");
      i++;
      continue;
    }
    if (line.startsWith(">")) {
      const block = [];
      while (i < lines.length && lines[i].startsWith(">")) block.push(lines[i++].replace(/^>\s?/, ""));
      out.push(`<blockquote>${block.map(inline).join("<br>")}</blockquote>`);
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const [head, , ...body] = rows;
      out.push(
        `<div class="table"><table><thead><tr>${cells(head).map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>` +
          body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("") +
          "</tbody></table></div>",
      );
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) items.push(lines[i++].replace(/^\d+\. /, ""));
      out.push(`<ol>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</ol>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,3} |>|\||---+$|\d+\. )/.test(lines[i])) para.push(lines[i++]);
    // 대사(따옴표로 시작)는 따로 강조
    const cls = para[0].startsWith('"') ? ' class="line"' : "";
    out.push(`<p${cls}>${para.map(inline).join("<br>")}</p>`);
  }
  return { title, body: out.join("\n") };
}

function page({ title, body }, current) {
  const nav = NAV.map((n) => (n.label === current ? `<b>${n.label}</b>` : `<a href="${n.href}">${n.label}</a>`)).join(" · ");
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<style>
  body { margin: 0; background: #fff; color: #1f2523; font: 16px/1.75 -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif; word-break: keep-all; }
  main { max-width: 880px; margin: 0 auto; padding: 24px 16px 64px; }
  nav { font-size: 14px; color: #6b7471; border-bottom: 1px solid #e4e8e6; padding-bottom: 12px; }
  nav b { color: #1F4E46; }
  a { color: #1F4E46; }
  h1 { color: #1F4E46; font-size: 26px; line-height: 1.35; margin: 24px 0 16px; }
  h2 { color: #1F4E46; font-size: 20px; margin: 36px 0 12px; padding-bottom: 8px; border-bottom: 2px solid #1F4E46; }
  h3 { font-size: 17px; margin: 28px 0 8px; }
  hr { border: 0; border-top: 1px solid #e4e8e6; margin: 32px 0; }
  blockquote { margin: 12px 0; padding: 8px 14px; border-left: 3px solid #F4A53F; background: #fdf6ec; color: #4a524f; font-size: 15px; }
  p { margin: 10px 0; }
  p.line { padding-left: 14px; border-left: 3px solid #1F4E46; }
  .cue { color: #b06d12; font-size: 0.92em; }
  strong { color: #1F4E46; }
  code { background: #f1f4f3; padding: 1px 5px; border-radius: 4px; font-size: 0.9em; }
  .table { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 15px; margin: 8px 0; }
  th, td { text-align: left; vertical-align: top; padding: 8px 10px; border-bottom: 1px solid #e4e8e6; }
  th { color: #6b7471; font-weight: 600; border-bottom: 1px solid #1F4E46; }
  ol { padding-left: 22px; }
  @media print { nav { display: none; } main { max-width: none; } }
</style>
</head>
<body>
<main>
<nav>${nav}</nav>
${body}
</main>
</body>
</html>
`;
}

for (const p of PAGES) {
  const html = page(convert(fs.readFileSync(p.src, "utf8")), p.nav);
  fs.writeFileSync(p.out, html);
  console.log(`${p.src} → ${p.out}`);
}
