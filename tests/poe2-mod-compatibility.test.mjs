import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {loadSite} from './helpers/site.mjs';
const root=path.resolve(import.meta.dirname,'..');
const historical={
 map:[
  ['エリアはエンフィーブルで呪われている','MapPlayerEnfeeble1'],
  ['エリアはテンポラルチェーンで呪われている','MapPlayerTemporalChains1'],
  ['エリアはエレメンタルウィークネスで呪われている','MapPlayerElementalWeakness1']
 ],
 tablet:[
  ['モンスターのエフェクティブが(##)%増加する','TowerMonsterEffectiveness1'],
  ['マップでエクスペディションの爆発物の半径が(##)%増加する','TowerExpeditionExplosionRadius'],
  ['マップのデリリウムのせん妄度は鏡から離れるほど(##)%速く増える','TowerDeliriumDifficultyIncrease'],
  ['マップのデリリウムの霧でスポーンする鏡の破片が(##)%増加する','TowerDeliriumAdditionalShardsChance']
 ]
};
const data=Object.fromEntries(['map','tablet'].map(name=>[name,JSON.parse(fs.readFileSync(path.join(root,`data/poe2/${name}-mods.json`),'utf8'))]));
const current=Object.fromEntries(Object.entries(historical).map(([name,entries])=>[name,entries.map(([,id])=>{
 const key=Object.keys(data[name]).find(k=>data[name][k].sourceIds?.includes(id));assert.ok(key,id);return key;
})]));
const plain=value=>JSON.parse(JSON.stringify(value));
const selections=w=>plain(w.eval('[...checkedMods]'));
const tablets=w=>plain(w.eval('[...tabletCheckedMods]'));

test('PoE2 restores all seven old active selections without changing stored profiles during previews',async()=>{
 const mapMods=historical.map.map(([key],i)=>[key,i===1?'wanted':'ng']);
 const tabletMods=historical.tablet.map(([key])=>key);
 const storage={
  poe2_modCheckboxState:JSON.stringify(Object.fromEntries(mapMods)),
  poe2_tablet_checked_v2:JSON.stringify(tabletMods),
  poe2_poeProfiles:JSON.stringify({old:{mods:mapMods,settings:{},timestamp:123}}),
  poe2_tabletProfiles:JSON.stringify({old:{mods:tabletMods,timestamp:456}})
 };
 const site=await loadSite(root,'poe2',storage);
 try{
  const w=site.window;
  assert.deepEqual(selections(w),current.map.map((key,i)=>[key,i===1?'wanted':'ng']));
  assert.deepEqual(tablets(w),current.tablet);
  const profiles=w.getAllProfiles();
  const map=profiles.find(p=>p.type==='map'&&p.name==='old').profile;
  const tablet=profiles.find(p=>p.type==='tablet'&&p.name==='old').profile;
  assert.deepEqual(plain(map.mods),selections(w));assert.deepEqual(plain(tablet.mods),current.tablet);
  const liveMap=selections(w),liveTablets=tablets(w);
  const preview=w.generateMapRegexFromProfile(JSON.parse(storage.poe2_poeProfiles).old);
  for(const key of current.map)assert.ok(preview.includes(data.map[key].Regex));
  const tabletPreview=w.generateTabletRegexFromProfile(JSON.parse(storage.poe2_tabletProfiles).old);
  for(const key of current.tablet)assert.ok(tabletPreview.includes(data.tablet[key].Regex));
  assert.deepEqual(selections(w),liveMap);assert.deepEqual(tablets(w),liveTablets);
  assert.equal(w.localStorage.getItem('poe2_poeProfiles'),storage.poe2_poeProfiles);
  assert.equal(w.localStorage.getItem('poe2_tabletProfiles'),storage.poe2_tabletProfiles);
  w.document.getElementById('profileList').value='old';w.loadProfile();
  assert.deepEqual(selections(w),liveMap);
  w.resetTabletAll();w.loadTabletProfileDirectly('old');assert.deepEqual(tablets(w),current.tablet);
  assert.deepEqual(site.errors,[]);
 }finally{site.close();}
});

test('old map profiles support string, pair, and record formats; explicit new keys win conflicts',async()=>{
 const site=await loadSite(root,'poe2');
 try{
  const w=site.window,old=historical.map[0][0],key=current.map[0];
  const cases=[[[old],[[key,'ng']]],[[[old,'wanted']],[[key,'wanted']]],[{[old]:'wanted'},[[key,'wanted']]],[[[key,'wanted'],[old,'ng']],[[key,'wanted']]]];
  for(const [mods,expected]of cases){
   w.eval('profiles').legacy={mods,settings:{}};w.updateProfileList();
   w.document.getElementById('profileList').value='legacy';w.loadProfile();
   assert.deepEqual(selections(w),expected);
   assert.ok(w.generateMapRegexFromProfile({mods}).includes(data.map[key].Regex));
  }
  assert.deepEqual(site.errors,[]);
 }finally{site.close();}
});

test('backup imports keep historical keys recoverable and resolve them for restored profiles',async()=>{
 const site=await loadSite(root,'poe2');
 try{
  const w=site.window,old=historical.tablet[0][0],key=current.tablet[0];
  w.restoreProfileBackup({format:'poe-jp-regex-profiles',version:1,createdAt:'2026-11-30',profiles:{poe2_tabletProfiles:{imported:{mods:[old,key,old],timestamp:789}}}});
  const profile=w.getAllProfiles().find(p=>p.name==='imported').profile;
  assert.deepEqual(plain(profile.mods),[key]);assert.equal(profile.timestamp,789);
  const stored=JSON.parse(w.localStorage.getItem('poe2_tabletProfiles')).imported;
  assert.deepEqual(stored.mods,[old,key,old]);
  assert.equal(w.generateTabletRegexFromProfile(stored),`"${data.tablet[key].Regex}"`);
  const unknown='removed or future modifier';
  assert.deepEqual(plain(w.normalizePoe2ModSelections([unknown],w.eval('tabletModList'))),[unknown]);
  assert.equal(w.resolvePoe2ModKey(old,w.eval('mapModList')),old);
  assert.deepEqual(site.errors,[]);
 }finally{site.close();}
});
