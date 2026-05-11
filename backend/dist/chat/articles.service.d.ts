import { OnModuleInit } from '@nestjs/common';
export interface Article {
    number: number;
    title: string;
    text: string;
    source: string;
    sourceSlug: string;
}
export declare class ArticlesService implements OnModuleInit {
    private readonly logger;
    private articles;
    onModuleInit(): void;
    reload(): void;
    private parseFile;
    get(n: number, sourceSlug?: string): Article[];
    list(): Article[];
}
