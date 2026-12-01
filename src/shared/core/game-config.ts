function getGameConfig(game: 'poe1' | 'poe2') {
    return siteConfig.games[game];
}

function restoreConfiguredLeague(game: 'poe1' | 'poe2', key: string, isCustom: boolean): string {
    const settings = getGameConfig(game);
    const saved = readStoredText(key);
    if (!saved) return settings.league;
    if (isCustom) return saved;
    for (const prefix of settings.leaguePrefixes) {
        if (settings.previousLeagues.some(previous => saved === prefix + previous)) {
            const current = prefix + settings.league;
            writeStoredText(key, current);
            return current;
        }
    }
    return saved;
}
