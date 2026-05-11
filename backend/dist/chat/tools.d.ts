import Anthropic from '@anthropic-ai/sdk';
export declare const tools: Anthropic.Tool[];
export interface ToolResult {
    resultado: string;
    detalhes: Record<string, number | string>;
    fundamento: string;
}
export declare function executeTool(name: string, input: Record<string, unknown>): ToolResult;
