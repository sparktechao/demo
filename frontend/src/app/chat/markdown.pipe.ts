import { Pipe, PipeTransform, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({
  breaks: true,
  gfm: true,
});

const ARTICLE_REF_REGEX = /(\bArtigos?\s+(\d+)\.?[º°])(?=([^<]{0,150}))/g;

function detectSource(context: string): string | null {
  const c = context.toLowerCase();
  if (
    /\blgt\b/.test(c) ||
    /\blei\s+geral\s+do\s+trabalho\b/.test(c) ||
    /\blei\s+(?:n\.?\s*º?\s*)?12\s*\/\s*23\b/.test(c)
  )
    return 'lgt';
  if (
    /\bcirt\b/.test(c) ||
    /\bcódigo\s+(?:do\s+)?irt\b/.test(c) ||
    /\blei\s+(?:n\.?\s*º?\s*)?18\s*\/\s*14\b/.test(c) ||
    /\blei\s+(?:n\.?\s*º?\s*)?28\s*\/\s*20\b/.test(c)
  )
    return 'irt';
  if (
    /\blei\s+(?:n\.?\s*º?\s*)?7\s*\/\s*04\b/.test(c) ||
    /\bbases\s+da\s+protec/.test(c)
  )
    return 'bases';
  if (/\b(?:decreto\s+presidencial\s+)?(?:n\.?\s*º?\s*)?227\s*\/\s*18\b/.test(c))
    return 'dp227';
  if (/\b(?:decreto\s+presidencial\s+)?(?:n\.?\s*º?\s*)?151\s*\/\s*24\b/.test(c))
    return 'dp151';
  if (/\b(?:decreto\s+presidencial\s+)?(?:n\.?\s*º?\s*)?299\s*\/\s*20\b/.test(c))
    return 'dp299';
  if (
    /\b(?:decreto\s+)?(?:n\.?\s*º?\s*)?53\s*\/\s*05\b/.test(c) ||
    /acidentes\s+de\s+trabalho/.test(c)
  )
    return 'acidentes';
  return null;
}

@Pipe({ name: 'markdown', standalone: true, pure: true })
export class MarkdownPipe implements PipeTransform {
  private readonly sanitizer = inject(DomSanitizer);

  transform(value: string | null | undefined): SafeHtml {
    if (!value) return '';
    const rawHtml = marked.parse(value, { async: false }) as string;
    const withRefs = rawHtml.replace(
      ARTICLE_REF_REGEX,
      (_full, ref, n, context) => {
        const source = detectSource(context);
        const sourceAttr = source ? ` data-source="${source}"` : '';
        return `<button type="button" class="article-ref" data-article="${n}"${sourceAttr}>${ref}</button>`;
      },
    );
    const clean = DOMPurify.sanitize(withRefs, {
      ADD_ATTR: ['data-article', 'data-source', 'class', 'type'],
    });
    return this.sanitizer.bypassSecurityTrustHtml(clean);
  }
}
