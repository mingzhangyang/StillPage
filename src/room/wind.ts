/** A gust crosses the scene at about 4.5 m/s. Sample at the root so that nearby
 * plants move together, then give each blade or branch its own response. */
export const BREEZE = /* glsl */`
float gustAt(vec2 p, vec2 direction, float time) {
  float along = time - 0.22 * dot(p, direction);
  float across = dot(p, vec2(-direction.y, direction.x));
  float front = sin(along * 0.61 + across * 0.06) + 0.54 * sin(along * 1.37 - across * 0.17 + 1.3);
  return 0.18 + 0.82 * smoothstep(-1.05, 1.24, front);
}
`;
