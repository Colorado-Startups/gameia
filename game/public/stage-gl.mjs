// SPDX-License-Identifier: Apache-2.0
// Zero-bundler lazy WebGL PBR stage & GLB 2.0 inspector (pure Web Standards ESM).

export const MAX_GLB_BYTES = 8 * 1024 * 1024;
export const MAX_GLB_TRIANGLES = 25_000;

export const LIGHTING_PRESETS = Object.freeze({
  studio: Object.freeze({ id: 'studio', label: 'Studio', keyDir: [0.55, 0.78, 0.62], keyColor: [1, 0.99, 0.96], rimColor: [0.35, 0.72, 1], fillColor: [0.18, 0.24, 0.36], ambient: 0.28, roughness: 0.34, metallic: 0.35 }),
  dawn: Object.freeze({ id: 'dawn', label: 'Dawn', keyDir: [0.8, 0.42, 0.45], keyColor: [1, 0.78, 0.56], rimColor: [0.55, 0.66, 1], fillColor: [0.22, 0.19, 0.28], ambient: 0.24, roughness: 0.42, metallic: 0.25 }),
  forge: Object.freeze({ id: 'forge', label: 'Forge', keyDir: [-0.45, 0.82, 0.5], keyColor: [1, 0.62, 0.24], rimColor: [0.15, 0.88, 0.72], fillColor: [0.14, 0.18, 0.26], ambient: 0.2, roughness: 0.22, metallic: 0.72 }),
});

export const ARCHETYPE_STAGE_THEMES = Object.freeze({
  directory: Object.freeze({ id: 'directory', accentHex: '#0ea5e9', accentRgb: [0.06, 0.65, 0.91] }),
  calendar: Object.freeze({ id: 'calendar', accentHex: '#8b5cf6', accentRgb: [0.55, 0.36, 0.96] }),
  community: Object.freeze({ id: 'community', accentHex: '#10b981', accentRgb: [0.06, 0.73, 0.51] }),
  workflow: Object.freeze({ id: 'workflow', accentHex: '#2563eb', accentRgb: [0.15, 0.39, 0.92] }),
  custom: Object.freeze({ id: 'custom', accentHex: '#f59e0b', accentRgb: [0.96, 0.62, 0.04] }),
});

const GLTF_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

function toArrayBuffer(input) {
  if (input instanceof ArrayBuffer) return input;
  if (ArrayBuffer.isView(input)) return input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
  throw new TypeError('Expected ArrayBuffer or TypedArray for GLB inspection');
}

function readAccessorBounds(gltf, accIdx, elemBytes, binStart, binLen, expectedComp, expectedType) {
  const acc = gltf.accessors?.[accIdx], bv = acc ? gltf.bufferViews?.[acc.bufferView] : null;
  if (!acc || !bv || !Number.isInteger(acc.count) || acc.count < 0) throw new Error(`Bad GLB accessor ${accIdx}`);
  if (expectedComp !== undefined && acc.componentType !== expectedComp) throw new Error(`Bad GLB componentType ${acc.componentType} on accessor ${accIdx}`);
  if (expectedType !== undefined && acc.type !== expectedType) throw new Error(`Bad GLB type ${acc.type} on accessor ${accIdx}`);
  const bvOff = bv.byteOffset ?? 0, accOff = acc.byteOffset ?? 0;
  const stride = typeof bv.byteStride === 'number' && bv.byteStride > 0 ? bv.byteStride : elemBytes;
  if (!Number.isInteger(bvOff) || !Number.isInteger(accOff) || !Number.isInteger(stride) || bvOff < 0 || accOff < 0 || stride < elemBytes) throw new Error(`Bad GLB bounds on ${accIdx}`);
  const needed = acc.count === 0 ? 0 : accOff + (acc.count - 1) * stride + elemBytes;
  if (bvOff + needed > binLen || (typeof bv.byteLength === 'number' && needed > bv.byteLength)) throw new Error(`GLB accessor ${accIdx} exceeds binary chunk`);
  return { acc, stride, offset: binStart + bvOff + accOff };
}

function computeVertexNormals(pos, idx) {
  const n = new Float32Array(pos.length);
  const count = idx ? idx.length : Math.floor(pos.length / 3);
  for (let i = 0; i + 2 < count; i += 3) {
    const ia = (idx ? idx[i] : i) * 3, ib = (idx ? idx[i + 1] : i + 1) * 3, ic = (idx ? idx[i + 2] : i + 2) * 3;
    const ax = pos[ia], ay = pos[ia + 1], az = pos[ia + 2];
    const abx = pos[ib] - ax, aby = pos[ib + 1] - ay, abz = pos[ib + 2] - az;
    const acx = pos[ic] - ax, acy = pos[ic + 1] - ay, acz = pos[ic + 2] - az;
    const nx = aby * acz - abz * acy, ny = abz * acx - abx * acz, nz = abx * acy - aby * acx;
    n[ia] += nx; n[ia + 1] += ny; n[ia + 2] += nz;
    n[ib] += nx; n[ib + 1] += ny; n[ib + 2] += nz;
    n[ic] += nx; n[ic + 1] += ny; n[ic + 2] += nz;
  }
  for (let i = 0; i < n.length; i += 3) {
    const len = Math.hypot(n[i], n[i + 1], n[i + 2]);
    if (len > 1e-6) { n[i] /= len; n[i + 1] /= len; n[i + 2] /= len; }
    else { n[i] = 0; n[i + 1] = 1; n[i + 2] = 0; }
  }
  return n;
}

export function inspectGlbArrayBuffer(rawInput, name = 'gameia.glb') {
  const buffer = toArrayBuffer(rawInput);
  if (buffer.byteLength > MAX_GLB_BYTES) throw new Error(`GLB size ${buffer.byteLength} exceeds ${MAX_GLB_BYTES} byte limit`);
  if (buffer.byteLength < 20) throw new Error('GLB too small (< 20 bytes)');
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== GLTF_MAGIC || view.getUint32(4, true) !== 2) throw new Error('Invalid GLB 2.0 header');
  const totalLen = view.getUint32(8, true);
  if (totalLen > buffer.byteLength) throw new Error('Truncated GLB payload');
  const jsonLen = view.getUint32(12, true);
  if (view.getUint32(16, true) !== JSON_CHUNK || 20 + jsonLen > totalLen) throw new Error('Missing or truncated GLB JSON chunk');
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen)));
  const exts = [...(gltf.extensionsUsed ?? []), ...(gltf.extensionsRequired ?? [])];
  if (exts.some((e) => e === 'EXT_mesh_draco_compression' || e === 'KHR_draco_mesh_compression' || e === 'KHR_mesh_quantization')) throw new Error('Draco or quantized GLB rejected; use --no-draco');
  for (const b of gltf.buffers ?? []) if (b?.uri) throw new Error('External GLB buffer URI rejected');
  for (const im of gltf.images ?? []) if (im?.uri) throw new Error('External GLB image URI rejected');

  let binStart = 0, binLen = 0, offset = 20 + jsonLen;
  while (offset + 8 <= totalLen) {
    const cLen = view.getUint32(offset, true);
    if (view.getUint32(offset + 4, true) === BIN_CHUNK) { binLen = cLen; binStart = offset + 8; break; }
    offset += 8 + cLen;
  }
  if (binLen <= 0 || binStart + binLen > buffer.byteLength) throw new Error('Missing GLB binary chunk');

  let triangles = 0, primitiveCount = 0;
  for (const mesh of gltf.meshes ?? []) {
    for (const p of mesh.primitives ?? []) {
      primitiveCount += 1;
      if (p?.extensions?.KHR_draco_mesh_compression || p?.extensions?.EXT_mesh_draco_compression) throw new Error('Draco GLB primitive rejected; use --no-draco');
      const mode = p.mode ?? 4;
      if (mode !== 4) throw new Error(`Unsupported GLB primitive mode ${mode}; export TRIANGLES (mode 4)`);
      if (typeof p?.indices === 'number') triangles += Math.floor((gltf.accessors?.[p.indices]?.count ?? 0) / 3);
      else if (typeof p?.attributes?.POSITION === 'number') triangles += Math.floor((gltf.accessors?.[p.attributes.POSITION]?.count ?? 0) / 3);
    }
  }
  if (triangles <= 0 || triangles > MAX_GLB_TRIANGLES) throw new Error(`GLB triangles ${triangles} outside 1..${MAX_GLB_TRIANGLES} budget`);

  const prim = gltf.meshes?.[0]?.primitives?.[0];
  const posIdx = prim?.attributes?.POSITION;
  if (typeof posIdx !== 'number') throw new Error('Primary GLB primitive missing POSITION');
  const posInfo = readAccessorBounds(gltf, posIdx, 12, binStart, binLen, 5126, 'VEC3');
  if (posInfo.acc.count <= 0) throw new Error('GLB POSITION accessor is empty');
  const positionsFloat32 = new Float32Array(posInfo.acc.count * 3), vertices = [];
  for (let i = 0; i < posInfo.acc.count; i += 1) {
    const b = posInfo.offset + i * posInfo.stride;
    const x = view.getFloat32(b, true), y = view.getFloat32(b + 4, true), z = view.getFloat32(b + 8, true);
    positionsFloat32[i * 3] = x; positionsFloat32[i * 3 + 1] = y; positionsFloat32[i * 3 + 2] = z;
    vertices.push([x, y, z]);
  }

  let indices;
  const edges = [];
  if (typeof prim.indices === 'number') {
    const ct = gltf.accessors?.[prim.indices]?.componentType;
    const eb = ct === 5121 ? 1 : ct === 5123 ? 2 : ct === 5125 ? 4 : 0;
    if (!eb) throw new Error(`Unsupported GLB index componentType ${ct}`);
    const idxInfo = readAccessorBounds(gltf, prim.indices, eb, binStart, binLen);
    indices = ct === 5125 ? new Uint32Array(idxInfo.acc.count) : new Uint16Array(idxInfo.acc.count);
    for (let i = 0; i < idxInfo.acc.count; i += 1) {
      const b = idxInfo.offset + i * idxInfo.stride;
      const val = ct === 5121 ? view.getUint8(b) : ct === 5125 ? view.getUint32(b, true) : view.getUint16(b, true);
      if (val >= posInfo.acc.count) throw new Error(`GLB index ${val} out of POSITION bounds`);
      indices[i] = val;
    }
  } else {
    indices = posInfo.acc.count > 65535 ? new Uint32Array(posInfo.acc.count) : new Uint16Array(posInfo.acc.count);
    for (let i = 0; i < posInfo.acc.count; i += 1) indices[i] = i;
  }
  for (let i = 0; i + 2 < indices.length; i += 3) edges.push([indices[i], indices[i + 1]], [indices[i + 1], indices[i + 2]], [indices[i + 2], indices[i]]);

  const normIdx = prim?.attributes?.NORMAL;
  const hasEmbeddedNormals = typeof normIdx === 'number';
  let normalsFloat32;
  if (hasEmbeddedNormals) {
    const nInfo = readAccessorBounds(gltf, normIdx, 12, binStart, binLen, 5126, 'VEC3');
    if (nInfo.acc.count !== posInfo.acc.count) throw new Error('GLB NORMAL accessor count mismatch');
    normalsFloat32 = new Float32Array(nInfo.acc.count * 3);
    for (let i = 0; i < nInfo.acc.count; i += 1) {
      const b = nInfo.offset + i * nInfo.stride;
      normalsFloat32[i * 3] = view.getFloat32(b, true); normalsFloat32[i * 3 + 1] = view.getFloat32(b + 4, true); normalsFloat32[i * 3 + 2] = view.getFloat32(b + 8, true);
    }
  } else {
    normalsFloat32 = computeVertexNormals(positionsFloat32, indices);
  }

  const meshCount = (gltf.meshes ?? []).length;
  return {
    ok: true, name, byteLength: buffer.byteLength, withinByteBudget: true, triangles, withinTriangleBudget: true,
    vertexCount: posInfo.acc.count, meshCount, primitiveCount, previewTruncated: meshCount > 1 || primitiveCount > 1,
    materialCount: (gltf.materials ?? []).length, nodeCount: (gltf.nodes ?? []).length,
    hasEmbeddedNormals, computedNormals: !hasEmbeddedNormals, vertices, edges, positionsFloat32, normalsFloat32, indices,
  };
}

const VERT_SRC = `attribute vec3 aPos;attribute vec3 aNormal;uniform float uYaw,uPitch,uZoom,uAspect;varying vec3 vN,vP;void main(){float cy=cos(uYaw),sy=sin(uYaw),cp=cos(uPitch),sp=sin(uPitch);vec3 p1=vec3(aPos.x*cy-aPos.z*sy,aPos.y,aPos.x*sy+aPos.z*cy);vec3 n1=vec3(aNormal.x*cy-aNormal.z*sy,aNormal.y,aNormal.x*sy+aNormal.z*cy);vec3 p2=vec3(p1.x,p1.y*cp-p1.z*sp,p1.y*sp+p1.z*cp);vec3 n2=vec3(n1.x,n1.y*cp-n1.z*sp,n1.y*sp+n1.z*cp);vN=normalize(n2);float z=p2.z-(3.4/max(uZoom,0.35));vP=vec3(p2.x,p2.y,z);gl_Position=vec4((p2.x*2.15)/(uAspect*-z),(p2.y*2.15)/-z,(-z-0.5)/12.0,1.0);}`;
export const FRAG_SRC = `precision mediump float;varying vec3 vN,vP;uniform vec3 uKeyDir,uKeyColor,uRimColor,uFillColor,uAlbedo;uniform float uAmbient,uRoughness,uMetallic;void main(){vec3 N=normalize(vN)*(gl_FrontFacing?1.0:-1.0),V=normalize(-vP),L=normalize(uKeyDir),H=normalize(L+V);float ndl=max(dot(N,L),0.0),spec=pow(max(dot(N,H),0.0),mix(96.0,10.0,uRoughness))*mix(0.25,0.95,uMetallic),rim=pow(1.0-max(dot(N,V),0.0),2.4)*0.55,hemi=N.y*0.5+0.5;vec3 base=uAlbedo*(uAmbient+hemi*0.16)+uFillColor*(1.0-hemi)*0.35;gl_FragColor=vec4(clamp(base+uKeyColor*(uAlbedo*ndl*(1.0-uMetallic*0.35)+spec)+uRimColor*rim,0.0,1.0),1.0);}`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src); gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
  return sh;
}

export function mountPbrStage(canvas, initialMesh, initialOptions = {}) {
  const gl = canvas?.getContext?.('webgl2') || canvas?.getContext?.('webgl');
  if (!gl) return { ok: false, fallback: '2d', reason: 'webgl_unavailable' };
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC), fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const program = vs && fs ? gl.createProgram() : null;
  if (!program) { if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); return { ok: false, fallback: '2d', reason: 'shader_compile_failed' }; }
  gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs); return { ok: false, fallback: '2d', reason: 'shader_link_failed' }; }

  const posBuf = gl.createBuffer(), normBuf = gl.createBuffer(), idxBuf = gl.createBuffer();
  let drawCount = 0, idxType = gl.UNSIGNED_SHORT, disposed = false;
  const uploadMesh = (mesh) => {
    if (!mesh) return;
    if (mesh.indices instanceof Uint32Array) gl.getExtension?.('OES_element_index_uint');
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferData(gl.ARRAY_BUFFER, mesh.positionsFloat32, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf); gl.bufferData(gl.ARRAY_BUFFER, mesh.normalsFloat32, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    drawCount = mesh.indices.length;
    idxType = mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
  };
  uploadMesh(initialMesh);
  const loc = (n) => gl.getUniformLocation(program, n), aPos = gl.getAttribLocation(program, 'aPos'), aNormal = gl.getAttribLocation(program, 'aNormal');

  const render = (opts = initialOptions) => {
    if (disposed || drawCount === 0) return;
    const l = LIGHTING_PRESETS[opts.lightingPreset] ?? LIGHTING_PRESETS.studio;
    const a = ARCHETYPE_STAGE_THEMES[opts.archetype] ?? ARCHETYPE_STAGE_THEMES.workflow;
    gl.viewport(0, 0, canvas.width || 480, canvas.height || 260);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(opts.theme === 'light' ? 0.92 : 0.04, opts.theme === 'light' ? 0.95 : 0.08, opts.theme === 'light' ? 0.99 : 0.22, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf); gl.enableVertexAttribArray(aNormal); gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.uniform1f(loc('uYaw'), ((opts.cameraYawDeg ?? 25) * Math.PI) / 180);
    gl.uniform1f(loc('uPitch'), ((opts.cameraPitchDeg ?? 12) * Math.PI) / 180);
    gl.uniform1f(loc('uZoom'), opts.cameraZoom ?? 1);
    gl.uniform1f(loc('uAspect'), (canvas.width || 480) / (canvas.height || 260));
    gl.uniform3fv(loc('uKeyDir'), l.keyDir); gl.uniform3fv(loc('uKeyColor'), l.keyColor);
    gl.uniform3fv(loc('uRimColor'), l.rimColor); gl.uniform3fv(loc('uFillColor'), l.fillColor);
    gl.uniform3fv(loc('uAlbedo'), a.accentRgb); gl.uniform1f(loc('uAmbient'), l.ambient);
    gl.uniform1f(loc('uRoughness'), l.roughness); gl.uniform1f(loc('uMetallic'), l.metallic);
    gl.drawElements(gl.TRIANGLES, drawCount, idxType, 0);
  };

  render(initialOptions);
  return {
    ok: true, renderMode: 'webgl',
    update(o) { render(o); },
    setMesh(m, o) { uploadMesh(m); render(o); },
    dispose() { if (disposed) return; disposed = true; gl.deleteBuffer(posBuf); gl.deleteBuffer(normBuf); gl.deleteBuffer(idxBuf); gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs); },
  };
}
