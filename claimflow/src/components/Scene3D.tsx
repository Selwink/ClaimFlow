/** Floating 3D shapes behind the whole app (glass cubes, rings, coins, spheres). Only visible with the 3D style on. */
export function Scene3D() {
  const kub = <><i /><i /><i /><i /><i /><i /></>;
  const munt = <>{Array.from({ length: 8 }, (_, n) => <i key={n} style={{ ["--n" as string]: n }} />)}<b>€</b></>;
  return (
    <div className="s3" aria-hidden="true">
      <div className="s3-d s3-a"><div className="s3-kub">{kub}</div></div>
      <div className="s3-d s3-b"><div className="s3-ring" /></div>
      <div className="s3-d s3-c"><div className="s3-munt">{munt}</div></div>
      <div className="s3-d s3-e"><span className="s3-bol" /></div>
      <div className="s3-d s3-f"><div className="s3-kub s3-klein">{kub}</div></div>
      <div className="s3-d s3-g"><span className="s3-bol s3-paars" /></div>
      <div className="s3-d s3-h"><div className="s3-ring s3-geel" /></div>
    </div>
  );
}
