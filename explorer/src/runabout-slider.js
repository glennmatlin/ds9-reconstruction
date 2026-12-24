const sliderPrefix='Danube 09 / Slider ';

export function hatchSurface(payload){
  if(payload.parts.some(p=>p.name.startsWith(sliderPrefix)))throw Error('Sliding hatch belongs in its separate surface');
  if(!Object.hasOwn(payload,'hatch'))return null;
  const {parts,meshes,triangles}=payload.hatch;
  if(!Array.isArray(parts)||!Number.isSafeInteger(meshes)||meshes<1||parts.length!==meshes||
    !Number.isSafeInteger(triangles)||triangles<1)throw Error('Invalid closed hatch surface');
  const names=parts.map(p=>p.name);
  if(names.some(name=>!name.startsWith(sliderPrefix))||new Set(names).size!==meshes)throw Error('Invalid slider part names');
  const {format,source_sha256,materials,stencil}=payload;
  return {format,source_sha256,materials,stencil,parts,meshes,triangles};
}

// The reopened shutter vertices are ship-local at the closed pose. Each
// cloned child cancels the stock leaf transform and follows its original
// straight translation. The decoded geometric buffers stay shared.
export function installSlider(ship,model){
  const leaf=ship.body.getObjectByName('Port cabin hatch');
  if(!leaf)throw Error('Missing sliding hatch');
  const initial=leaf.position.clone();
  ship.close(1);
  leaf.updateMatrix();
  const inverse=leaf.matrix.clone().invert();
  leaf.clear();
  for(const part of model.children)for(const mesh of part.children){
    const copy=mesh.clone(false);
    copy.name=part.name;
    copy.receiveShadow=true;copy.castShadow=!copy.material.transparent;
    copy.applyMatrix4(inverse);
    leaf.add(copy);
  }
  leaf.position.copy(initial);
  leaf.updateMatrix();
  return leaf;
}
