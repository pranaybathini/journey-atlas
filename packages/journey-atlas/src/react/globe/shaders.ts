export const terrainVertex = /* glsl */ `
  attribute vec2 aLonLat;
  varying vec2 vUv;
  varying vec2 vLonLat;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vUv = uv;
    vLonLat = aLonLat;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    // modelViewMatrix is composed on the CPU in double precision, which keeps close-ups steady
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const terrainFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 holes[8];
  uniform int holeCount;
  uniform float edge;
  uniform vec3 sun;
  uniform float day;
  uniform vec3 haze;
  uniform float hazeDist;
  uniform float fade;
  varying vec2 vUv;
  varying vec2 vLonLat;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    // finer patches draw here instead
    for (int i = 0; i < 8; i++) {
      if (i < holeCount) {
        vec4 h = holes[i];
        if (vLonLat.x > h.x && vLonLat.x < h.z && vLonLat.y > h.y && vLonLat.y < h.w) discard;
      }
    }
    vec3 col = texture2D(map, vUv).rgb;
    vec3 up = normalize(vWorld);
    vec3 n = normalize(vNormalW);
    // hillshade relative to flat ground, so the satellite colours stay honest on the plains
    float relief = clamp(1.0 + 1.8 * (dot(n, sun) - dot(up, sun)), 0.55, 1.4);
    // the same sunlight as the globe underneath, or the edge of every patch shows
    // daylight lifts the shadows and brightens the deep blue of the sea, which reads as dim otherwise
    col = mix(col, pow(col, vec3(0.78)) * 1.12, day);
    float light = mix(0.25 + 0.9 * max(dot(up, sun), 0.0), 1.12, day);
    col *= relief * light;
    float d = distance(cameraPosition, vWorld);
    col = mix(col, haze, (1.0 - exp(-d / hazeDist)) * 0.4);
    vec2 e = min(vUv, 1.0 - vUv);
    float a = smoothstep(0.0, edge, min(e.x, e.y));
    gl_FragColor = vec4(col, a * fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const globeVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const globeFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 holes[8];
  uniform int holeCount;
  uniform vec3 sun;
  uniform float day;
  varying vec3 vWorld;
  const float PI = 3.14159265;
  void main() {
    vec3 d = normalize(vWorld);
    float lon = atan(d.x, d.z);
    float lat = asin(clamp(d.y, -1.0, 1.0));
    vec2 ll = vec2(lon, lat) * (180.0 / PI);
    for (int i = 0; i < 8; i++) {
      if (i < holeCount) {
        vec4 h = holes[i];
        if (ll.x > h.x && ll.x < h.z && ll.y > h.y && ll.y < h.w) discard;
      }
    }
    vec3 col = texture2D(map, vec2(lon / (2.0 * PI) + 0.5, lat / PI + 0.5)).rgb;
    col = mix(col, pow(col, vec3(0.78)) * 1.12, day);
    float light = mix(0.25 + 0.9 * max(dot(d, sun), 0.0), 1.12, day);
    vec3 v = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - max(dot(d, v), 0.0), 5.0);
    col = col * light + vec3(0.45, 0.65, 1.0) * rim * 0.18 * mix(max(dot(d, sun) + 0.3, 0.0), 1.0, day);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const atmosphereFragment = /* glsl */ `
  uniform float strength;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vWorld);
    vec3 v = normalize(cameraPosition - vWorld);
    float rim = pow(clamp(1.0 - abs(dot(n, v)), 0.0, 1.0), 6.0);
    float lit = smoothstep(-0.35, 0.6, dot(n, normalize(vec3(-0.35, 0.75, 0.6))));
    gl_FragColor = vec4(vec3(0.5, 0.7, 1.0) * rim * strength * (0.25 + 0.75 * lit), 1.0);
  }
`;

export const beamVertex = /* glsl */ `
  varying float vY;
  void main() {
    vY = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const beamFragment = /* glsl */ `
  uniform vec3 color;
  uniform float strength;
  varying float vY;
  void main() {
    gl_FragColor = vec4(color * pow(1.0 - vY, 1.6) * strength, 1.0);
  }
`;
