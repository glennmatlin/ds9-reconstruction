import {group,batch} from './parts.js';
import {finishes} from './interior-finishes.js';
import {locate} from './ring-layout.js';
import {shops} from './promenade-plan.js';
import {furnishOffices} from './market-offices.js';
import {furnishTrade} from './market-trade.js';
import {furnishRetail} from './market-retail.js';
import {furnishCafe} from './market-cafe.js';

const palette=finishes();
function build(site){
  const {id}=site;
  const g=group(site.name+' fit out'),walls=[];
  const furnish=['deli','planet','grocer','florist'].includes(id)?furnishCafe:
    ['gravity','gym','eva','propulsion','mining'].includes(id)?furnishTrade:
      ['barber','gems','gift','store'].includes(id)?furnishRetail:furnishOffices;
  const {path,view,target,pitch}=furnish(g,palette,id,(...edge)=>walls.push(edge));
  const at=([u,d])=>locate(site,u,d);
  const point=at(view),aim=at(target);
  const yaw=Math.atan2(point[0]-aim[0],point[1]-aim[1]);
  const stop={name:site.name,point,yaw,pitch,level:0,section:'Promenade'};
  return {site,mesh:batch(g),path:path.map(at),stop,aim,walls};
}

export const tradingFloor=shops.map(build);
export const tradeStops=tradingFloor.map(fit=>fit.stop);
export function furnishShop(site,g,wall){
  const fit=tradingFloor.find(f=>f.site===site);
  g.add(fit.mesh.clone());
  for(const edge of fit.walls)wall(...edge);
}
