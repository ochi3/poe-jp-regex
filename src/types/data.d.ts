declare const mapModList: Record<string, ModDefinition>;
interface GameSiteConfig {
    league: string;
    previousLeagues: string[];
    version: string;
    versionNote: string;
    leaguePrefixes: string[];
    permanentLeagues: string[];
}
declare const siteConfig: {schemaVersion: number; games: Record<'poe1' | 'poe2', GameSiteConfig>};
interface ItemBaseOption {base:string;value:string;name:string;engName:string;category:string;itemType:string;file:string;}
declare const itemBaseList: Record<string, ItemBaseOption>;
declare const chartModList: Record<string, ModDefinition>;
declare const beastlist: Record<string, CatalogEntry>;
declare const scarablist: Record<string, CatalogEntry>;
declare const essencelist: Record<string, CatalogEntry>;
declare const tattoolist: Record<string, CatalogEntry>;
declare const runegraftlist: Record<string, CatalogEntry>;
declare const tabletModList: Record<string, ModDefinition>;
