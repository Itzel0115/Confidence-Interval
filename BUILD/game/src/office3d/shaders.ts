// 2.5D 辦公室的著色器（移植自製作人的實驗，去掉白模、深度與轉視角）。
// 色彩全程留在 sRGB 數值：燈全亮、沒有人、沒有閃電時，畫面就是原畫。

const COMMON = /* glsl */ `
  // 兩線段最近距離；s 回傳第一條線段上的參數
  float segSeg(vec3 p1, vec3 q1, vec3 p2, vec3 q2, out float s) {
    vec3 d1 = q1 - p1, d2 = q2 - p2, r = p1 - p2;
    float a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
    float c = dot(d1, r), b = dot(d1, d2), den = a * e - b * b;
    s = den > 1e-4 ? clamp((b * f - c * e) / den, 0.0, 1.0) : 0.0;
    float t = (b * s + f) / e;
    if (t < 0.0) { t = 0.0; s = clamp(-c / a, 0.0, 1.0); }
    else if (t > 1.0) { t = 1.0; s = clamp((b - c) / a, 0.0, 1.0); }
    return length((p1 + d1 * s) - (p2 + d2 * t));
  }
  float lampFalloff(float d, float r) {
    return (1.0 / (1.0 + (d * d) / (r * r))) * smoothstep(r * 3.4, r * 1.5, d);
  }
`

export const paintVertex = /* glsl */ `
  varying vec3 vW;
  varying vec3 vN;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

export const paintFragment = (NL: number, NC: number) => /* glsl */ `
  precision highp float;
  #define NL ${NL}
  #define NC ${NC}
  uniform sampler2D uPaint;   // 原畫（預乘 alpha；三扇拱窗是透明的）
  uniform sampler2D uCity;
  uniform float uParallax;    // 窗外城市的左右微移（原畫 px）
  uniform float uTime;
  uniform float uC, uS;
  uniform vec3 uLampPos[NL];
  uniform vec3 uLampCol[NL];
  uniform vec3 uLampRIB[NL];  // 半衰距離、現在強度、原畫強度
  uniform vec4 uChar[NC];     // 腳底 xyz、身高
  uniform vec2 uLampOcc[NL];  // 每盞燈對每個角色要不要算影子（太遠的不算）
  uniform float uFlash;
  uniform float uBackdrop;    // 1＝最遠處的保底畫布，不做光影
  varying vec3 vW;
  varying vec3 vN;
  ${COMMON}

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float rain(vec2 uv, float t) {
    if (t < 0.0) return 0.0; // 除錯用的靜止畫面
    float acc = 0.0;
    for (int i = 0; i < 3; i++) {
      float sc = 1.0 + float(i) * 0.8;
      vec2 p = uv * vec2(150.0, 9.0) * sc;
      p.x += p.y * 0.35;
      p.y += t * (7.0 + float(i) * 3.5);
      vec2 id = floor(p), f = fract(p);
      float h = hash(id);
      float line = smoothstep(0.1, 0.0, abs(f.x - 0.2 - h * 0.6)) * smoothstep(0.0, 0.25, f.y) * smoothstep(1.0, 0.45, f.y);
      acc += step(0.7, hash(id + 7.3)) * line * (0.55 / sc);
    }
    return acc;
  }
  // 窗外：和平面版同一個取景。CSS 寫寬 104%，但 img 有 max-width: 100%，實際是左 −2%、寬 100%、高 24%、object-cover
  vec3 outside(vec2 px) {
    vec2 uv = vec2((px.x - uParallax + 38.4) / 1920.0, 1.0 - (px.y + 230.4) / 720.0);
    vec3 c = texture2D(uCity, uv, -0.5).rgb * (1.0 + uFlash * 1.4);
    return c + vec3(0.55, 0.66, 0.8) * rain(uv, uTime) * (0.2 + uFlash * 0.4);
  }

  void main() {
    // 相機投影貼圖：世界座標直接換回原畫上的位置
    vec2 uv = vec2(vW.x / 1920.0, (vW.y * uC - vW.z * uS) / 1080.0);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
    vec4 paint = texture2D(uPaint, uv, -0.5); // 稍微偏向較清楚的一層，縮小顯示時才和平面版一樣銳利
    vec3 col = paint.rgb;

    if (uBackdrop < 0.5) {
      vec3 N = normalize(gl_FrontFacing ? vN : -vN);
      // 每盞燈的貢獻，以及角色擋住的部分
      float base = 0.0, now = 0.0, shadow = 1.0;
      for (int i = 0; i < NL; i++) {
        vec3 Lv = uLampPos[i] - vW;
        float d = length(Lv);
        float ndl = clamp(dot(N, Lv / d) * 0.65 + 0.35, 0.0, 1.0);
        float w = lampFalloff(d, uLampRIB[i].x) * ndl;
        // 影子用比較寬的衰減：畫裡的光暈很小，但燈實際照得到的範圍比光暈大
        float ws = lampFalloff(d, uLampRIB[i].x * 2.1) * ndl * uLampRIB[i].y;
        float occ = 0.0;
        if (ws > 0.01) {
          for (int c = 0; c < NC; c++) {
            float k = uLampOcc[i][c];
            if (k <= 0.0) continue;
            float rad = 19.0;
            vec3 a = uChar[c].xyz + vec3(0.0, rad * 0.6, 0.0);
            vec3 b = uChar[c].xyz + vec3(0.0, uChar[c].w - rad, 0.0);
            float s;
            float dist = segSeg(vW, uLampPos[i], a, b, s);
            float o = 1.0 - smoothstep(rad * 0.55, rad * (1.25 + 3.0 * s), dist);
            occ = max(occ, o * k * step(0.004, s));
          }
        }
        base += w * uLampRIB[i].z;
        now += w * uLampRIB[i].y;
        shadow *= 1.0 - occ * min(ws * 0.85, 0.6);
      }
      // 腳底接觸陰影
      float ao = 0.0;
      for (int c = 0; c < NC; c++) {
        if (uChar[c].w <= 0.0) continue;
        vec3 dv = vW - uChar[c].xyz;
        float a = (1.0 - smoothstep(7.0, 34.0, length(dv.xz * vec2(1.0, 1.25)))) * (1.0 - smoothstep(3.0, 16.0, abs(dv.y)));
        ao = max(ao, a);
      }
      float flashGeo = uFlash * (0.22 + 1.5 * max(dot(N, normalize(vec3(0.0, 0.55, -1.0))), 0.0)) * smoothstep(500.0, 1650.0, -vW.z);
      col *= (0.5 + now) / (0.5 + base) * shadow;
      col *= 1.0 - 0.42 * ao;
      col += paint.rgb * flashGeo * vec3(0.5, 0.68, 1.0) + paint.a * flashGeo * vec3(0.012, 0.02, 0.035);
    }
    if (paint.a < 0.999) col += (1.0 - paint.a) * outside(vec2(uv.x * 1920.0, (1.0 - uv.y) * 1080.0));
    gl_FragColor = vec4(col, 1.0);
  }
`

export const spriteVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vW;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`

export const spriteFragment = (NL: number) => /* glsl */ `
  precision highp float;
  #define NL ${NL}
  uniform sampler2D uMap;
  uniform sampler2D uNorm;
  uniform vec4 uFrame;   // 圖集裡這一格的 u、v 起點與寬、高
  uniform float uFlip;   // 1＝左右鏡射（朝西的三個方向）
  uniform vec3 uLampPos[NL];
  uniform vec3 uLampCol[NL];
  uniform vec3 uLampRIB[NL];
  uniform float uFlash;
  uniform vec3 uAmbient;
  uniform float uGain;   // 熄燈後的場景有一層壓暗，人要補亮才看得到
  varying vec2 vUv;
  varying vec3 vW;
  ${COMMON}
  void main() {
    float u = uFlip > 0.5 ? 1.0 - vUv.x : vUv.x;
    vec2 uv = vec2(uFrame.x + u * uFrame.z, uFrame.y + vUv.y * uFrame.w);
    vec4 t = texture2D(uMap, uv);
    if (t.a < 0.04) discard;
    vec3 n = texture2D(uNorm, uv).xyz * 2.0 - 1.0;
    if (uFlip > 0.5) n.x = -n.x;
    n = normalize(n);
    vec3 lit = uAmbient * (0.86 + 0.14 * n.y);
    for (int i = 0; i < NL; i++) {
      vec3 Lv = uLampPos[i] - vW;
      float d = length(Lv);
      float ndl = clamp(dot(n, Lv / d) * 0.6 + 0.4, 0.0, 1.0);
      float rim = pow(clamp(dot(n, Lv / d), 0.0, 1.0), 2.0) * (1.0 - n.z);
      lit += uLampCol[i] * lampFalloff(d, uLampRIB[i].x * 1.9) * uLampRIB[i].y * (ndl * 0.8 + rim * 1.3);
    }
    lit += uFlash * vec3(0.45, 0.62, 1.0) * (0.25 + 0.9 * max(n.y, 0.0) + 0.5 * (1.0 - n.z));
    gl_FragColor = vec4(t.rgb * lit * uGain, t.a);
  }
`

/** 被擋住的部分：只在比較遠時畫，留一層淡淡的剪影，玩家不會跟丟人 */
export const ghostFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform vec4 uFrame;
  uniform float uFlip;
  varying vec2 vUv;
  void main() {
    float u = uFlip > 0.5 ? 1.0 - vUv.x : vUv.x;
    float a = texture2D(uMap, vec2(uFrame.x + u * uFrame.z, uFrame.y + vUv.y * uFrame.w)).a;
    if (a < 0.3) discard;
    gl_FragColor = vec4(0.84, 0.7, 0.5, 0.2);
  }
`
