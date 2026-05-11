"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var ArticlesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ArticlesService = void 0;
const common_1 = require("@nestjs/common");
const fs_1 = require("fs");
const path_1 = require("path");
const KNOWLEDGE_DIR = (0, path_1.join)(process.cwd(), 'knowledge');
const ARTICLE_REGEX = /\*\*Artigo\s+(\d+)\.º\s*\(([^)]+)\)\*\*\n([\s\S]+?)(?=\n\*\*Artigo|\n##\s|\n---|\Z)/g;
const FILE_META = {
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
let ArticlesService = ArticlesService_1 = class ArticlesService {
    logger = new common_1.Logger(ArticlesService_1.name);
    articles = [];
    onModuleInit() {
        this.reload();
    }
    reload() {
        this.articles = [];
        if (!(0, fs_1.existsSync)(KNOWLEDGE_DIR))
            return;
        const files = (0, fs_1.readdirSync)(KNOWLEDGE_DIR).filter((f) => /\.(md|txt)$/i.test(f));
        for (const file of files) {
            const content = (0, fs_1.readFileSync)((0, path_1.join)(KNOWLEDGE_DIR, file), 'utf-8');
            this.parseFile(content, file);
        }
        this.logger.log(`Indexed ${this.articles.length} articles across ${files.length} files`);
    }
    parseFile(content, file) {
        let match;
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
    get(n, sourceSlug) {
        let matches = this.articles.filter((a) => a.number === n);
        if (matches.length === 0) {
            throw new common_1.NotFoundException(`Artigo ${n}.º não encontrado`);
        }
        if (sourceSlug) {
            const filtered = matches.filter((a) => a.sourceSlug === sourceSlug);
            if (filtered.length > 0)
                matches = filtered;
        }
        return matches;
    }
    list() {
        return [...this.articles].sort((a, b) => {
            const cmp = a.source.localeCompare(b.source);
            return cmp !== 0 ? cmp : a.number - b.number;
        });
    }
};
exports.ArticlesService = ArticlesService;
exports.ArticlesService = ArticlesService = ArticlesService_1 = __decorate([
    (0, common_1.Injectable)()
], ArticlesService);
//# sourceMappingURL=articles.service.js.map