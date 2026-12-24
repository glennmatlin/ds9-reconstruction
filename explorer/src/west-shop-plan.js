import {midpoint} from './stage.js';

const front=[[-14.3,-5.2],[-10.65,-6.19]];
const center=midpoint(...front);
const width=Math.hypot(front[1][0]-front[0][0],front[1][1]-front[0][1]);
const tangent=front[1].map((v,i)=>(v-front[0][i])/width);
export const westShopPoint=(across,depth)=>[
  center[0]+tangent[0]*across+tangent[1]*depth,
  center[1]+tangent[1]*across-tangent[0]*depth
];

// The left wall meets the school passage. Its returns align to the corridor and street edges.
const backing=[[-8.798026002766251,-7.228282080924856],[-9.622840940525588,-9.025368786127169],[-10.997532503457816,-8.146793063583816],[-12.56860857538036,-10.343232369942198],[-14.178961549100968,-9.225045086705203],[-14.650284370677733,-9.624397687861272],[-17.517498201936377,-8.186728323699423]];
export const westShop={
  name:'West shop',
  front,
  outline:[...front,...backing,[-16.96,-5.34],[-15.77,-4.02]],
  portal:{width:1.8,height:2.58,center},
  round:{point:[-15.632206915629324,-7.348087861271678],radius:.80},
  counter:[[-16.771237067773168,-6.110094797687862],[-14.53245366528354,-6.749058959537573],[-14.689561272475796,-5.471130635838151],[-16.14280663900415,-5.031842774566474]],
  height:3.12
};

export const westShopPath=[
  westShopPoint(0,-1.60),center,westShopPoint(0,1.74),westShopPoint(-.35,3.38)
];
export const westShopView={
  name:westShop.name,
  point:westShopPoint(.36,1.17),
  target:[-15.907145228215768,-7.667569942196533],
  pitch:-.11
};
