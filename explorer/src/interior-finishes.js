import * as T from 'three';

export function finishes(){
  const metal=(name,color,metalness=0.25,roughness=0.59)=>new T.MeshStandardMaterial({
    name,color,metalness,roughness,side:T.DoubleSide
  });
  const lit=(name,color)=>new T.MeshStandardMaterial({
    name,color,emissive:color,emissiveIntensity:1.7,side:T.DoubleSide
  });
  return {
    charcoal:metal('Blackened trim',0x302934),wall:metal('Promenade panels',0x99816e),
    metal:metal('Brushed pewter',0x807d81,0.38),brass:metal('Polished brass',0xd2a35a,0.48),
    bronze:metal('Aged bronze',0x875137),rust:metal('Oxide enamel',0x753524),
    trim:metal('Ivory alloy',0xd2bfa0),glassDark:metal('Tinted panels',0x122234,0.22,0.50),
    amber:lit('Guide strip',0xffa43a),luminous:lit('Ceiling light',0xffe7b8),
    teal:lit('Turquoise display',0x40cfcb),red:lit('Red indicator',0xff4736),
    deck:metal('Slate deck',0x564d50,0.13,0.69),tile:metal('Walkway inset',0x695c55,0.2,0.53),
    ink:metal('Tile joint',0x2c2324),cream:metal('Aisle edge',0xab9473),
  };
}
