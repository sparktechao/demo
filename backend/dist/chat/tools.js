"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tools = void 0;
exports.executeTool = executeTool;
exports.tools = [
    {
        name: 'calc_indemnizacao_despedimento',
        description: 'Calcula a indemnização por despedimento sem justa causa ou por causas objectivas, com base no Artigo 64.º e 65.º da LGT. Retorna o número de meses e valor total. Usa quando o usuário pergunta valor de indemnização ou compensação por despedimento.',
        input_schema: {
            type: 'object',
            properties: {
                salario_mensal: {
                    type: 'number',
                    description: 'Salário mensal do trabalhador em Kwanzas',
                },
                anos_antiguidade: {
                    type: 'number',
                    description: 'Anos completos de antiguidade na empresa (use decimais para anos parciais, ex: 7.5)',
                },
            },
            required: ['salario_mensal', 'anos_antiguidade'],
        },
    },
    {
        name: 'calc_ferias_proporcionais',
        description: 'Calcula férias proporcionais no ano de admissão ou de cessação, com base no Artigo 35.º da LGT (2 dias úteis por mês completo de serviço). Usa quando o usuário pergunta dias de férias proporcionais.',
        input_schema: {
            type: 'object',
            properties: {
                meses_completos: {
                    type: 'number',
                    description: 'Meses completos de serviço no ano',
                },
            },
            required: ['meses_completos'],
        },
    },
    {
        name: 'calc_subsidio_natal_proporcional',
        description: 'Calcula o subsídio de Natal proporcional ao tempo de serviço no ano, com base no Artigo 42.º da LGT. Usa quando o trabalhador foi admitido durante o ano e quer saber o subsídio.',
        input_schema: {
            type: 'object',
            properties: {
                salario_mensal: {
                    type: 'number',
                    description: 'Salário mensal em Kwanzas',
                },
                meses_completos: {
                    type: 'number',
                    description: 'Meses completos de serviço no ano',
                },
            },
            required: ['salario_mensal', 'meses_completos'],
        },
    },
    {
        name: 'calc_horas_extras',
        description: 'Calcula remuneração de trabalho suplementar com os acréscimos do Artigo 33.º da LGT (50% nas duas primeiras horas diárias, 75% nas seguintes, 100% em descanso/feriado). Usa quando o usuário pergunta valor de horas extras.',
        input_schema: {
            type: 'object',
            properties: {
                salario_mensal: {
                    type: 'number',
                    description: 'Salário mensal em Kwanzas',
                },
                horas_dias_normais: {
                    type: 'number',
                    description: 'Horas extras em dias normais de trabalho',
                },
                horas_descanso_feriado: {
                    type: 'number',
                    description: 'Horas extras em dias de descanso semanal ou feriado (acréscimo 100%)',
                },
            },
            required: ['salario_mensal'],
        },
    },
    {
        name: 'calc_aviso_previo',
        description: 'Determina o prazo de aviso prévio aplicável (Artigos 61.º e 62.º da LGT) e a indemnização por incumprimento, em função da antiguidade e de quem rescinde.',
        input_schema: {
            type: 'object',
            properties: {
                anos_antiguidade: {
                    type: 'number',
                    description: 'Anos completos de antiguidade',
                },
                rescindido_por: {
                    type: 'string',
                    enum: ['trabalhador', 'empregador'],
                    description: 'Quem está a rescindir: o trabalhador (denúncia) ou o empregador (despedimento por causas objectivas)',
                },
                salario_mensal: {
                    type: 'number',
                    description: 'Salário mensal em Kwanzas (opcional, para calcular indemnização por incumprimento)',
                },
            },
            required: ['anos_antiguidade', 'rescindido_por'],
        },
        cache_control: { type: 'ephemeral' },
    },
];
const HORAS_MES = 220;
function executeTool(name, input) {
    switch (name) {
        case 'calc_indemnizacao_despedimento': {
            const i = input;
            const meses = Math.max(3, i.anos_antiguidade);
            const valor = meses * i.salario_mensal;
            return {
                resultado: `${formatKz(valor)} (≈ ${meses.toFixed(1)} meses de salário)`,
                detalhes: {
                    'Salário mensal': formatKz(i.salario_mensal),
                    'Anos de antiguidade': i.anos_antiguidade,
                    'Meses de salário': `${meses.toFixed(1)} (mínimo 3, ou 1 por ano)`,
                    'Valor total': formatKz(valor),
                },
                fundamento: 'Lei Geral do Trabalho (Lei 12/23) — verificar artigo aplicável conforme tipo de despedimento. Valor indicativo.',
            };
        }
        case 'calc_ferias_proporcionais': {
            const i = input;
            const dias = Math.floor(i.meses_completos * 2);
            return {
                resultado: `${dias} dias úteis de férias`,
                detalhes: {
                    'Meses completos': i.meses_completos,
                    Cálculo: `${i.meses_completos} × 2 dias`,
                    'Dias devidos': dias,
                },
                fundamento: 'Lei Geral do Trabalho (Lei 12/23) — regime de férias. Valor indicativo.',
            };
        }
        case 'calc_subsidio_natal_proporcional': {
            const i = input;
            const valor = (i.salario_mensal * i.meses_completos) / 12;
            return {
                resultado: formatKz(valor),
                detalhes: {
                    'Salário mensal': formatKz(i.salario_mensal),
                    'Meses completos': i.meses_completos,
                    Cálculo: `(${formatKz(i.salario_mensal)} × ${i.meses_completos}) ÷ 12`,
                    'Valor proporcional': formatKz(valor),
                },
                fundamento: 'Lei Geral do Trabalho (Lei 12/23) — subsídio de Natal proporcional. Valor indicativo.',
            };
        }
        case 'calc_horas_extras': {
            const i = input;
            const salarioHora = i.salario_mensal / HORAS_MES;
            const dias = i.horas_dias_normais ?? 0;
            const desc = i.horas_descanso_feriado ?? 0;
            const primeiras2 = Math.min(dias, 2);
            const acima2 = Math.max(0, dias - 2);
            const valorDias = primeiras2 * salarioHora * 1.5 + acima2 * salarioHora * 1.75;
            const valorDesc = desc * salarioHora * 2.0;
            const total = valorDias + valorDesc;
            return {
                resultado: formatKz(total),
                detalhes: {
                    'Salário/hora': formatKz(salarioHora),
                    [`${primeiras2}h em dia normal (×1,5)`]: formatKz(primeiras2 * salarioHora * 1.5),
                    [`${acima2}h em dia normal (×1,75)`]: formatKz(acima2 * salarioHora * 1.75),
                    [`${desc}h em descanso/feriado (×2,0)`]: formatKz(valorDesc),
                    Total: formatKz(total),
                },
                fundamento: 'Lei Geral do Trabalho (Lei 12/23) — trabalho suplementar. Taxas indicativas; convenções colectivas podem aplicar valores diferentes.',
            };
        }
        case 'calc_aviso_previo': {
            const i = input;
            let dias;
            if (i.rescindido_por === 'trabalhador') {
                dias = i.anos_antiguidade <= 5 ? 30 : 60;
            }
            else {
                if (i.anos_antiguidade <= 1)
                    dias = 30;
                else if (i.anos_antiguidade <= 5)
                    dias = 60;
                else
                    dias = 90;
            }
            const detalhes = {
                'Quem rescinde': i.rescindido_por,
                'Anos de antiguidade': i.anos_antiguidade,
                'Aviso prévio devido': `${dias} dias`,
            };
            if (i.salario_mensal !== undefined) {
                const indem = (i.salario_mensal * dias) / 30;
                detalhes['Indemnização se incumprir'] = formatKz(indem);
            }
            return {
                resultado: `${dias} dias de aviso prévio`,
                detalhes,
                fundamento: 'Lei Geral do Trabalho (Lei 12/23) — aviso prévio. Valor indicativo.',
            };
        }
        default:
            throw new Error(`Tool desconhecida: ${name}`);
    }
}
function formatKz(value) {
    return new Intl.NumberFormat('pt-PT', {
        style: 'currency',
        currency: 'AOA',
        maximumFractionDigits: 0,
    }).format(value);
}
//# sourceMappingURL=tools.js.map