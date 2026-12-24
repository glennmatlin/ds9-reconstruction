import {seatVentralCoreApron} from './core-apron-seats.js';
import {collectDockingPocketReflections,reflectDockingPockets} from './docking-pocket-reflection.js';
import {relocateHabitatCapBands} from './habitat-band-caps.js';
import {finishShiftedHabitatWallBands} from './habitat-wall-band-finish.js';
import {fitInspectionReturns} from './reactor-grid-returns.js';
import {advanceReactorShoulder} from './reactor-shoulder-transport.js';
import {addOpsMounts} from './ops-mounts.js';
import {addOpsTerrace} from './ops-terrace.js';
import {fitOpsSill} from './ops-sill.js';
import {addCrossoverFrames} from './crossover-frame.js';
import {finishCrossoverBelts} from './crossover-belt-finish.js';
import {fitOuterBelt} from './outer-belt-profile.js';
import {slopingBeltFixtures} from './outer-belt-fixtures-data.js';
import {addPylonRackBraces} from './pylon-rack-braces.js';
import {addShoulderRelief} from './shoulder-relief.js';
import {collectHousingFaces} from './grille-housing-faces.js';
import {finishGrilleHousings as applyGrilleHousings} from './grille-housing-finish.js';
import {finishReactorPaint} from './reactor-paint.js';
import {collectPylonApron,finishPylonApron as applyPylonApron} from './pylon-apron-finish.js';
import {collectPylonHatch,finishPylonHatch as applyPylonHatch} from './pylon-hatch-finish.js';
import {finishPylonSlot} from './pylon-slot-finish.js';
import {finishPylonService113} from './pylon-service113-finish.js';
import {finishPylonApron113} from './pylon-apron113-finish.js';
import {fitOpsReceiver} from './ops-receiver-hardware.js';
import {finishPrimaryReceiverMetal as applyPrimaryReceiverMetal} from './primary-receiver-finish.js';
import {collectFairingLids,finishFairingLids} from './fairing-lid-finish.js';
import {collectJawGuides,finishJawGuides} from './jaw-guide115-finish.js';
import {addApronWashers} from './apron-washers115.js';
import {addGateCastings} from './gate-mechanisms.js';
import {collectGoldCastings,finishGoldCastings as applyGoldCastings} from './gold-casting-finish.js';
import {collectBeltEdges,finishBeltEdges as applyBeltEdges} from './belt-edge-finish.js';
import {separateInwardBead} from './inward-bead-finish.js';
import {addPrimaryGateHardware,finishPrimaryGateControls} from './primary-gate-hardware.js';
import {fitPrimaryJaws} from './primary-jaw.js';
import {collectVentralTrays,finishVentralTrays as applyVentralTrays} from './ventral-tray-finish.js';
import {decorateExteriorHabitatRibs} from './exterior-habitat-ribs.js';
import {finishDockingFixtures as applyDockingFixtures} from './docking-fixture-finish.js';
import {collectRimGrilles,finishRimGrilles as applyRimGrilles} from './rim-grille-finish.js';
import {finishShortLinks} from './short-crossover-paint.js';
import {crossoverTags,finishCrossoverPlates as applyCrossoverPlates} from './crossover-plate-finish.js';
import {finishExteriorHabitat} from './exterior-habitat-screen.js';
import {applyMantleSocketImpostors} from './mantle-socket-impostors.js';
import * as T from 'three';
import { group,batch } from './parts.js';
import {cutWindows,glazing} from './windows.js';
import {wardroomApertures,wardroomGlazing} from './wardroom-windows.js';
import {openPassages,observationGlass} from './passages.js';
import {landings} from './hangar-layout.js';
import {docked} from './bay-plan.js';
import {collar} from './launch-roof.js';
import { buildCore } from './core.js';
import { buildOperationsShoulderPreview, shoulderName } from './operations-shoulder.js';
import {finishOperationsShoulder,mergeOperationsShoulder} from './operations-shoulder-paint.js';
import { omitCrownSeatedFaces } from './crown-seated-faces.js';
import {fitOpsBroadCrown} from './ops-crown.js';
import {panes} from './housing-plan.js';
import { buildHabitat } from './habitat.js';
import {restoreHabitatPlateUV} from './habitat-cladding.js';
import {decorateHabitatStraps} from './habitat-straps.js';
import {capMaterialNames,finishHabitatCaps as applyHabitatCaps} from './habitat-cap-finish.js';
import { buildBridges } from './bridges.js';
import {freightWindows} from './freight-windows.js';
import {ventralHull} from './ventral-hull.js';
import { buildDocking } from './docking.js';
import {fitDorsalPocket} from './dorsal-pocket.js';
import {fitDockingRootShelf} from './docking-root-shelf.js';
import {collectDorsalTrays,finishDorsalTrays as applyDorsalTrays} from './dorsal-tray-finish.js';
import {collectDorsalPanels,finishDorsalPanels as applyDorsalPanels} from './dorsal-panel-finish.js';
import { buildPylons } from './pylons.js';
import {collectPointedCarriers,finishPointedPylons,pointedMaterials} from './pylon-pointed-finish.js';

export function materials({
  finishReceivers=true,
  reserveShoulderPaint=false,
  reserveHabitatCaps=false,
  reservePointedPylons=false,
  reserveDorsalPanels=false,
  reserveDorsalTrays=false,
  reserveRimGrilles=false,
  reserveCrossoverPlates=false
}={}) {
  const capVariants={},pointedVariants={},trayVariants={},crossoverVariants={};
  const metal = (name,color,metalness=0.28,roughness=0.61) => {
    const material=new T.MeshStandardMaterial({name,color,metalness,roughness,side:T.DoubleSide});
    if(reserveCrossoverPlates&&crossoverTags.includes(name))crossoverVariants[name]=material.clone();
    if(reserveDorsalTrays&&name==='Bronze')trayVariants.dorsalTrayFinish=material.clone();
    if(reserveHabitatCaps&&capMaterialNames.includes(name))capVariants[name]=material.clone();
    if(reservePointedPylons&&pointedMaterials.includes(name))pointedVariants[name]=material.clone();
    return material;
  };
  const glow = (name,color,intensity) => new T.MeshStandardMaterial({
    name,color,emissive:color,emissiveIntensity:intensity,side:T.DoubleSide
  });
  // The recessed receiver is ochre in the frontal and oblique studio photographs.
  const receiver=finishReceivers?metal('Docking receiver / Ochre',new T.Color().setRGB(.80,.52,.09),.10,.59):null;
  const hull=metal('Titanium',0x998e84);
  // Reserve the compact variant beside Titanium in the opaque draw sort.
  const dorsalFinish=reserveDorsalPanels?hull.clone():null;
  const shoulderFinish=reserveShoulderPaint?hull.clone():null;
  const light=metal('Pale alloy',0xbfb7a7);
  const dark=metal('Oxidized metal',0x544f50);
  const grilleFinish=reserveRimGrilles?dark.clone():null;
  return {
    receiver,hull,
    ...(dorsalFinish?{dorsalFinish}:{}),
    ...(shoulderFinish ? {shoulderFinish} : {}),
    light,dark,
    ...(grilleFinish?{grilleFinish}:{}),
    seam:metal('Recess',0x231f23),
    bronze:metal('Bronze',0x8f6847,0.42,0.5),
    gold:metal('Service band',0xd6a852,0.39,0.46),
    red:metal('Oxblood',0x92382b,0.16,0.52),
    glazing:metal('Glazing',0x223544,0.24,0.26),
    lamp:glow('Window light',0xffdfaa,2.4),
    blue:glow('Guide light',0x89d6ff,2.7),
    insert:glow('Docking insert',0x49ac84,0.32),
    beacon:glow('Beacon',0xff4130,3.1),
    ...trayVariants,
    ...(reserveCrossoverPlates?{crossoverVariants}:{}),
    ...(reserveHabitatCaps?{capVariants}:{}),
    ...(reservePointedPylons?{pointedVariants}:{})
  };
}

export const assembly = [
  ['Core',buildCore],['Crossovers',buildBridges],['Habitat ring',(m,settings)=>buildHabitat(m,panes,settings)],
  ['Docking ring',buildDocking],['Pylons',buildPylons]
];

export function* buildStages({
  fullDetail = false,
  browserPockets = !fullDetail,
  fitCrown = true,
  fitCoreCastings = true,
  finishReactorCastingPaint = !fullDetail,
  finishMantleSockets = !fullDetail,
  finishCrossoverPlates = !fullDetail,
  finishCrossoverBelt = !fullDetail,
  finishCrossoverFrames = !fullDetail,
  finishCrossoverApproachMounts = !fullDetail,
  finishCrossoverRoof = !fullDetail,
  finishPylonRackBraces = !fullDetail,
  finishOuterBelt = !fullDetail,
  finishDockingRootShelf = !fullDetail,
  finishReceivers = true,
  finishHabitatCladding = browserPockets,
  finishHabitatScreen = !fullDetail,
  finishHabitatStraps = browserPockets,
  finishHabitatCaps = !fullDetail,
  rebuildHabitatCaps = !fullDetail,
  finishPylonPointed = !fullDetail,
  finishPylonApron = !fullDetail,
  finishPylonHatch = !fullDetail,
  finishDorsalPanels = !fullDetail,
  finishDorsalTrays = !fullDetail,
  finishVentralTrays = !fullDetail,
  finishPrimaryGateHardware = !fullDetail,
  finishGateCastings = !fullDetail,
  finishShoulderRelief = !fullDetail,
  finishPrimaryReceiverMetal = !fullDetail,
  finishOpsReceiver = !fullDetail,
  finishOpsTerrace = !fullDetail,
  finishOpsSill = !fullDetail,
  exteriorShoulder = !fullDetail,
  finishBeltEdges = !fullDetail,
  finishGoldCastings = !fullDetail,
  finishInwardBead = !fullDetail,
  fitRootCladding = !fullDetail,
  finishDockingFixtures = !fullDetail,
  reflectDockingPocketHandedness = !fullDetail,
  finishRimGrilles = !fullDetail,
  finishGrilleHousings = !fullDetail,
  omitCrownBacks = !fullDetail,
  finishShoulderPaint = !fullDetail,
  finishReactorShoulder = !fullDetail,
  relocateHabitatBands = !fullDetail&&finishHabitatStraps&&finishHabitatCladding&&rebuildHabitatCaps
} = {}) {
  const root=group('Deep Space Nine');
  const m=materials({
    finishReceivers,
    reserveShoulderPaint:!fullDetail&&finishShoulderPaint,
    reserveHabitatCaps:!fullDetail&&finishHabitatCaps,
    reservePointedPylons:!fullDetail&&browserPockets&&finishPylonPointed,
    reserveDorsalPanels:!fullDetail&&(finishDorsalPanels||finishDockingFixtures||finishBeltEdges),
    reserveRimGrilles:!fullDetail&&finishRimGrilles,
    reserveCrossoverPlates:!fullDetail&&(finishCrossoverPlates||finishCrossoverBelt),
    reserveDorsalTrays:!fullDetail&&(finishDorsalTrays||finishVentralTrays)
  });
  for (const [name,build] of assembly){
    const panel=name==='Pylons' && browserPockets
      ? {pocketDetail:fullDetail?'detail':'preview',fitRootCladding:!fullDetail&&fitRootCladding}
      : undefined;
    const settings=name==='Core'?{fitCoreCastings}:name==='Docking ring'?{fitCrown,previewArches:!fullDetail,previewHinge:!fullDetail,previewGrilles:!fullDetail&&finishRimGrilles}:
      name==='Habitat ring'?{finishHabitatCladding,rebuildHabitatCaps,compactLegacyCaps:!fullDetail}:
      name==='Crossovers'&&!fullDetail?{omitSeatedFaces:true,exteriorShoulder,paintShortLinks:true,
        exteriorRoof:finishCrossoverRoof,exteriorBelt:finishCrossoverBelt,
        exteriorApproachMounts:finishCrossoverApproachMounts}:panel;
    const part=name==='Core' && !fullDetail ? buildCore(m,{includeShoulder:false,preview:true,fitCoreCastings}) : build(m,settings);
    if(name==='Docking ring'&&!fullDetail)fitDorsalPocket(part);
    if (name==='Core' && !fullDetail) {
      seatVentralCoreApron(part);
      const promenade=part.getObjectByName('Promenade and upper core');
      if(finishReactorShoulder)advanceReactorShoulder(part);
      fitInspectionReturns(part,m);
      buildOperationsShoulderPreview(promenade,m);
      if(finishOpsTerrace)addOpsTerrace(promenade,m);
      if(finishOpsSill)fitOpsSill(promenade,m);
      if(finishOpsReceiver)fitOpsReceiver(part,m);
      addOpsMounts(part,m);
      if (omitCrownBacks) omitCrownSeatedFaces(part);
      fitOpsBroadCrown(part,m);
    }
    if(name==='Core' && finishShoulderPaint){
      const shoulder=part.getObjectByName(fullDetail?shoulderName:'Promenade and upper core');
      finishOperationsShoulder(shoulder,m,!fullDetail);
    }
    const gateControls=name==='Docking ring'&&!fullDetail&&finishPrimaryGateHardware?addPrimaryGateHardware(part,m):null;
    if(name==='Docking ring'&&!fullDetail)fitPrimaryJaws(part,m);
    const ventralTrays=name==='Docking ring'&&!fullDetail&&finishVentralTrays?collectVentralTrays(part):null;
    const beltEdges=name==='Docking ring'&&!fullDetail&&finishBeltEdges?collectBeltEdges(part):null;
    const goldCastings=name==='Docking ring'&&!fullDetail&&finishGoldCastings?collectGoldCastings(part):null;
    const grilles=name==='Docking ring'&&!fullDetail&&finishRimGrilles?collectRimGrilles(part):null;
    const trays=name==='Docking ring'&&!fullDetail&&finishDorsalTrays?collectDorsalTrays(part):null;
    const fairingLids=name==='Docking ring'&&!fullDetail?collectFairingLids(part):null;
    const jawGuides=name==='Docking ring'&&!fullDetail?collectJawGuides(part):null;
    const dorsal=name==='Docking ring'&&!fullDetail&&finishDorsalPanels?collectDorsalPanels(part):null;
    const pocketHandedness=name==='Docking ring'&&!fullDetail&&reflectDockingPocketHandedness?collectDockingPocketReflections(part):null;
    const pointed=name==='Pylons'&&!fullDetail&&browserPockets&&finishPylonPointed?collectPointedCarriers(part):null;
    const hatches=name==='Pylons'&&!fullDetail&&browserPockets&&fitRootCladding&&finishPylonHatch?collectPylonHatch(part):null;
    const aprons=name==='Pylons'&&!fullDetail&&browserPockets&&fitRootCladding&&finishPylonApron?collectPylonApron(part):null;
    if(name==='Docking ring'&&!fullDetail&&finishGateCastings)addGateCastings(part,m);
    if(name==='Docking ring'&&!fullDetail&&finishShoulderRelief)addShoulderRelief(part,m);
    const housings=name==='Docking ring'&&!fullDetail&&finishGrilleHousings?collectHousingFaces(part):null;
    if(name==='Pylons'&&!fullDetail&&browserPockets&&fitRootCladding&&finishPylonRackBraces)addPylonRackBraces(part,m);
    part.name=name;
    // Preserve individual pylon pairs, links and core tiers for Blender.
    if (['Core','Crossovers','Pylons'].includes(name) &&
        part.children.every(child=>child.isGroup)) {
      const component=group(name);
      for(const child of part.children) {
        const meshes=batch(child);
        meshes.position.copy(child.position);
        meshes.quaternion.copy(child.quaternion);
        meshes.scale.copy(child.scale);
        component.add(meshes);
      }
      root.add(component);
    } else root.add(batch(part));
    const built=root.children.at(-1);
    openPassages(built);
    if(name==='Crossovers'&&!fullDetail){
      finishShortLinks(built,m);
      if(finishCrossoverPlates)applyCrossoverPlates(built,m);
      if(finishCrossoverBelt)finishCrossoverBelts(built,m);
      if(finishCrossoverFrames)addCrossoverFrames(built);
    }
    if(pointed)finishPointedPylons(built,pointed,m);
    if(aprons)applyPylonApron(built,aprons);
    if(hatches)applyPylonHatch(built,hatches);
    if(name==='Pylons'&&!fullDetail&&browserPockets&&fitRootCladding){
      finishPylonSlot(built,m);
      finishPylonApron113(built);
      finishPylonService113(built,m);
    }
    if(name==='Habitat ring'&&finishHabitatCladding){
      built.traverse(mesh=>{if(mesh.isMesh)restoreHabitatPlateUV(mesh);});
      if(!fullDetail&&finishHabitatScreen)finishExteriorHabitat(built);
    }
    if(name==='Habitat ring'&&finishHabitatStraps){
      built.traverse(mesh=>{if(mesh.isMesh)(fullDetail?decorateHabitatStraps:decorateExteriorHabitatRibs)(mesh);});
    }
    if(name==='Habitat ring'&&!fullDetail&&finishHabitatCaps) applyHabitatCaps(built,m,{physicalArmor:rebuildHabitatCaps});
    if(name==='Habitat ring'&&!fullDetail&&finishHabitatStraps&&finishHabitatCladding&&relocateHabitatBands){
      relocateHabitatCapBands(built,m);
      finishShiftedHabitatWallBands(built);
    }
    if(name==='Docking ring'){
      if(gateControls)finishPrimaryGateControls(built,gateControls);
      freightWindows(built,m);
      if(!fullDetail&&finishInwardBead)separateInwardBead(built);
      if(dorsal)applyDorsalPanels(built,dorsal,m.dorsalFinish);
      if(!fullDetail&&finishDockingFixtures)applyDockingFixtures(built,m.dorsalFinish,finishOuterBelt?slopingBeltFixtures:undefined);
      if(beltEdges)applyBeltEdges(built,beltEdges,m.dorsalFinish);
      if(grilles)applyRimGrilles(built,grilles,m.grilleFinish);
      if(goldCastings)applyGoldCastings(built,goldCastings);
      if(trays)applyDorsalTrays(built,trays,m.dorsalTrayFinish);
      if(ventralTrays)applyVentralTrays(built,ventralTrays,m.dorsalTrayFinish);
      if(!fullDetail&&finishPrimaryReceiverMetal)applyPrimaryReceiverMetal(built);
      if(housings)applyGrilleHousings(built,housings);
      if(pocketHandedness)reflectDockingPockets(built,pocketHandedness);
      if(!fullDetail&&finishOuterBelt)fitOuterBelt(built);
      if(!fullDetail&&finishDockingRootShelf)fitDockingRootShelf(built);
      if(fairingLids)finishFairingLids(built,fairingLids);
      if(jawGuides)finishJawGuides(built,jawGuides,m);
      if(!fullDetail)addApronWashers(built);
      built.add(ventralHull(m));
    }
    if(name==='Habitat ring'){
      const fixed=group('Bay covers and coamings B to F');
      for(const {pose,letter} of landings){
        const moving=docked(letter);
        const frame=collar(m,pose,letter,moving,!fullDetail,!fullDetail);
        // Keep A's coaming independently addressable for the installed
        // launch section and the Exchange window sightline.
        if(letter==='A'){built.add(frame);continue;}
        if(moving){
          // Keep the four movable leaf transforms outside the static skin.
          const cover=group(frame.name);
          cover.position.copy(frame.position);
          cover.quaternion.copy(frame.quaternion);
          cover.add(frame.getObjectByName('Bay '+letter+' pressure covers'));
          built.add(cover);
        }
        fixed.add(frame);
      }
      built.add(observationGlass(),...batch(fixed).children.slice());
    }
    if(name==='Core'){
      const promenade=root.getObjectByName('Promenade and upper core');
      cutWindows(promenade, wardroomApertures);
      if(!fullDetail && finishShoulderPaint) mergeOperationsShoulder(promenade,m);
      promenade.add(glazing(), wardroomGlazing());
      if(!fullDetail&&finishMantleSockets)applyMantleSocketImpostors(built,m);
      if(!fullDetail&&finishReactorCastingPaint)finishReactorPaint(built);
    }
    yield {root,name};
  }
}

export function station(options){
  let model;
  for(const stage of buildStages(options))model=stage.root;
  return model;
}
