// Interior anchors in metres on the local XZ deck plane.
export const airlock=[[-15.907145228215768,-3.0350797687861277],
  [-14.139684647302905,-0.638964161849711],
  [-16.182083540802214,1.2379930635838152],
  [-18.06737482710927,-1.0383167630057804]];
// Opposite vestibule faces.
export const secondAirlock=[[17.046175380359614,-3.1149502890173415],[14.925222683264177,-0.8386404624277457],[17.00689847856155,1.0782520231213875],[19.08857427385892,-1.1980578034682083]];
export const pierShoulder=side=>side<0?[-1.5907145228215769,0.10383167630057895]:[0.8837302904564316,0.10383167630057895];
export const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
// Inner edges of the straight lift sills.
// The outer 3.88 m width includes the two pockets for sliding leaves.
export const streetLifts=[
  [[-7.250516071922546,-4.209176416184972],[-5.805126085753802,-3.370535953757225]],
  [[6.56709798063624,-3.402484161849711],[8.091041770401107,-4.320995144508671]]
].map(([a,b])=>{
  const center=midpoint(a,b);
  const angle=Math.atan2(a[1]-b[1],b[0]-a[0]);
  const width=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const edges=[-1.94,1.94].map(u=>[center[0]+u*Math.cos(angle),center[1]-u*Math.sin(angle)]);
  return {angle,width,center,edges};
});
export const spawn=midpoint(airlock[0],airlock[2]);

// Use the two concourse edges as the public thresholds. Small recesses are simplified.
// The two short returns beside the entrances adapt to the working street.
export const lowerEdge=[airlock[1],[-12.3,1.13],[-7.6,3.29],[-4.1,4.08],[0,4.32],[5.5,3.82],[9.69,2.62],secondAirlock[1]];
// The public seam stays on the concourse guide. The facade has a stepped backing.
export const templeFace=[[-4.399013001383126,4.752295953757226],[-1.0997532503457814,5.311389595375723]];
const templeBack=[[-1.2961377593360996,6.908800000000001],[-2.2387834024896267,6.749058959537573],[-2.199506500691563,6.3896416184971105],[-2.6315524204702627,6.309771098265896],[-2.827936929460581,6.78899421965318],[-3.5349211618257264,6.629253179190752],
  [-3.6134749654218536,6.110094797687862],[-4.0455208852005535,6.030224277456648],[-4.12407468879668,6.469512138728325],[-4.713228215767635,6.309771098265896]];
export const temple=[lowerEdge[3],lowerEdge[4],templeFace[1],...templeBack,templeFace[0]];
// The rear returns clear the existing shop and the direct lift.
export const cafe=[streetLifts[1].edges[1],[8.74,-6.90],[8.75,-9.59],[9.14,-10.82],[14.38,-11.21],
  [17.75,-9.65],[17.05,-6.36],[15.68,-5.02],[11.25,-6.10]];
export const suites=[
  {id:'infirmary',title:'Infirmary',span:1.64,outline:[lowerEdge[1],lowerEdge[2],[-6.72,3.75],
    ...[[-6.3628580912863075,4.712360693641619],[-6.519965698478562,5.910418497109827],[-7.462611341632089,6.669188439306359],[-9.033687413554635,6.948735260115607],[-10.879701798063625,6.908800000000001],[-11.861624343015215,6.0701595375722555],[-12.097285753803597,6.908800000000001],[-13.354146611341633,7.028605780346822],[-13.55053112033195,6.110094797687862],
      [-14.925222683264177,5.551001156069365],[-15.907145228215768,5.391260115606937],[-16.967621576763484,4.672425433526012],[-16.299914246196405,4.113331791907515],[-15.71076071922545,2.795468208092486]],[-13.65,3.02]]},
  {id:'security',title:'Security office',span:1.90,outline:[lowerEdge[6],lowerEdge[7],[14.51,0.90],
    ...[[15.435822406639005,2.0766335260115607],[16.49629875518672,2.915273988439307],[16.103529737206085,4.31300809248555],[16.417744951590596,4.83216647398844],[13.707638727524206,6.828929479768787],[13.354146611341633,6.309771098265896],[11.979455048409406,6.150030057803469],[11.193917012448134,3.953590751445087],[10.29054827109267,3.1948208092485553]]]},
];
export function inRoom([x,z],outline){
  let inside=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const [u,v]=outline[i],[s,t]=outline[j];
    if((v>z)!==(t>z) && x<u+(s-u)*(z-v)/(t-v))inside=!inside;
  }
  return inside;
}
