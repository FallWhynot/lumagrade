#version 300 es
precision highp float;

in vec2 a_position;
uniform float u_flipY;
out vec2 v_uv;

void main() {
  vec2 uv = (a_position + 1.0) * 0.5;
  v_uv = vec2(uv.x, u_flipY > 0.5 ? 1.0 - uv.y : uv.y);
  gl_Position = vec4(a_position, 0.0, 1.0);
}
