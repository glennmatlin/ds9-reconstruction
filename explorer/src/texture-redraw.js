// A shared image loader finishes its own texture update before the manager
// completes the batch. Invalidate the idle station view once per batch.
export function redrawAfterTextureBatch(manager,invalidate){
  const previous=manager.onLoad;
  manager.onLoad=function(...args){
    previous?.apply(this,args);
    invalidate();
  };
}
