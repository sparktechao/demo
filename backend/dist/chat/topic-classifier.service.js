"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TopicClassifierService = void 0;
const common_1 = require("@nestjs/common");
const TOPIC_PATTERNS = {
    bases: [
        /lei\s+de\s+bases/i,
        /protec[çc][ãa]o\s+social/i,
        /\bbases\s+da\s+protec/i,
    ],
    dp227: [
        /\binss\b/i,
        /seguran[çc]a\s+social/i,
        /contribui[çc][ãa]o(?:\s+social)?/i,
        /vincula[çc][ãa]o/i,
        /inscri[çc][ãa]o.*(?:inss|social)/i,
        /trabalhador.*conta\s+pr[óo]pria/i,
        /\b8\s*%/i,
        /\b11\s*%/i,
        /\b227\s*\/\s*18\b/i,
    ],
    dp299: [
        /pens[ãa]o\s+de\s+velhice/i,
        /\breforma\b/i,
        /aposentadoria/i,
        /idade.*(?:reforma|aposentadoria)/i,
        /60\s+anos/i,
        /carreira\s+contributiva/i,
        /profiss[ãa]o.*penos/i,
        /desgastante/i,
        /\b299\s*\/\s*20\b/i,
        /\bvelhice\b/i,
        /420\s+meses/i,
    ],
    dp151: [
        /pens[ãa]o\s+m[íi]nima/i,
        /pens[ãa]o\s+m[áa]xima/i,
        /limite.*pens[ãa]o/i,
        /pens[ãa]o\s+de\s+invalidez/i,
        /pens[ãa]o\s+de\s+sobreviv[êe]ncia/i,
        /sustentabilidade.*pens/i,
        /\b151\s*\/\s*24\b/i,
        /\b729\.?448/i,
        /pens[ãa]o.*70\.?000/i,
    ],
    acidentes: [
        /acidente.*trabalho/i,
        /\bacidente\b(?!\s*de\s+vi[aá]a[çc][ãa]o)/i,
        /doen[çc]a\s+profissional/i,
        /les[ãa]o/i,
        /incapacidade/i,
        /seguro.*trabalho/i,
        /seguro\s+obrigat[óo]rio/i,
        /\b53\s*\/\s*05\b/i,
    ],
    irt: [
        /\birt\b/i,
        /\bcirt\b/i,
        /imposto.*rendimento/i,
        /sal[áa]rio\s+l[íi]quido/i,
        /sal[áa]rio\s+bruto/i,
        /reten[çc][ãa]o(?:\s+na\s+fonte)?/i,
        /tabela.*(?:irt|imposto|sal[áa]rio)/i,
        /isen[çc][ãa]o.*(?:sal[áa]rio|irt|imposto)/i,
        /tributa[çc][ãa]o/i,
        /\b18\s*\/\s*14\b/i,
        /\b28\s*\/\s*20\b/i,
        /150\.?000(?:\s*kz|\s*kwanzas)?/i,
        /escal[ãa]o.*(?:irt|imposto)/i,
    ],
};
const BROAD_LABOR_PATTERN = /trabalho|trabalhador|empregad[ao]|empresa|patr[ãa]o|sal[áa]rio|contrato|despedi|demiss[ãa]o|f[ée]ria|hora\s+extra|jornada|nocturn|maternidad|paternidad|amament|baixa|doen[çc]a|indemniza|compensa[çc][ãa]o|aviso\s+pr[ée]vio|justa\s+causa|\binss\b|seguran[çc]a\s+social|contribui[çc][ãa]o|pens[ãa]o|reforma|aposentadoria|velhice|acidente|profissional|\birt\b|\bcirt\b|imposto|rendimento|l[íi]quido|bruto|reten[çc][ãa]o|recibo|abono|subs[íi]dio|\blei\b|artigo|decreto|\bc[óo]digo\b|\blgt\b|sindical|conven[çc][ãa]o\s+colectiva|seguro|protec[çc][ãa]o\s+social|sal[áa]rio\s+m[íi]nimo|l[ée]gal|laboral|cessa[çc][ãa]o|rescis[ãa]o|caducidade|filia[çc][ãa]o|s[óo]cio|inspec[çc][ãa]o\s+do\s+trabalho|ministerio.*trabalho|maptss/i;
let TopicClassifierService = class TopicClassifierService {
    getRelevantSlugs(text) {
        const slugs = new Set(['lgt']);
        for (const [slug, patterns] of Object.entries(TOPIC_PATTERNS)) {
            if (patterns.some((p) => p.test(text))) {
                slugs.add(slug);
            }
        }
        return Array.from(slugs).sort();
    }
    isLikelyOffTopic(text) {
        const trimmed = text.trim();
        if (trimmed.length === 0)
            return false;
        return !BROAD_LABOR_PATTERN.test(trimmed);
    }
};
exports.TopicClassifierService = TopicClassifierService;
exports.TopicClassifierService = TopicClassifierService = __decorate([
    (0, common_1.Injectable)()
], TopicClassifierService);
//# sourceMappingURL=topic-classifier.service.js.map