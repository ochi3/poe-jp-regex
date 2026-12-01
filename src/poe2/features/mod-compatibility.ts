/** Historical saved keys resolve through game IDs, independently of display text. */
const poe2LegacyModIds: Record<string, string> = {
    'エリアはエンフィーブルで呪われている': 'MapPlayerEnfeeble1',
    'エリアはテンポラルチェーンで呪われている': 'MapPlayerTemporalChains1',
    'エリアはエレメンタルウィークネスで呪われている': 'MapPlayerElementalWeakness1',
    'モンスターのエフェクティブが(##)%増加する': 'TowerMonsterEffectiveness1',
    'マップでエクスペディションの爆発物の半径が(##)%増加する': 'TowerExpeditionExplosionRadius',
    'マップのデリリウムのせん妄度は鏡から離れるほど(##)%速く増える': 'TowerDeliriumDifficultyIncrease',
    'マップのデリリウムの霧でスポーンする鏡の破片が(##)%増加する': 'TowerDeliriumAdditionalShardsChance'
};

function resolvePoe2ModKey(key: string, table: Record<string, ModDefinition>): string {
    if (Object.prototype.hasOwnProperty.call(table, key)) return key;
    const id = Object.prototype.hasOwnProperty.call(poe2LegacyModIds, key) ? poe2LegacyModIds[key] : null;
    return (id && Object.keys(table).find(current => table[current].sourceIds?.includes(id)))
        || Object.keys(table).find(current => table[current].legacyKeys?.includes(key)) || key;
}

function normalizePoe2ModSelections(mods: SavedProfile['mods'], table: Record<string, ModDefinition>): SavedProfile['mods'] {
    if (!mods) return mods;
    if (Array.isArray(mods) && mods.every(item => typeof item === 'string')) {
        return [...new Set((mods as string[]).map(key => resolvePoe2ModKey(key, table)))];
    }
    const entries: [string, ModSelection][] = Array.isArray(mods) ? mods as [string, ModSelection][] : Object.entries(mods);
    // An explicitly saved current key wins if a backup also contains its alias.
    const ordered = [...entries].sort(([a], [b]) => Number(resolvePoe2ModKey(a, table) === a) - Number(resolvePoe2ModKey(b, table) === b));
    const normalized = new Map(ordered.map(([key, state]) => [resolvePoe2ModKey(key, table), state]));
    return Array.isArray(mods) ? [...normalized] : Object.fromEntries(normalized);
}

function normalizePoe2ModProfile(profile: SavedProfile, table: Record<string, ModDefinition>): SavedProfile {
    return profile.mods ? {...profile, mods: normalizePoe2ModSelections(profile.mods, table)} : profile;
}

function getPoe2MapProfileSelections(profile: SavedProfile): [string, ModSelection][] {
    const mods = normalizePoe2ModSelections(profile.mods, mapModList);
    if (!mods) return [];
    if (Array.isArray(mods)) return mods.map(item => typeof item === 'string' ? [item, 'ng'] : item);
    return Object.entries(mods);
}
