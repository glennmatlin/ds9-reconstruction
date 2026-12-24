export function stationFinish(data){
  const {format,source_sha256,crest,valley,receiver}=data;
  const image=Buffer.from(receiver,'base64');
  if(format!=='station-finish-1'||!(/^[0-9a-f]{64}$/.test(source_sha256))||
      !Number.isFinite(crest)||!(crest>0&&crest<1)||!Number.isFinite(valley)||!(valley<0&&valley>-1)||
      image.length<33||image.toString('hex',0,8)!=='89504e470d0a1a0a'||image.readUInt32BE(16)!==512||
      image.readUInt32BE(20)!==512||image.toString('base64')!==receiver){
    throw Error('Expected checked station rack offsets and a 512 px receiver field');
  }
  return {name:'station-finish',setup(builder){
    builder.onLoad({filter:/rack-offsets\.json$/},()=>({loader:'json',contents:JSON.stringify({crest,valley})}));
    builder.onLoad({filter:/primary-receiver118-map-data\.js$/},()=>({
      loader:'js',contents:'export const receiver118PNG='+JSON.stringify(receiver)+';'
    }));
  }};
}
