import { spawnSync } from 'node:child_process';
const file = 'C:\\Users\\user\\Downloads\\study\\trabalho eng. software.docx';
const { stdout, status, stderr } = spawnSync('tar', ['-xOf', file, 'word/document.xml'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
if (status) throw new Error(stderr);
const xml = stdout;
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
for (const p of xml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)) {
  const text = [...p[1].matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)].map(m => decode(m[1])).join('');
  if (text.trim()) console.log(text);
}
