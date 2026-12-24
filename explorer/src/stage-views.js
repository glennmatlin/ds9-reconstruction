import {westShopView} from './west-shop-plan.js';
import {landingHigh,spiralHub,stairApproach} from './spiral-plan.js';

function view(name,point,target,pitch,level=0){
  const yaw=Math.atan2(point[0]-target[0],point[1]-target[1]);
  return {name,point,yaw,pitch,level};
}

export const kioskStart=view('East airlock kiosk',[10.95,-2.44],[12.26,-1.14],-.395);
export const shopStart=view(westShopView.name,westShopView.point,westShopView.target,westShopView.pitch);
export const stageViews=[
  view('Quark’s street pier',[-1.39,2.86],[.044,.01],.009),
  view('West spiral',stairApproach(-1)[4],spiralHub(-1),.102),
  view('East spiral',stairApproach(1)[4],spiralHub(1),.096),
  view('Across the balcony',landingHigh(-1),[3.26,-8.51],-.175,2),
  view('Promenade window bays',[-7.24,1.5],[.1,5.32],.055,1),
  view('Gallery rail',[3.26,-.77],[-3.84,5.22],.414)
];
