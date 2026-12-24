import {buildStages} from './station.js';
import {elevation,hullGrade,innerGrade} from './elevations.js';
import {gradeMesh} from './grade-mesh.js';
import {addHabitatCrossings} from './habitat-crossing115.js';
import {finishCrossoverFlanks} from './crossover-flank116.js';

// Keep cutters and dimensions in the local frames used in the detail
// drawings. Convert each completed part exactly once before publishing.
export function* assembledStages(options){
  for(const step of buildStages(options)){
    const {root,name}=step,part=root.children.at(-1);
    root.userData.elevation=elevation;
    if(name==='Core')part.position.y+=elevation.core;
    if(name==='Habitat ring')part.position.y+=elevation.habitat;
    if(name==='Crossovers'){
      for(const arm of part.children){
        const profile=arm.name.startsWith('Core link')?innerGrade:hullGrade;
        arm.traverse(o=>{
          if(o.isMesh)gradeMesh(o,profile);
        });
      }
      if(!options?.fullDetail){
        addHabitatCrossings(part);
        finishCrossoverFlanks(part);
      }
    }
    part.updateWorldMatrix(true,true);
    yield step;
  }
}

export function assembledStation(options){
  let model;
  for(const {root} of assembledStages(options))model=root;
  return model;
}
