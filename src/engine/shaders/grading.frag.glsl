#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_image;
uniform sampler3D u_lut;

uniform float u_hasLut;
uniform float u_lutSize;
uniform float u_lutIntensity;

uniform float u_showOriginal;
uniform float u_splitEnabled;
uniform float u_splitPos;
uniform float u_lutBake;
uniform float u_showHighlightClip;
uniform float u_showShadowClip;

uniform float u_exposure;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;

uniform float u_temperature;
uniform float u_tint;
uniform float u_vibrance;
uniform float u_saturation;

uniform float u_shadowHue;
uniform float u_shadowSat;
uniform float u_highlightHue;
uniform float u_highlightSat;

uniform float u_blueLum;
uniform float u_greenHue;
uniform float u_greenSat;

uniform float u_fade;
uniform float u_vignette;
uniform float u_grain;
uniform float u_seed;

vec3 rgbToHsl(vec3 c) {
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float l = (maxC + minC) * 0.5;
  float d = maxC - minC;

  if (d < 1e-5) {
    return vec3(0.0, 0.0, l);
  }

  float s = l > 0.5 ? d / max(2.0 - maxC - minC, 1e-5) : d / max(maxC + minC, 1e-5);
  float h = 0.0;
  if (maxC == c.r) {
    h = (c.g - c.b) / d + (c.g < c.b ? 6.0 : 0.0);
  } else if (maxC == c.g) {
    h = (c.b - c.r) / d + 2.0;
  } else {
    h = (c.r - c.g) / d + 4.0;
  }
  return vec3(h * 60.0, s, l);
}

float hueToRgb(float p, float q, float t) {
  if (t < 0.0) t += 1.0;
  if (t > 1.0) t -= 1.0;
  if (t < 1.0 / 6.0) return p + (q - p) * 6.0 * t;
  if (t < 0.5) return q;
  if (t < 2.0 / 3.0) return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
  return p;
}

vec3 hslToRgb(vec3 hsl) {
  float h = mod(hsl.x, 360.0) / 360.0;
  float s = clamp(hsl.y, 0.0, 1.0);
  float l = clamp(hsl.z, 0.0, 1.0);

  if (s < 1e-5) {
    return vec3(l);
  }

  float q = l < 0.5 ? l * (1.0 + s) : l + s - l * s;
  float p = 2.0 * l - q;
  return vec3(
    hueToRgb(p, q, h + 1.0 / 3.0),
    hueToRgb(p, q, h),
    hueToRgb(p, q, h - 1.0 / 3.0)
  );
}

float hueDistance(float h1, float h2) {
  float diff = abs(mod(h1 - h2 + 540.0, 360.0) - 180.0);
  return diff;
}

void main() {
  vec4 texel = texture(u_image, v_uv);
  vec3 col = clamp(texel.rgb, 0.0, 1.0);

  // 1. Original Peek / Split Wipe Bypass
  if (u_lutBake < 0.5) {
    if (u_showOriginal > 0.5 || (u_splitEnabled > 0.5 && v_uv.x < u_splitPos)) {
      fragColor = vec4(col, texel.a);
      return;
    }
  }

  // 2. Linear Exposure
  vec3 lin = pow(max(col, vec3(0.0)), vec3(2.2));
  lin *= pow(2.0, u_exposure);
  col = clamp(pow(max(lin, vec3(0.0)), vec3(1.0 / 2.2)), 0.0, 1.0);

  // 3. White Balance (Temperature & Tint)
  col.r += u_temperature * 0.14 + u_tint * 0.05;
  col.g -= u_tint * 0.10;
  col.b -= u_temperature * 0.14 - u_tint * 0.05;
  col = clamp(col, 0.0, 1.0);

  // 4. Highlights & Shadows Soft-Shoulder Recovery
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float shadowMask = pow(clamp(1.0 - luma, 0.0, 1.0), 2.2);
  float highlightMask = pow(clamp(luma, 0.0, 1.0), 2.2);
  col += u_shadows * 0.32 * shadowMask * (1.0 - col * 0.45);
  col += u_highlights * 0.32 * highlightMask;
  col = clamp(col, 0.0, 1.0);

  // 5. Contrast Pivot (0.5)
  float contrastFactor = 1.0 + u_contrast * 0.65;
  col = clamp((col - 0.5) * contrastFactor + 0.5, 0.0, 1.0);

  // 6. Selective Landscape HSL (Sky Blue ~210 deg, Foliage Green ~108 deg)
  if (abs(u_blueLum) > 0.001 || abs(u_greenHue) > 0.001 || abs(u_greenSat) > 0.001) {
    float maxC = max(col.r, max(col.g, col.b));
    float minC = min(col.r, min(col.g, col.b));
    float l = (maxC + minC) * 0.5;
    float d = maxC - minC;
    float s = d < 1e-5 ? 0.0 : (l > 0.5 ? d / max(2.0 - maxC - minC, 1e-5) : d / max(maxC + minC, 1e-5));
    float h = 0.0;
    if (d >= 1e-5) {
      if (maxC == col.r) {
        h = ((col.g - col.b) / d + (col.g < col.b ? 6.0 : 0.0)) * 60.0;
      } else if (maxC == col.g) {
        h = ((col.b - col.r) / d + 2.0) * 60.0;
      } else {
        h = ((col.r - col.g) / d + 4.0) * 60.0;
      }
    }

    float chromaGate = smoothstep(0.05, 0.22, s);
    float blueWeight = (1.0 - smoothstep(18.0, 58.0, hueDistance(h, 210.0))) * chromaGate;
    l = clamp(l + u_blueLum * 0.28 * blueWeight, 0.0, 1.0);

    float greenWeight = (1.0 - smoothstep(22.0, 66.0, hueDistance(h, 108.0))) * chromaGate;
    h = mod(h + u_greenHue * 42.0 * greenWeight + 360.0, 360.0);
    s = clamp(s * (1.0 + u_greenSat * 0.78 * greenWeight), 0.0, 1.0);

    col = clamp(hslToRgb(vec3(h, s, l)), 0.0, 1.0);
  }

  // 7. Split Toning (Lift / Gain)
  if (u_shadowSat > 0.001 || u_highlightSat > 0.001) {
    float stLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float liftWeight = (1.0 - smoothstep(0.0, 0.65, stLuma)) * u_shadowSat;
    float gainWeight = smoothstep(0.35, 1.0, stLuma) * u_highlightSat;
    vec3 shadowTone = hslToRgb(vec3(u_shadowHue, 0.85, 0.5));
    vec3 highlightTone = hslToRgb(vec3(u_highlightHue, 0.85, 0.5));
    col = clamp(
      col + (shadowTone - 0.5) * liftWeight * 0.34 + (highlightTone - 0.5) * gainWeight * 0.34,
      0.0,
      1.0
    );
  }

  // 8. Vibrance & Saturation
  if (abs(u_vibrance) > 0.001 || abs(u_saturation) > 0.001) {
    float vLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float maxC = max(col.r, max(col.g, col.b));
    float minC = min(col.r, min(col.g, col.b));
    float curSat = maxC - minC;
    float vibBoost = u_vibrance * (1.0 - curSat * 0.85);
    col = mix(vec3(vLuma), col, max(0.0, 1.0 + vibBoost));

    float sLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = clamp(mix(vec3(sLuma), col, max(0.0, 1.0 + u_saturation)), 0.0, 1.0);
  }

  // 9. 3D LUT Lookup (Half-texel aligned to avoid edge clamping)
  if (u_hasLut > 0.5 && u_lutIntensity > 0.0001) {
    float scale = (u_lutSize - 1.0) / u_lutSize;
    float offset = 0.5 / u_lutSize;
    vec3 lutCoord = clamp(col, 0.0, 1.0) * scale + offset;
    vec3 lutCol = texture(u_lut, lutCoord).rgb;
    col = clamp(mix(col, lutCol, u_lutIntensity), 0.0, 1.0);
  }

  // 10. Faded Blacks (Matte Toe Lift)
  if (u_fade > 0.0001) {
    float lift = u_fade * 0.16;
    col = clamp(col * (1.0 - lift * 0.65) + lift * pow(1.0 - col, vec3(1.6)), 0.0, 1.0);
  }

  // 11. Spatial Finishing & Optional Clipping Warnings (Disabled automatically during .cube baking)
  if (u_lutBake < 0.5) {
    if (u_vignette > 0.0001) {
      vec2 centered = v_uv - 0.5;
      float dist = length(centered) * 1.41421356;
      float vig = 1.0 - u_vignette * 0.62 * smoothstep(0.32, 1.08, dist);
      col *= clamp(vig, 0.0, 1.0);
    }

    if (u_grain > 0.0001) {
      float n = fract(sin(dot(v_uv * vec2(1298.98, 7823.3) + u_seed, vec2(12.9898, 78.233))) * 43758.5453);
      float midWeight = 1.0 - abs(dot(col, vec3(0.2126, 0.7152, 0.0722)) * 2.0 - 1.0) * 0.55;
      col = clamp(col + (n - 0.5) * u_grain * 0.14 * midWeight, 0.0, 1.0);
    }

    if (u_showHighlightClip > 0.5 && max(col.r, max(col.g, col.b)) >= 0.988) {
      col = vec3(1.0, 0.24, 0.28);
    } else if (u_showShadowClip > 0.5 && max(col.r, max(col.g, col.b)) <= 0.012) {
      col = vec3(0.18, 0.56, 1.0);
    }
  }

  fragColor = vec4(col, texel.a);
}
