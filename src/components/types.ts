export type Area = {slug: string; title: string; summary: string};
export type Step = {title: string; href: string; where: string};
export type Role = {id: string; label: string; path: Step[]};
export type SiteData = {areas: Area[]; roles: Role[]};
