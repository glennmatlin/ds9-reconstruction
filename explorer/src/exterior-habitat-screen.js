import * as T from 'three';
import {fieldTexture,restoreHabitatPlateUV} from './habitat-cladding.js';
import {exteriorPlateMap,solidPlateRelief} from './exterior-plate-map.js';

const paneName='Habitat residential glazing',plateName='Habitat residential cladding';
const stockOpacity=.81;
const lensOpacity=.26;

function validate({width,height,tone,heightField,lensMask}){
  if(width!==2048||height!==384||[tone,heightField,lensMask].some(field=>
    !(field instanceof Uint8Array)||field.length!==width*height))
    throw Error('Exterior Habitat plate, relief and lens fields must share their metric atlas');
}

export function screenAlpha(lensMask){
  const field=new Uint8Array(lensMask.length);
  const lens=lensOpacity/stockOpacity;
  for(let i=0;i<field.length;i++)field[i]=Math.round(255*(1-(1-lens)*lensMask[i]/255));
  return field;
}

function updatePlate(cladding,fields){
  const {width,height,tone,heightField}=fields;
  cladding.map.dispose();
  cladding.bumpMap.dispose();
  cladding.map=fieldTexture(tone,width,height,'Exterior Habitat plate tone',true);
  cladding.bumpMap=fieldTexture(solidPlateRelief(fields),width,height,'Exterior Habitat cladding perimeter relief',false);
  cladding.bumpScale=.24;
  cladding.userData.exteriorHabitatCladding=true;
  cladding.needsUpdate=true;
  return fieldTexture(heightField,width,height,'Exterior Habitat plate relief',false);
}

// Apply one reciprocal, tinted reflective coating to the existing glass.
// Neither surface faces, glass thickness assumptions nor backing light
// positions enter the change. The screen mask modulates true alpha blending.
export function finishExteriorHabitat(ring,fields=exteriorPlateMap()){
  validate(fields);
  const panes=ring.getObjectByName('Habitat ring / '+paneName);
  const plates=ring.getObjectByName('Habitat ring / '+plateName);
  if(!panes?.isMesh||!plates?.isMesh||panes.material.name!==paneName||
      !plates.material.userData.plateSeams||panes.material.userData.exteriorHabitatScreen)
    throw Error('Exterior Habitat screen requires the original glazing and cladding groups');
  const cladding=plates.material;
  const glassRelief=updatePlate(cladding,fields);
  const screen=panes.material.clone();
  screen.color.copy(cladding.color).multiplyScalar(1.16);
  screen.metalness=.18;
  screen.roughness=.48;
  screen.transparent=true;
  screen.opacity=stockOpacity;
  screen.depthWrite=false;
  screen.side=T.DoubleSide;
  screen.map=cladding.map;
  screen.bumpMap=glassRelief;
  screen.bumpScale=cladding.bumpScale;
  screen.alphaMap=fieldTexture(screenAlpha(fields.lensMask),fields.width,fields.height,'Habitat reciprocal lens transmission',true);
  screen.roughnessMap=screen.alphaMap;
  screen.userData.exteriorHabitatScreen=true;
  screen.userData.plateSeams={...cladding.userData.plateSeams};
  panes.material=screen;
  restoreHabitatPlateUV(panes);
}
