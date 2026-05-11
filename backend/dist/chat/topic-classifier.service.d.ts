export type LawSlug = 'lgt' | 'bases' | 'dp227' | 'dp299' | 'dp151' | 'acidentes' | 'irt';
export declare class TopicClassifierService {
    getRelevantSlugs(text: string): LawSlug[];
    isLikelyOffTopic(text: string): boolean;
}
