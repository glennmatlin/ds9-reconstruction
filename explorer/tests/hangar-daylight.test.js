import assert from 'node:assert/strict';
import test from 'node:test';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import {interior,interiorLights} from '../src/interior.js';
import {placeDecks} from '../src/place-decks.js';
import {deck} from '../src/ring-layout.js';

test('closed hangars block exterior lights until a ship clears its own roof',()=>{
  const rooms=interior(),camera=new PerspectiveCamera();
  camera.position.set(0,0,0);
  for(const rise of [0,35]){
    const scene=new Scene();
    if(rise)placeDecks(rooms);
    scene.add(rooms.root);
    const light=interiorLights(scene,rooms);
    const daylight=scene.children.filter(o=>o.isDirectionalLight);
    assert.equal(daylight.length,2);
    for(const {station,body} of rooms.network.launch.fleet){
      const base=body.position.y;
      const parked=body.getWorldPosition(new Vector3()).y;
      assert.ok(Math.abs(parked-deck-rise)<1e-5,station.letter+' parking height');
      for(const [bayY,fraction] of [[deck,0],[17,0],[25.5,.5],[34,1],[45,1],[deck,0]]){
        body.position.y=base+bayY-deck;
        light(camera,station.letter);
        for(const [i,power] of [2.61,1.92].entries()){
          assert.ok(Math.abs(daylight[i].intensity-fraction*power)<1e-5,
            station.letter+' at bay height '+bayY+' above '+rise+' m, got '+daylight[i].intensity);
        }
      }
      body.position.y=base;
    }
    scene.remove(rooms.root);
  }
});
