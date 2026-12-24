import {locate,family} from './ring-layout.js';

export {family};
export {familyPanes} from './family-bays.js';
export function familyPlace([u,d]){
  return locate(family,u,d);
}

export const familyViews=[
  {name:'Family quarters',point:[.55,2.50],target:[-.43,9.60],pitch:-.071},
  {name:'Window aisle',point:[0,12.98],target:[0,15.65],pitch:.014},
  {name:'Window bedroom',point:[-6.45,12.30],target:[-6.52,14.65],pitch:-.060},
  {name:'Private bedroom',point:[6.45,12.30],target:[6.28,10.31],pitch:-.088},
  {name:'Family galley',point:[-3.23,2.15],target:[-2.82,.91],pitch:-.155},
  {name:'Dining alcove',point:[-2.10,10.68],target:[-3.37,10.68],pitch:-.138},
  {name:'Study nook',point:[2.20,11.57],target:[3.89,11.43],pitch:-.108},
  {name:'Family washroom',point:[-5.73,1.79],target:[-5.95,.70],pitch:-.144},
];
const [entry,front,bedroom,privateRoom,galley,dining,study,washroom]=familyViews.map(view=>view.point);

export const familyWalk=[
  [0,-2.40],[0,-.50],[0,1.14],entry,[-1.37,2.15],galley,[-4.68,1.79],washroom,
  [-4.68,1.79],[-1.39,2.15],[-1.10,4.57],[-2.06,5.40],[-2.07,9.52],
  dining,[-2.11,11.74],[-2.16,12.36],[-4.89,12.36],bedroom,[-4.89,12.36],
  [-2.20,12.42],[-2.02,12.97],front,[1.97,12.99],[2.10,12.60],[4.89,12.38],
  privateRoom,[4.89,12.38],[2.22,12.31],study,[2.06,9.45],[2.07,5.20],
  [2.82,2.13],[4.68,1.79],[5.74,1.79],[4.68,1.79],[2.82,2.13],[1.68,2.18],
  [0,1.14],[0,-.50],[0,-2.40],
];
