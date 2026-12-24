import {elevation} from './elevations.js';
import {grilleStart,grilleEnd,grillePhase} from './reactor-shell.js';

const rootName='Lower core and fusion reactor';
const roles=['Titanium','Pale alloy','Oxidized metal'];
const treatments={
  soffit:[.70,.67,.63],
  belt:[.90,.87,.82],
  neck:[.82,.79,.74]
};
const rgb=values=>'vec3('+values.join(',')+')';

function finish(stock){
  const material=stock.clone();
  const previous=stock.onBeforeCompile,cache=stock.customProgramCacheKey();
  material.userData.reactorPaint=true;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(stock,shader,renderer);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        varying vec3 reactorPaintPosition;
        varying vec3 reactorPaintNormal;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        reactorPaintPosition=position;
        reactorPaintNormal=normal;`);
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 reactorPaintPosition;
        varying vec3 reactorPaintNormal;`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float reactorRadius=length(reactorPaintPosition.xz);
        float reactorWorldHeight=reactorPaintPosition.y+${elevation.core};
        float reactorNormalY=normalize(reactorPaintNormal).y;
        float reactorGrilleBearing=abs(mod(atan(reactorPaintPosition.z,reactorPaintPosition.x)
          -(${grillePhase})+0.2617994,0.5235988)-0.2617994);
        float reactorWellDepth=reactorPaintPosition.y+159.2-(reactorRadius-${grilleStart})*0.366;
        bool reactorInsideGrille=reactorRadius>${grilleStart}&&reactorRadius<${grilleEnd}
          &&reactorGrilleBearing<0.15708&&reactorWellDepth>0.22&&reactorWellDepth<1.6;
        if(reactorInsideGrille){
          diffuseColor.rgb=reactorGrilleBearing<0.012?vec3(.083,.080,.077):vec3(.123,.113,.102);
        }else if(reactorNormalY<-.25&&reactorRadius>21.0&&reactorRadius<72.0
          &&reactorWorldHeight<-120.0){
          diffuseColor.rgb*=${rgb(treatments.soffit)};
        }else if(reactorRadius>72.0&&reactorRadius<=73.45&&reactorWorldHeight>-116.2
          &&reactorWorldHeight<-105.5&&abs(reactorNormalY)<.2){
          diffuseColor.rgb*=${rgb(treatments.belt)};
        }else if(reactorRadius<30.0&&reactorWorldHeight>-96.8&&reactorWorldHeight<-63.4
          &&abs(reactorNormalY)<.2){
          diffuseColor.rgb*=${rgb(treatments.neck)};
        }`);
  };
  material.customProgramCacheKey=()=>cache+' / painted reactor casting v1';
  return material;
}

// Batching and passage cuts are already complete. Preserve the same native
// geometry and draw list, including the recess linings and axial glazing.
export function finishReactorPaint(core){
  const root=core.getObjectByName(rootName);
  if(!root)throw Error('Missing lower core casting');
  for(const role of roles){
    const name=rootName+' / '+role,mesh=root.getObjectByName(name);
    if(!mesh?.isMesh||mesh.material.name!==role||mesh.material.userData.reactorPaint)
      throw Error('Unexpected reactor paint carrier '+name);
    mesh.material=finish(mesh.material);
  }
}
