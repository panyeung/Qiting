import * as T from "three";

// A seamless nap in rest space. R/G carry fibre direction and fine cross-grain,
// B is a wider tuft pattern. Mipmaps filter subpixel fibres on moving cameras.
function feltTile() {
  const n = 256,
    data = new Uint8Array(n * n * 4);
  let seed = 3403;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = Float32Array.from({ length: n * n }, () => rand() - 0.5);
  const read = (x: number, y: number) => noise[(x & 255) + n * (y & 255)];
  const pack = (s: number) =>
    Math.round(Math.max(0, Math.min(255, 128 + s * 255)));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (x + y * n) * 4;
      let long = 0,
        tuft = 0;
      for (let k = -4; k <= 4; k++) {
        const q = read(x, y + k);
        long += q * (5 - Math.abs(k));
        tuft += q + read(x - 1, y + k) + read(x + 1, y + k);
      }
      data[i] = pack(long * 0.087);
      data[i + 1] = pack(read(x, y));
      data[i + 2] = pack(tuft * 0.138);
      data[i + 3] = 255;
    }
  }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

const nap = feltTile();

function brushed(
  name: string,
  color: T.Color,
  face = false,
  warmth = { value: 0 },
) {
  const m = new T.MeshPhysicalMaterial({
    name,
    vertexColors: true,
    side: T.DoubleSide,
    sheen: face ? 0.13 : 0.44,
    sheenColor: color.clone().lerp(new T.Color(0xfff3ea), 0.55),
    sheenRoughness: 0.76,
    roughness: face ? 0.76 : 0.95,
    specularIntensity: 0.27,
  });
  m.customProgramCacheKey = () => (face ? "cotton42" : "velour42");
  m.onBeforeCompile = (shader) => {
    shader.uniforms.warmth = warmth;
    shader.uniforms.nap = { value: nap };
    const vars = "varying vec3 restP; varying vec3 napMix;\n";
    shader.vertexShader =
      vars +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       restP = position;
       vec3 n4 = normal * normal; n4 *= n4;
       napMix = n4 / max(dot(n4,vec3(1.)),.001);`,
      );
    shader.fragmentShader =
      vars +
      "uniform mat3 normalMatrix; uniform sampler2D nap; uniform float warmth;\n" +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
        vec3 q = restP * ${face ? "2.8" : "1.48"};
        q.x += 0.008*sin(q.y*32.0+q.x*27.0) + 0.003*sin(q.y*66.0-q.x*38.0);
        q.z += 0.006*sin(q.z*42.0+q.y*29.0);
        vec3 thread = texture2D(nap,q.xy).rgb*napMix.z
                    + texture2D(nap,q.zy).rgb*napMix.x
                    + texture2D(nap,q.xz).rgb*napMix.y - .502;
        vec3 tufts = texture2D(nap,.39*q.xy + q.z*.11).rgb - .502;
        float depth = dot(thread,vec3(.62,.24,.38)) + .26*tufts.r;
        float weight = ${face ? "0.15" : "0.73"};
        diffuseColor.rgb *= 1.0 + depth*weight;
        ${
          face
            ? `vec2 cheek=(vec2(abs(restP.x)-.191,restP.y+.068))*vec2(11.,16.);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.045,.765,.735),warmth*exp(-dot(cheek,cheek)));`
            : ""
        }
        vec3 fibres = vec3(thread.r+tufts.g*.35,thread.g*.55,thread.b);
        normal = normalize(normal + (normalMatrix*fibres)*(.63*weight));`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float halo = pow(1.0 - abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),2.);
        vec3 gaze=normalize(vViewPosition);
        vec3 comb=normalize(normalMatrix*vec3(.18+thread.x*.65,-1.,.12+thread.z*.3));
        float scatter=pow(max(0.,1.-abs(dot(comb,gaze))),4.);
        // Fibres are darker near their roots. Suppress high-frequency sheen
        // as the projected footprint grows to avoid sparkling on long shots.
        float detailFade=1.-smoothstep(.003,.024,length(fwidth(restP)));
        float napTone=clamp(thread.r*.29+thread.b*.19,-.15,.15)*detailFade;
        outgoingLight*=1.+napTone*${face ? "0.22" : "0.86"};
        outgoingLight+=totalDiffuse*halo*(.7+.52*scatter)*${face ? "0.15" : "0.72"};
        #include <opaque_fragment>`,
        );
  };
  return m;
}

export function textiles(id: string, color: T.Color) {
  const soft = brushed(id + "_Velour", color);
  const warmth = { value: 0 };
  const faceCloth = brushed(
    id + "_Cotton",
    new T.Color(0xffe9d6),
    true,
    warmth,
  );
  const motion = { value: new T.Vector4() };
  const pile = new T.MeshStandardMaterial({
    name: id + "_Down",
    roughness: 1,
    vertexColors: true,
    side: T.DoubleSide,
  });
  pile.customProgramCacheKey = () => "down42";
  pile.onBeforeCompile = (shader) => {
    shader.uniforms.motion = motion;
    shader.vertexShader =
      "uniform vec4 motion; varying float fibreTip;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      // Each unindexed triangle is one guard hair, with two anchored roots.
      fibreTip = (gl_VertexID % 3 == 2) ? 1.0 : 0.0;
      vec3 draft = motion.xyz;
      draft.x += .0028*sin(motion.w + dot(position, vec3(8.,-6.,4.)));
      draft.z += .0018*cos(2.0*motion.w+position.y*7.0);
      transformed += fibreTip*(draft - normal*dot(draft,normal));`,
      );
    shader.fragmentShader =
      "varying float fibreTip;\n" +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_begin>",
          T.ShaderChunk.normal_fragment_begin.replace(
            "normal *= faceDirection;",
            "// Both sides follow the outward coat normal.",
          ),
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float rim = 1.0-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.));
        // Soft grazing highlights pick up the scene lighting. Attenuate
        // the hard tip contrast where a tuft spans less than a pixel.
        float resolve=1.-smoothstep(.48,1.5,fwidth(fibreTip));
        float edge=rim*rim*(.22+.78*resolve);
        vec3 tint=normalize(max(totalDiffuse,vec3(.003)));
        outgoingLight*=.91+.13*(fibreTip-.44)*resolve;
        outgoingLight+=tint*sqrt(max(totalDiffuse,vec3(0.)))*edge*(.07+.27*fibreTip);
        outgoingLight+=totalDiffuse*(.042+.53*edge)*(.38+fibreTip);
        outgoingLight+=sqrt(max(totalDiffuse,vec3(0.)))*vec3(.085,.066,.048)*rim*fibreTip;
        #include <opaque_fragment>`,
        );
  };
  return { soft, faceCloth, pile, motion, warmth };
}

// Hair positions are random in generation order. Taking a prefix gives a stable
// subset of the same fibres. The rest-space nap stays visible at every distance.
export function thinPile(obj: T.Mesh, root: T.Group) {
  const geo = obj.geometry,
    count = geo.getAttribute("position").count / 3;
  const eye = new T.Vector3(),
    anchor = new T.Vector3();
  obj.onBeforeRender = (_renderer, _scene, camera) => {
    const d = eye
      .setFromMatrixPosition(camera.matrixWorld)
      .distanceTo(anchor.setFromMatrixPosition(root.matrixWorld));
    const zoom = Math.abs(camera.projectionMatrix.elements[5]);
    const relative = d / Math.max(0.5, zoom * 0.36);
    const fraction = Math.min(1, Math.max(0.035, 18 / (relative * relative)));
    geo.setDrawRange(0, 3 * Math.floor(count * fraction));
  };
}

// Lathed yunomi, with the rim centered at (0, .066, -.106) on the sip side.
// A recessed matcha surface and a turned foot keep the side profile legible.
export function teabowl(parent: T.Object3D, pink: boolean) {
  const glaze = new T.MeshPhysicalMaterial({
    name: pink ? "Moon-white glaze" : "Celadon glaze",
    color: pink ? 0xf5ece3 : 0x83b9aa,
    roughness: 0.27,
    clearcoat: 0.62,
    clearcoatRoughness: 0.19,
    side: T.DoubleSide,
  });
  const bronze = new T.MeshStandardMaterial({
    color: 0xb68a47,
    metalness: 0.68,
    roughness: 0.32,
  });
  const matcha = new T.MeshStandardMaterial({
    color: 0x748f39,
    roughness: 0.21,
  });
  function lathe(profile: number[][], mat: T.Material) {
    const points = profile.map(([r, y]) => new T.Vector2(r, y));
    const g = new T.LatheGeometry(points, 48);
    g.normalizeNormals();
    const m = new T.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  lathe(
    [
      [0, -0.055],
      [0.045, -0.055],
      [0.045, -0.067],
      [0.054, -0.067],
      [0.055, -0.052],
      [0.079, -0.041],
      [0.094, -0.021],
      [0.104, 0.012],
      [0.109, 0.062],
      [0.108, 0.065],
      [0.106, 0.066],
      [0.103, 0.063],
      [0.098, 0.016],
      [0.091, -0.009],
      [0.078, -0.029],
      [0.065, -0.034],
      [0, -0.034],
    ],
    glaze,
  );
  lathe(
    [
      [0.1088, 0.055],
      [0.1094, 0.059],
    ],
    bronze,
  );
  lathe(
    [
      [0.081, -0.036],
      [0.082, -0.034],
    ],
    bronze,
  );
  return lathe(
    [
      [0.098, 0.029],
      [0.094, 0.028],
      [0, 0.028],
    ],
    matcha,
  );
}
