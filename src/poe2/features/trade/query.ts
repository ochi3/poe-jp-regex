/**
 * 選択されたマップMod用のPoEトレードサイトリンクを生成
 */
function buildTradeUrl() {
    const rarity = getMapTradeRarity();
    if (rarity === null) return null;
    // UIから設定を取得
    const league = (typeof getLeagueName === 'function' ? getLeagueName() : null)
        || getElement('leagueInput')?.value
        || getGameConfig('poe2').league;
    let tradeMethod = getElement('tradeMethodSelect').value || "any";
    let minModCount = parseInt(getElement('minModCountInput').value) || 0;

    const notStats = [];
    const wantedStats = [];

    // 入力値を取得
    const iiq = parseInt(getElement('itemQuantityInput').value);
    if (iiq > 0) {alert('現在のPoE2トレードAPIは数量フィルターに対応していません。数量を空欄にしてください。'); return null;}
    const packsize = parseInt(getElement('packSizeInput').value);
    const iir = parseInt(getElement('rarityInput').value);
    const mapMonsterRarity = parseInt(getElement('mapMonsterRarityInput').value);
    const reviveRaw = getElement('reviveInput').value;
    const revive = reviveRaw === '' ? NaN : parseInt(reviveRaw, 10);
    const waystoneDrop = parseInt(getElement('waystoneInput').value);
    const delirium = parseInt(getElement('deliriumInput').value);
    const rareMonster = parseInt(getElement('rareMonsterInput').value);
    const magicMonster = parseInt(getElement('magicMonsterInput').value);
    const mapTierMin = getElement('mapTierMinInput').value;
    const mapTierMax = getElement('mapTierMaxInput').value;

    // checkedModsから選択されたModを取得
    const missing = [...checkedMods.keys()].find(key => !mapModList[key]?.tradeStatIds?.length || mapModList[key].tradeStatIds.some(id => !id));
    if (missing) {alert('選択したModのトレード項目が未設定です: ' + missing); return null;}
    const hasCheckedMods = checkedMods && checkedMods.size > 0;
    const hasInputs = !!(
        Object.values(getMapRarities()).some(Boolean) || minModCount || iiq || packsize || iir || mapMonsterRarity
        || !isNaN(revive) || waystoneDrop || delirium || rareMonster || magicMonster
        || mapTierMin || mapTierMax || getElement('maxModCountInput').value
        || getElement('buyoutPriceMinInput').value || getElement('buyoutPriceMaxInput').value
        || getElement('deliriumMinInput').value || getElement('deliriumMaxInput').value
        || getElement('corruptedStatusSelect').value || getElement('buyoutPriceSelect').value
    );

    if (!hasCheckedMods && !hasInputs) {
        alert("検索条件を一つ以上指定してください。");
        return null;
    }

    // デフォルトで否定するステータスを追加 (PoE2用があればここに追加)
    const defaultNotStatIds = [
        // PoE2では現在不要な可能性が高いが、必要に応じて追加
    ];
    defaultNotStatIds.forEach(id => {
        notStats.push({ id, disabled: false });
    });

    checkedMods.forEach((state, jpModName) => {
        const modInfo = mapModList[jpModName];
        if (!modInfo) return;

        // tradeStatIds（配列）を使用
        const ids = modInfo.tradeStatIds || [];

        if (ids.length === 0) {
            console.warn(`No tradeStatIds found for: ${jpModName}`);
            return;
        }

        ids.forEach(id => {
            if (!id) return; // 空文字のIDは無視
            const statObj = { id, disabled: false };
            if (state === 'ng') {
                notStats.push(statObj);
            } else {
                wantedStats.push(statObj);
            }
        });
    });

    // クエリィオブジェクトを構築
    const query: TradeQuery = {
        status: {
            option: tradeMethod
        },
        stats: []
    };

    // デリリウムの条件を追加
    // メインUIのセレクトボックスとサイドパネルのMin/Max値の両方をチェック
    const sideDeliriumMin = parseInt(getElement('deliriumMinInput')?.value || '0');
    const sideDeliriumMax = parseInt(getElement('deliriumMaxInput')?.value || '0');
    
    // 両方のソースから最大値を抽出
    const finalDeliriumMin = Math.max(delirium || 0, sideDeliriumMin);
    const finalDeliriumMax = sideDeliriumMax;

    if (finalDeliriumMin > 0 || finalDeliriumMax > 0) {
        const deliriumFilter: TradeStat = {
            id: "enchant.stat_1715784068",
            value: {},
            disabled: false
        };
        if (finalDeliriumMin > 0) deliriumFilter.value.min = finalDeliriumMin;
        if (finalDeliriumMax > 0) deliriumFilter.value.max = finalDeliriumMax;
        
        query.stats.push({
            type: "and",
            filters: [deliriumFilter]
        });
    }

    // Mod数の条件を追加
    const maxModCount = parseInt(getElement('maxModCountInput').value);
    if (minModCount > 0 || maxModCount > 0) {
        const stats = [];
        const modCountFilter: TradeStat = {
            id: "pseudo.pseudo_number_of_affix_mods",
            value: {},
            disabled: false
        };
        if (minModCount > 0) modCountFilter.value.min = minModCount;
        if (maxModCount > 0) modCountFilter.value.max = maxModCount;
        stats.push(modCountFilter);
        
        query.stats.push({
            type: "and",
            filters: stats
        });
    }

    // NOT統計グループを追加（NG Mod）
    if (notStats.length > 0) {
        query.stats.push({
            type: "not",
            filters: notStats
        });
    }

    // Wanted（希望）統計グループを追加
    if (wantedStats.length > 0) {
        const wantedMode = getElement('wantedModModeSelect').value;
        if (wantedMode === 'all') {
            // 全てに一致 (AND検索)
            query.stats.push({
                type: "and",
                filters: wantedStats
            });
        } else {
            // いずれかに一致 (RegexのようなOR検索)
            query.stats.push({
                type: "count",
                value: { min: 1 },
                filters: wantedStats
            });
        }
    }

    const buyoutPrice = getElement('buyoutPriceSelect').value;
    const buyoutPriceMin = parseInt(getElement('buyoutPriceMinInput').value);
    const buyoutPriceMax = parseInt(getElement('buyoutPriceMaxInput').value);

    const filters: TradeFilters = {};
    
    // 詳細フィルタ（価格）
    if (buyoutPrice || buyoutPriceMin > 0 || buyoutPriceMax > 0) {
        const priceObj: TradeValue = {};
        if (buyoutPrice) priceObj.option = buyoutPrice;
        if (buyoutPriceMin > 0) priceObj.min = buyoutPriceMin;
        if (buyoutPriceMax > 0) priceObj.max = buyoutPriceMax;

        filters.trade_filters = {
            filters: {
                price: priceObj
            }
        };
    }

    // アイテムカテゴリ（ウェイストーン）とデフォルトフィルタ（レアリティ、フォイル、コラプト）
    const corruptedStatus = getElement('corruptedStatusSelect').value;

    filters.type_filters = {
        filters: {
            category: { option: "map.waystone" },
            rarity: { option: rarity }
        }
    };
    
    filters.misc_filters = {
        filters: {
            foil_variation: { option: "none" }
        }
    };

    if (corruptedStatus !== "") {
        filters.misc_filters.filters.corrupted = { option: corruptedStatus };
    }

    // ウェイストーン（マップ）フィルタ
    const waystoneIir = iir || 0;
    if (
        mapTierMin || mapTierMax || iiq > 0 || packsize > 0 || waystoneIir > 0
        || waystoneDrop > 0 || rareMonster > 0 || magicMonster > 0 || !isNaN(revive)
    ) {
        filters.map_filters = {
            filters: {}
        };

        if (mapTierMin || mapTierMax) {
            const tierFilter: TradeValue = {};
            if (mapTierMin) tierFilter.min = parseInt(mapTierMin);
            if (mapTierMax) tierFilter.max = parseInt(mapTierMax);
            filters.map_filters.filters.map_tier = tierFilter;
        }

        if (packsize > 0) filters.map_filters.filters.map_packsize = { min: packsize };
        if (waystoneIir > 0) filters.map_filters.filters.map_iir = { min: waystoneIir };
        if (waystoneDrop > 0) filters.map_filters.filters.map_bonus = { min: waystoneDrop };
        if (rareMonster > 0) filters.map_filters.filters.map_rare_monsters = { min: rareMonster };
        if (magicMonster > 0) filters.map_filters.filters.map_magic_monsters = { min: magicMonster };
        if (!isNaN(revive)) filters.map_filters.filters.map_revives = { min: revive };
    }

    // フィルタをクエリオブジェクトに割り当て
    enableTradeFilterGroups(filters);
    Object.assign(query, { filters: filters });

    const queryJson = JSON.stringify({ query: query, sort: { price: "asc" } });
    const encodedQuery = encodeURIComponent(queryJson);
    
    const baseUrlHost = currentLanguage === 'en' ? 'www.pathofexile.com' : 'jp.pathofexile.com';
    return `https://${baseUrlHost}/trade2/search/poe2/${encodeURIComponent(league)}?q=${encodedQuery}`;
}

const tabletTradeTypes = {
    Breach: {ja: 'ブリーチの石板', en: 'Breach Tablet'},
    Expedition: {ja: 'エクスペディションの石板', en: 'Expedition Tablet'},
    Delirium: {ja: 'デリリウムの石板', en: 'Delirium Tablet'},
    Ritual: {ja: 'リチュアルの石板', en: 'Ritual Tablet'},
    Abyss: {ja: 'アビスの石板', en: 'Abyss Tablet'},
    Incursion: {ja: '神殿の石板', en: 'Temple Tablet'}
};

function buildTabletTradeUrl(): string | null {
    const status = document.getElementById('tabletMatchStatus');
    try {
        const filters: TradeStat[] = [];
        const signatures = new Set<string>();
        let selectedCount = 0;
        for (const key of tabletCheckedMods) {
            const mod = tabletModList[key];
            if (!tabletMatchesType(mod)) continue;
            selectedCount++;
            // 複数スタッツで一つのMODを表す場合は、単純なcount検索に変換しない。
            if (mod.tradeStatIds?.length !== 1 || !mod.tradeStatIds[0]) throw Error(`トレード未対応のMODです: ${mod.mod}`);
            const filter: TradeStat = {id: mod.tradeStatIds[0], disabled: false};
            if (mod.tradeStatValue) filter.value = {...mod.tradeStatValue};
            const signature = JSON.stringify(filter);
            if (!signatures.has(signature)) { signatures.add(signature); filters.push(filter); }
        }
        if ((filters.length || tabletMinimumMatches > 1) && tabletMinimumMatches > filters.length) {
            throw Error(`トレードで区別できる条件は${filters.length}件です。最低一致数を調整してください。`);
        }
        const query: any = {
            status: {option: getElement('tradeMethodSelect').value || 'any'},
            stats: filters.length ? [{type: 'count', value: {min: tabletMinimumMatches}, filters}] : [],
            filters: {
                type_filters: {filters: {category: {option: 'map.tablet'}, rarity: {option: 'nonunique'}}},
                misc_filters: {filters: {foil_variation: {option: 'none'}}}
            }
        };
        const type = tabletTradeTypes[tabletType];
        if (type) query.type = {option: type[currentLanguage]};
        const corrupted = getElement('corruptedStatusSelect').value;
        if (corrupted !== '') query.filters.misc_filters.filters.corrupted = {option: corrupted};
        const price = getElement('buyoutPriceSelect').value;
        const min = Number(getElement('buyoutPriceMinInput').value);
        const max = Number(getElement('buyoutPriceMaxInput').value);
        if (price || min > 0 || max > 0) {
            const value: any = {};
            if (price) value.option = price;
            if (min > 0) value.min = min;
            if (max > 0) value.max = max;
            query.filters.trade_filters = {filters: {price: value}};
        }
        if (status) status.textContent = selectedCount > filters.length ? '同じトレード条件に対応するMODは、1件として数えています。' : '';
        enableTradeFilterGroups(query.filters);
        const host = currentLanguage === 'en' ? 'www' : 'jp';
        return `https://${host}.pathofexile.com/trade2/search/poe2/${encodeURIComponent(getLeagueName())}?q=${encodeURIComponent(JSON.stringify({query,sort:{price:'asc'}}))}`;
    } catch (error) {
        if (status) status.textContent = error.message;
        return null;
    }
}

function generateTabletTradeLink(): void {
    const url = buildTabletTradeUrl();
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
}
