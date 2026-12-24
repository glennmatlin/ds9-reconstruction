import {cafe,midpoint} from './stage.js';

// Fitted dining tables and service bank.
export const replimatTables=[
  {name:'Replimat large round table',point:[16.26063734439834,-7.747440462427747],radius:0.8634125648590091,seats:[-1.95,1.87,-2.64]},
  {name:'Replimat north café table',point:[12.804269986168741,-9.54452716763006],radius:0.4594305390992892,seats:[0]},
  {name:'Replimat middle café table',point:[11.979455048409406,-8.34646936416185],radius:0.46339114719497276,seats:[.08]},
  {name:'Replimat south café table',point:[13.236315905947441,-7.348087861271678],radius:0.47131236338633986,seats:[-1.02]},
];

const recess=[[11.586686030428769,-11.022131791907515],[12.882823789764869,-10.622779190751446]];
const [x]=midpoint(...recess);
const [a,b]=cafe.slice(3,5);
const rise=(b[1]-a[1])/(b[0]-a[0]);
const back=a[1]+(x-a[0])*rise;
export const replimatBank={
  point:[x,back+.357],
  angle:-Math.atan(rise),
  width:recess[1][0]-recess[0][0]+.034,
};
export const replimatEntry=midpoint(cafe[0],cafe.at(-1));
export const replimatRoutes={
  replicators:[replimatEntry,[10.16,-6.68],[10.50,-7.60],[10.58,-8.48],
    [10.90,-9.33],[11.46,-9.90],[12.16,-10.11]],
  dining:[replimatEntry,[10.16,-6.68],[10.60,-7.06],[11.45,-6.84],
    [12.46,-6.67],[13.63,-6.47],[14.41,-6.54],[14.83,-7.04],[15.03,-7.56]],
};
