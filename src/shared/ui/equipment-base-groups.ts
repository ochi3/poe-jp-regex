const equipmentArmourAttributes=['str','dex','int','str_dex','str_int','dex_int','str_dex_int'];
function equipmentAttributeLabel(attributes:string,language:string):string {
  return attributes.toUpperCase().split('_').join(' + ')+(language==='en'?' Base':'ベース');
}
function equipmentAttributeSearch(attributes:string):string {
  return [attributes,attributes.replace(/_/g,'+'),attributes.replace(/_/g,' ')].join(' ');
}
function equipmentAttributesFromType(type:string):string {
  return equipmentArmourAttributes.slice().reverse().find(attributes=>type.endsWith('_'+attributes))||'';
}
function equipmentAttributesFromTags(tags:string[]):string {
  return equipmentArmourAttributes.find(attributes=>tags.includes(attributes+'_armour'))||'';
}
