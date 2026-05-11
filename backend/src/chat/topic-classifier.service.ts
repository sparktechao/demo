import { Injectable } from '@nestjs/common';

export type LawSlug =
  | 'lgt'
  | 'bases'
  | 'dp227'
  | 'dp299'
  | 'dp151'
  | 'acidentes'
  | 'irt';

const TOPIC_PATTERNS: Record<Exclude<LawSlug, 'lgt'>, RegExp[]> = {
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

const BROAD_LABOR_PATTERN =
  /trabalho|trabalhador|empregad[ao]|empresa|patr[ãa]o|sal[áa]rio|contrato|despedi|demiss[ãa]o|f[ée]ria|hora\s+extra|jornada|nocturn|maternidad|paternidad|amament|baixa|doen[çc]a|indemniza|compensa[çc][ãa]o|aviso\s+pr[ée]vio|justa\s+causa|\binss\b|seguran[çc]a\s+social|contribui[çc][ãa]o|pens[ãa]o|reforma|aposentadoria|velhice|acidente|profissional|\birt\b|\bcirt\b|imposto|rendimento|l[íi]quido|bruto|reten[çc][ãa]o|recibo|abono|subs[íi]dio|\blei\b|artigo|decreto|\bc[óo]digo\b|\blgt\b|sindical|conven[çc][ãa]o\s+colectiva|seguro|protec[çc][ãa]o\s+social|sal[áa]rio\s+m[íi]nimo|l[ée]gal|laboral|cessa[çc][ãa]o|rescis[ãa]o|caducidade|filia[çc][ãa]o|s[óo]cio|inspec[çc][ãa]o\s+do\s+trabalho|ministerio.*trabalho|maptss/i;

@Injectable()
export class TopicClassifierService {
  /**
   * Devolve os slugs das leis relevantes para o texto, sempre incluindo 'lgt'
   * como fallback (cobre a maior parte das perguntas de direito laboral).
   */
  getRelevantSlugs(text: string): LawSlug[] {
    const slugs = new Set<LawSlug>(['lgt']);
    for (const [slug, patterns] of Object.entries(TOPIC_PATTERNS) as [
      Exclude<LawSlug, 'lgt'>,
      RegExp[],
    ][]) {
      if (patterns.some((p) => p.test(text))) {
        slugs.add(slug);
      }
    }
    return Array.from(slugs).sort();
  }

  /**
   * Detecta perguntas claramente fora do âmbito (sem nenhum termo
   * relacionado com direito laboral, segurança social ou IRT).
   * Conservador: só dá true quando tem alta confiança.
   */
  isLikelyOffTopic(text: string): boolean {
    const trimmed = text.trim();
    if (trimmed.length === 0) return false;
    return !BROAD_LABOR_PATTERN.test(trimmed);
  }
}
