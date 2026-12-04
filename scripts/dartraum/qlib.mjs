import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mergeDocuments, dedup, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer'; import fs from 'fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const S='/tmp/claude-0/assets-check/Ducz.CharacterCreator/public/models/';
const sets = {
  male: { base: 'Casual_2', files: { Casual_2:'BLFH', Casual_Hoodie:'BLH', Suit:'BLFH', Beach:'BLFH', Punk:'BLFH', Adventurer:'H', Farmer:'H', King:'H', Worker:'H', Witch:'H@Female' } },
  female: { base: 'Casual', files: { Casual:'BLFH', Suit:'BLFH', Punk:'BLFH', Formal:'BLFH', Soldier:'H', SciFi:'H', Adventurer:'H', Medieval:'H', Witch:'H', Worker:'H', Farmer:'H@Male', King:'H@Male' } },
};
const PART = { Body:'B', Legs:'L', Feet:'F', Head:'H' };
// kleine 4x4-Matrix-Helfer (spaltenweise wie glTF)
const mget = (a, i) => Array.from(a.slice(i * 16, i * 16 + 16));
const mmul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c*4+r] += a[k*4+r] * b[c*4+k]; return o; };
const minv = (m) => { // nur Rotation+Verschiebung+Skalierung: allgemeine Inverse über Gauss
  const a = [...m], inv = [1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]; const at=(M,r,c)=>M[c*4+r], set=(M,r,c,v)=>{M[c*4+r]=v;};
  for (let c=0;c<4;c++){ let p=c; for(let r=c+1;r<4;r++) if(Math.abs(at(a,r,c))>Math.abs(at(a,p,c))) p=r;
    for(let k=0;k<4;k++){ const t=at(a,c,k); set(a,c,k,at(a,p,k)); set(a,p,k,t); const u=at(inv,c,k); set(inv,c,k,at(inv,p,k)); set(inv,p,k,u); }
    const d=at(a,c,c); for(let k=0;k<4;k++){ set(a,c,k,at(a,c,k)/d); set(inv,c,k,at(inv,c,k)/d); }
    for(let r=0;r<4;r++) if(r!==c){ const f=at(a,r,c); for(let k=0;k<4;k++){ set(a,r,k,at(a,r,k)-f*at(a,c,k)); set(inv,r,k,at(inv,r,k)-f*at(inv,c,k)); } } }
  return inv; };
const xf = (m, v, w) => [0,1,2].map(r => m[r]*v[0] + m[4+r]*v[1] + m[8+r]*v[2] + m[12+r]*w);
// Kopfbreite im Kopfknochen-Raum (aus dem Hautnetz des Grundkopfs)
async function headWidth(file) {
  const d = await io.read(file); const sk = d.getRoot().listSkins()[0]; const hi = sk.listJoints().findIndex(j => j.getName() === 'Head');
  const ibm = mget(sk.getInverseBindMatrices().getArray(), hi); let mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9];
  for (const n of d.getRoot().listNodes()) if (n.getMesh() && /_Head$/.test(n.getName())) for (const p of n.getMesh().listPrimitives()) {
    if (p.getMaterial()?.getName() !== 'Skin') continue; const P = p.getAttribute('POSITION').getArray();
    for (let i=0;i<P.length;i+=3){ const v = xf(ibm,[P[i],P[i+1],P[i+2]],1); for(let k=0;k<3;k++){ mn[k]=Math.min(mn[k],v[k]); mx[k]=Math.max(mx[k],v[k]); } } }
  return [mx[0]-mn[0], mx[1]-mn[1], mx[2]-mn[2]];
}
const HW = { male: await headWidth(S+'Male/Casual_2.glb'), female: await headWidth(S+'Female/Casual.glb') };
console.log('head sizes', HW);
for (const [g, cfg] of Object.entries(sets)) {
  const dir = S + (g==='male'?'Male/':'Female/');
  const doc = await io.read(dir + cfg.base + '.glb');
  const root = doc.getRoot(); const skin = root.listSkins()[0];
  const ibm0 = skin.getInverseBindMatrices().getArray();
  for (const a of root.listAnimations()) a.dispose();
  // Teile der Basis umbenennen / entfernen
  const keep = (file, node) => { const p = node.getName().split('_').pop(); const want = cfg.files[file] ?? ''; return PART[p] && want.includes(PART[p]) ? p : null; };
  for (const n of root.listNodes()) if (n.getMesh()) { const p = keep(cfg.base, n); if (!p) { n.getMesh().dispose(); n.dispose(); } else n.setName(`${p}_${cfg.base}`); }
  const scene = root.listScenes()[0];
  const parentOf = root.listNodes().find(n => n.listChildren().some(c => c.getName().startsWith('Body_') || c.getName().startsWith('Head_'))) ;
  for (const file of Object.keys(cfg.files)) {
    if (file === cfg.base) continue;
    const spec = cfg.files[file], cross = spec.includes('@') ? spec.split('@')[1] : null;
    const src = await io.read((cross ? S + cross + '/' : dir) + file + '.glb');
    const sskin = src.getRoot().listSkins()[0]; const ibm = sskin.getInverseBindMatrices().getArray();
    let diff = 0; for (let i = 0; i < ibm.length; i++) diff = Math.max(diff, Math.abs(ibm[i] - ibm0[i]));
    const jn = sskin.listJoints().map(j=>j.getName()).join(), j0 = skin.listJoints().map(j=>j.getName()).join();
    console.log(g, file, 'ibm diff', diff.toFixed(4), jn===j0 ? 'same joints' : 'JOINTS DIFFER');
    if (cross) {
      // Teil eines Kopfes des anderen Geschlechts: in den Kopfknochen-Raum, auf die Kopfgröße skaliert, und in den Bindungsraum dieser Figur
      const hi = sskin.listJoints().findIndex(j => j.getName() === 'Head');
      const Ms = mget(ibm, hi), Mt = mget(ibm0, hi);
      const from = cross === 'Male' ? HW.male : HW.female, to = g === 'male' ? HW.male : HW.female;
      const sc = [to[0]/from[0], to[1]/from[1], to[2]/from[2]].map(x => x); const k = (sc[0] + sc[2]) / 2;
      const Sm = [k,0,0,0, 0,k,0,0, 0,0,k,0, 0,0,0,1];
      const T = mmul(minv(Mt), mmul(Sm, Ms));
      console.log('  cross', file, 'scale', k.toFixed(3));
      const HATM = { Witch: ['Purple','Gold'], Farmer: ['Beige','Red'], King: ['Gold'] }[file] ?? [];
      for (const n of src.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) if (!HATM.includes(p.getMaterial()?.getName())) p.dispose();
      const done = new Set();
      for (const n of src.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) {
        const pa = p.getAttribute('POSITION'); if (pa && !done.has(pa)) { done.add(pa); const P = pa.getArray().slice(); for (let i=0;i<P.length;i+=3){ const v = xf(T,[P[i],P[i+1],P[i+2]],1); P[i]=v[0];P[i+1]=v[1];P[i+2]=v[2]; } pa.setArray(P); }
        const na = p.getAttribute('NORMAL'); if (na && !done.has(na)) { done.add(na); const N = na.getArray().slice(); for (let i=0;i<N.length;i+=3){ const v = xf(T,[N[i],N[i+1],N[i+2]],0); const l=Math.hypot(...v)||1; N[i]=v[0]/l;N[i+1]=v[1]/l;N[i+2]=v[2]/l; } na.setArray(N); }
      }
    }
    const map = mergeDocuments(doc, src);
    const sScene = map.get(src.getRoot().listScenes()[0]);
    for (const n of src.getRoot().listNodes()) {
      if (!n.getMesh()) continue; const p = keep(file, n); const nn = map.get(n);
      nn.getParentNode()?.removeChild(nn); sScene.removeChild(nn);
      if (!p) { nn.dispose(); continue; }
      nn.setName(`${p}_${file}`); nn.setSkin(skin);
      (parentOf ?? scene).addChild(nn);
    }
    // restliche Knochen/Szene der Quelle wegwerfen
    for (const c of sScene.listChildren()) c.dispose(); sScene.dispose();
    for (const s of root.listSkins()) if (s !== skin) s.dispose();
  }
  for (const a of root.listAnimations()) { for (const s of a.listSamplers()) { s.getInput()?.dispose(); s.getOutput()?.dispose(); s.dispose(); } for (const c of a.listChannels()) c.dispose(); a.dispose(); }
  for (const b of root.listBuffers().slice(1)) b.dispose();
  for (const a of root.listAccessors()) a.setBuffer(root.listBuffers()[0]);
  await doc.transform(dedup({ propertyTypes: ['Accessor','Mesh','Texture'] }), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = `/home/user/score26/public/models/dartraum/q-${g}.glb`;
  await io.write(out, doc);
  console.log(out, fs.statSync(out).size, root.listNodes().filter(n=>n.getMesh()).map(n=>n.getName()).join(' '), 'mats', root.listMaterials().map(m=>m.getName()).join(','));
}
