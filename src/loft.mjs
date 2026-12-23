// Connect equal-length perimeter loops. Each end needs a clear path from
// its mean point to every edge. Reverse winding when mirroring the shape.
export function loft(name, loops, reverse = false) {
  const n = loops[0]?.length;
  if (loops.length < 2 || n < 3 || loops.some(row =>
    row.length !== n || row.some(p => p.length !== 3 || !p.every(Number.isFinite)))) {
    throw new RangeError('Expected two or more matching rings of finite 3D points');
  }
  const vertices = loops.flat();
  const triangles = [];
  const face = (a,b,c) => triangles.push(reverse ? [a,c,b] : [a,b,c]);
  for (let row = 1; row < loops.length; row++) {
    for (let i = 0; i < n; i++) {
      const a = (row-1)*n+i, b = (row-1)*n+(i+1)%n;
      face(a,b,a+n);
      face(b,b+n,a+n);
    }
  }
  for (const row of [0, loops.length-1]) {
    const center = vertices.length;
    vertices.push([0,1,2].map(k => loops[row].reduce((sum,p) => sum+p[k],0)/n));
    for (let i = 0; i < n; i++) {
      const a = row*n+i, b = row*n+(i+1)%n;
      if (row === 0) face(center,b,a);
      else face(center,a,b);
    }
  }
  return {name,vertices,triangles};
}
