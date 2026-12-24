// Upper core of the station, as [radius, height] pairs in metres, Z up.
// Heights share the station model's origin. Radii use its 143 m rim as the
// scale, so the rim width is an assumption and everything else is measured.
// See Station-core-study.md for the photographs, fit and errors.

export const skirt = [[123.7,52.0],[113,59.4],[102,66.3],[90,71.7],[80,74.6],[73.9,73.8]];

// Closed cross-sections, revolved about the station axis.
export const shoulder = [
  [142.8,48],[142.8,50],[141.4,51.2],[124.4,51.2],...skirt,[70,73],
  [70,70],[80,71.4],[90,68.4],[102,62.9],[112,56.2],[121,49.2],[121,48]
];
export const wall = [[67.6,79.4],[62.2,97.7]];
const onWall = z => [wall[0][0]+(z-wall[0][1])*(wall[1][0]-wall[0][0])/(wall[1][1]-wall[0][1]),z];
export const drum = [
  [74.4,72.6],[73.7,78.4],[68.7,79.2],wall[0],onWall(85.4),onWall(92.6),wall[1],[61.4,98.3],[56.4,98.3],[55.6,97.7],
  [55.2,95],[34,92.4],[33,91.6],[32.6,81],[11,81],[11,79],[30.4,79],[30.8,89.4],[54,92],[60.5,79],[69,72.6]
];
// Plain column between the well floor and the sensor arms.
export const neck = [[12.6,80.2],[12.6,104.6],[12.1,105.2],[12.1,119.5],[9,119.5],[9,80.2]];
// The cone carries the neck down into the well. Its top meets the cast skirt.
export const cone = [[21.8,80.4],[19.3,91.6],[12.2,91.6],[12.2,80.4]];
// Drawn joints: six up each bay of the wall, twenty across the sunken roof.
export const joint = {wide:.24,rise:.05,sink:.5,wall:[3,9,15,21,27,33],roof:20};
// Low arches on the foot band, one under each window.
export const arch = {half:3.2,tall:3.7,edge:.75,base:74.1,rise:.5,eye:[1.75,1.15],steps:16};

// Upright buttress, extruded sideways. The foot stands on the skirt and the
// arm turns inwards over the drum.
export const buttress = [
  [79,72.6],[79,76],[76.2,83.5],[72.4,84],[66.7,102],[51,102],[50,97.2],[60,96],[66,80],[70,72.6]
];

export const ramp = {count:6,offset:0,foot:10,top:7.2,from:122.6,to:89,bed:.15,slats:14,slat:.55,rail:1.1,edge:1.1};
export const plating = {from:123.4,to:94,gap:.3,rise:.55};
export const ledge = {count:24,from:139.6,to:126.4,gap:.35,rise:.2,height:51.2};
export const cover = {pitch:10,radius:100,size:3.9,rise:1.5,socket:4.7};
export const buttresses = {count:10,offset:24,width:2.6};
export const port = {perBay:5,pitch:6,height:89,wide:1.75,tall:2.95,depth:1.3,steps:28};
