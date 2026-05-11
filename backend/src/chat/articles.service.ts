import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';

export interface Article {
  number: number;
  title: string;
  text: string;
  source: string;
  sourceSlug: string;
}

const KNOWLEDGE_DIR = join(process.cwd(), 'knowledge');
const ARTICLE_REGEX =
  /\*\*Artigo\s+(\d+)\.º\s*\(([^)]+)\)\*\*\n([\s\S]+?)(?=\n\*\*Artigo|\n##\s|\n---|\Z)/g;

interface FileMeta {
  label: string;
  slug: string;
}

const FILE_META: Record<string, FileMeta> = {
  'lei-geral-do-trabalho.md': {
    label: 'Lei Geral do Trabalho (Lei 12/23)',
    slug: 'lgt',
  },
  'lei-7-04-bases-proteccao-social.md': {
    label: 'Lei de Bases da Protecção Social (Lei 7/04)',
    slug: 'bases',
  },
  'lei-proteccao-social.md': {
    label: 'Decreto Presidencial n.º 227/18 — Vinculação INSS',
    slug: 'dp227',
  },
  'dp-299-20-velhice.md': {
    label: 'Decreto Presidencial n.º 299/20 — Protecção Social na Velhice',
    slug: 'dp299',
  },
  'dp-151-24-pensoes.md': {
    label: 'Decreto Presidencial n.º 151/24 — Pensões',
    slug: 'dp151',
  },
  'lei-acidentes-trabalho.md': {
    label: 'Decreto n.º 53/05 — Acidentes de Trabalho',
    slug: 'acidentes',
  },
  'lei-irt.md': {
    label: 'Código do IRT (Lei 18/14, com alterações)',
    slug: 'irt',
  },
};

@Injectable()
export class ArticlesService implements OnModuleInit {
  private readonly logger = new Logger(ArticlesService.name);
  private articles: Article[] = [];

  onModuleInit(): void {
    this.reload();
  }

  reload(): void {
    this.articles = [];
    if (!existsSync(KNOWLEDGE_DIR)) return;

    const files = readdirSync(KNOWLEDGE_DIR).filter((f) =>
      /\.(md|txt)$/i.test(f),
    );
    for (const file of files) {
      const content = readFileSync(join(KNOWLEDGE_DIR, file), 'utf-8');
      this.parseFile(content, file);
    }
    this.logger.log(`Indexed ${this.articles.length} articles across ${files.length} files`);
  }

  private parseFile(content: string, file: string): void {
    let match: RegExpExecArray | null;
    const regex = new RegExp(ARTICLE_REGEX);
    const meta = FILE_META[file] ?? { label: file, slug: file };
    while ((match = regex.exec(content)) !== null) {
      const number = parseInt(match[1], 10);
      const title = match[2].trim();
      const text = match[3].trim();
      this.articles.push({
        number,
        title,
        text,
        source: meta.label,
        sourceSlug: meta.slug,
      });
    }
  }

  get(n: number, sourceSlug?: string): Article[] {
    let matches = this.articles.filter((a) => a.number === n);
    if (matches.length === 0) {
      throw new NotFoundException(`Artigo ${n}.º não encontrado`);
    }
    if (sourceSlug) {
      const filtered = matches.filter((a) => a.sourceSlug === sourceSlug);
      if (filtered.length > 0) matches = filtered;
    }
    return matches;
  }

  list(): Article[] {
    return [...this.articles].sort((a, b) => {
      const cmp = a.source.localeCompare(b.source);
      return cmp !== 0 ? cmp : a.number - b.number;
    });
  }
}
