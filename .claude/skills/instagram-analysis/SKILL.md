---
name: instagram-analysis
description: Analisa perfis, conteúdo e métricas do Instagram. Use quando o usuário pedir para analisar uma conta do Instagram, auditar um perfil, avaliar engajamento, revisar estratégia de conteúdo/hashtags, comparar concorrentes ou interpretar dados exportados do Instagram Insights. Aceita um @usuário público, dados colados pelo usuário ou um CSV/JSON de export do Insights.
---

# Análise de Instagram

Skill para auditar perfis e conteúdo do Instagram e entregar um relatório acionável:
diagnóstico do perfil, desempenho de conteúdo, engajamento e recomendações.

## Como decidir a fonte de dados

O Instagram **não tem API pública aberta** para perfis de terceiros. Antes de
analisar, identifique qual fonte está disponível, nesta ordem de preferência:

1. **Export do Instagram Insights / Meta Business Suite** (CSV/JSON) — fonte mais
   rica e confiável (alcance, impressões, salvamentos, dados demográficos).
2. **Dados colados pelo usuário** — print, tabela, ou lista de posts com
   curtidas/comentários. Confiável, mas costuma faltar alcance/impressões.
3. **Perfil público via web** — quando só há o `@usuário`. Use `WebFetch` na URL
   pública (`https://www.instagram.com/<usuario>/`). **Limitações reais:** o
   Instagram bloqueia/limita scraping, exige login para a maior parte do feed e
   retorna HTML dinâmico. Frequentemente só dá para extrair bio, contagem de
   seguidores e poucos posts. **Não invente dados** — se não conseguir buscar,
   diga isso e peça que o usuário cole os dados ou exporte do Insights.

Nunca acesse contas privadas nem tente burlar login/autenticação. Trabalhe apenas
com dados públicos ou que o próprio usuário forneça.

## Fluxo de trabalho

1. **Definir objetivo e fonte.** Pergunte (ou infira) o objetivo: auditoria geral,
   crescimento, engajamento, estratégia de conteúdo, ou benchmarking de
   concorrentes. Confirme a fonte de dados disponível (ver acima).
2. **Coletar/normalizar os dados.** Reúna: nome/@, nº de seguidores e seguindo,
   nº de posts, bio, e por post: tipo (foto/carrossel/reel), data, curtidas,
   comentários, salvamentos e alcance (quando houver).
3. **Calcular métricas.** Use `scripts/engagement.py` para os números (ver abaixo).
   Não calcule taxas de cabeça em datasets grandes.
4. **Interpretar com benchmarks.** Compare com `references/benchmarks.md` por
   tamanho de conta e setor.
5. **Entregar o relatório** no formato da seção "Saída".

## Métricas principais

- **Taxa de engajamento por seguidor** = (curtidas + comentários) / seguidores × 100
- **Taxa de engajamento por alcance** = (curtidas + comentários + salvamentos) / alcance × 100 (preferível quando há alcance)
- **Cadência de publicação** = posts por semana
- **Mix de formatos** = % de reels / carrosséis / fotos únicas
- **Top posts** = melhores e piores por engajamento, com hipótese do porquê
- **Análise de hashtags** = quais aparecem nos posts de melhor desempenho
- **Melhores horários/dias** = quando há data/hora por post

## Script auxiliar

`scripts/engagement.py` recebe um CSV ou JSON com as colunas
`type,date,likes,comments[,saves,reach]` e imprime as métricas agregadas.

```bash
python3 .claude/skills/instagram-analysis/scripts/engagement.py dados.csv --followers 12000
```

Se o usuário colar os dados, salve-os em um arquivo temporário no scratchpad e
rode o script sobre ele.

## Saída (formato do relatório)

Entregue em markdown, em português, conciso e acionável:

1. **Resumo executivo** — 3-5 bullets com o veredito principal.
2. **Perfil** — bio, posicionamento, CTA, link, coerência visual.
3. **Métricas** — tabela com engajamento, cadência, mix de formatos vs. benchmark.
4. **Conteúdo** — o que funciona, o que não funciona, top/bottom posts.
5. **Recomendações** — lista priorizada (Alto/Médio/Baixo impacto), específicas e
   executáveis (não genéricas como "poste mais").
6. **Ressalvas** — o que não pôde ser medido e por quê (ex.: sem dados de alcance).

Sempre seja transparente sobre as limitações dos dados. Não apresente estimativas
como fatos.
