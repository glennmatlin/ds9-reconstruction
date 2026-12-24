function stop(name,point,target,pitch){
  const yaw=Math.atan2(point[0]-target[0],point[1]-target[1]);
  return {name,point,yaw,pitch,level:3,section:'Command'};
}

export const opsViews=[
  stop('Command table',[0,2.16],[0,-1.1],-.19),
  stop('West lift landing',[-4.36,-.87],[.5,.9],-.13),
  stop('East lift stairs',[1.97,-.87],[5.13,-.87],.132),
  stop('Duty stations',[1.61,4.67],[3.66,1.52],-.104),
  stop('Operations from the office',[0,9.70],[0,2.05],-.145),
  stop('Office desk',[2.58,8.56],[-.28,8.31],-.206)
];
