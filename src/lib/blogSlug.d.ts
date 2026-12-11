export interface BlogSlugCandidate {
  id: string;
  title: string;
}

export function isUuid(value: string | null | undefined): boolean;
export function transliterateDevanagariToRoman(input: string): string;
export function createBlogSlug(title: string | null | undefined, fallbackId?: string | null): string;
export function getBlogSlug<T extends BlogSlugCandidate>(post: T | null | undefined, allPosts?: T[] | null): string;
export function getBlogPath<T extends BlogSlugCandidate>(post: T | null | undefined, allPosts?: T[] | null): string;
export function findBlogBySlugOrId<T extends BlogSlugCandidate>(blogs: T[], slugOrId: string | null | undefined): T | null;
