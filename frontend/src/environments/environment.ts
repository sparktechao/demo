export const environment = {
  apiUrl: 'http://localhost:3000',
  /** Taxa de conversão usada para apresentar custos em Kwanzas. Ajustar conforme necessário. */
  kzPerUsd: 1650,
  /** Crédito inicial (Kz) atribuído a cada utilizador novo no plano gratuito. */
  initialCreditKz: 1000,
  /** Chave de localStorage onde se persiste o crédito remanescente do utilizador. */
  creditStorageKey: 'mestreNdaka.creditKz',
};
