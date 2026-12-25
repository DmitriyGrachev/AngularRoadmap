import hljs from 'highlight.js/lib/core';
import css from 'highlight.js/lib/languages/css';
import diff from 'highlight.js/lib/languages/diff';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import scss from 'highlight.js/lib/languages/scss';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import { marked, Renderer, type Token, type Tokens } from 'marked';

export interface Heading { index: number; text: string; depth: number }
export type Block =
  | { kind: 'prose'; html: string }
  | { kind: 'code'; title: string; html: string; source: string; answer: boolean };

for (const [name, grammar] of Object.entries({ css, diff, java, javascript, json, scss, xml })) hljs.registerLanguage(name, grammar);
/** Angular keeps HTML and CSS inside TypeScript strings: they are coloured as HTML and CSS. */
hljs.registerLanguage('typescript', api => {
  const grammar = typescript(api);
  const inside = (begin: RegExp, subLanguage: string) => ({ begin, end: '', starts: { end: '`', contains: [api.BACKSLASH_ESCAPE], subLanguage } });
  grammar.contains.unshift(inside(/\btemplate: `/, 'xml'), inside(/\bstyles: `/, 'css'));
  return grammar;
});

/** First word of a fence → grammar and name shown to the reader. */
const languages: Record<string, { grammar?: string; title: string }> = {
  ts: { grammar: 'typescript', title: 'TypeScript' },
  js: { grammar: 'javascript', title: 'JavaScript' },
  html: { grammar: 'xml', title: 'HTML' },
  css: { grammar: 'css', title: 'CSS' },
  scss: { grammar: 'scss', title: 'SCSS' },
  json: { grammar: 'json', title: 'JSON' },
  java: { grammar: 'java', title: 'Java' },
  diff: { grammar: 'diff', title: 'Изменения' },
  powershell: { title: 'Терминал' },
};

/** A block that stands right under another one is what the code above it produces. */
function answerTitle(above: string, language: string): string | undefined {
  const [kind, mode, detail] = above.split(' ');
  if (mode === 'run') return kind === 'scss' ? 'Получится CSS' : 'Вывод';
  if (mode === 'emit') return 'Получится JavaScript';
  if (mode === 'errors' || detail === 'errors') return 'Ответ компилятора';
  if (mode === 'ng' && detail === 'render') return language === 'html' ? 'Разметка на странице' : 'Текст на странице';
  return kind === 'powershell' && language === 'text' ? 'Ответ в терминале' : undefined;
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function codeBlock({ text, lang = '' }: Tokens.Code, above?: string): Block {
  const language = lang.split(' ')[0], known = languages[language], answer = above === undefined ? undefined : answerTitle(above, language);
  return {
    kind: 'code', source: text, answer: !!answer || !known,
    title: answer ?? /\bfile=(\S+)/.exec(lang)?.[1] ?? known?.title ?? '',
    html: known?.grammar ? hljs.highlight(text, { language: known.grammar }).value : escape(text),
  };
}

/** Course Markdown as alternating prose and code. Images are resolved against `base`, the address of the file. */
export function lessonBlocks(markdown: string, base: string): { blocks: Block[]; headings: Heading[] } {
  const body = markdown.replace(/^# [^\n]*\n/, '').replace(/^<a id="criteria"><\/a>\r?$/gm, '');
  const headings: Heading[] = [], blocks: Block[] = [], renderer = new Renderer();
  const image = renderer.image.bind(renderer);
  renderer.image = token => image({ ...token, href: new URL(token.href, base).href });
  renderer.heading = ({ tokens, depth, text }) => {
    headings.push({ index: headings.length, text: text.replace(/[`*_]/g, '').replace(/<[^>]*>/g, ''), depth });
    return `<h${depth}>${marked.parseInline(tokens.map(token => token.raw).join(''))}</h${depth}>`;
  };
  let prose: Token[] = [], above: string | undefined;
  const flush = () => { if (prose.length) blocks.push({ kind: 'prose', html: marked.parser(prose, { renderer }) }); prose = []; };
  for (const token of marked.lexer(body, { gfm: true })) {
    if (token.type === 'space') continue;
    if (token.type === 'code') { flush(); blocks.push(codeBlock(token as Tokens.Code, above)); above = (token as Tokens.Code).lang ?? ''; }
    else { prose.push(token); above = undefined; }
  }
  flush();
  return { blocks, headings };
}
