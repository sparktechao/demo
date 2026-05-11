export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}
export interface Session {
    id: string;
    createdAt: Date;
    messages: ChatMessage[];
}
export declare class SessionsService {
    private readonly sessions;
    create(): Session;
    get(id: string): Session;
    list(): Session[];
    appendMessage(id: string, message: ChatMessage): void;
    delete(id: string): void;
    private truncateHistory;
}
