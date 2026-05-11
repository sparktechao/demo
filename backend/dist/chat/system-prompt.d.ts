export interface SourceInfo {
    name: string;
    size: number;
}
export declare function clearFileContentCache(): void;
export declare function listSources(): SourceInfo[];
export declare function buildSystemPrompt(includeSlugs?: Set<string>): string;
export declare const REFUSAL_TEXT = "Sou o Mestre Ndaka, especialista em legisla\u00E7\u00E3o laboral, seguran\u00E7a social e IRT em Angola. Essa pergunta foge da minha \u00E1rea. Posso ajudar com alguma d\u00FAvida nessa mat\u00E9ria?";
