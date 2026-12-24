// Works out the light in the hall ahead of time. Floor is y = 0; x and z as in src/room/hall.ts.
// The hall is described a second time here: change both together, then run bake.sh.
// Lamps and sky are worked out apart, the sky as if it were white and of strength 1:
// src/room/light.ts adds the two up in the colours of the hour.
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <vector>
#include <algorithm>
#include <string>
#include <cstring>
using namespace std;
struct V { float x, y, z; };
static V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static V norm(V a) { return a * (1 / sqrtf(dot(a, a))); }
static float at(const V& v, int k) { return (&v.x)[k]; }

const float WALL = 4.45, FRONT = 2.4, TOP = 4, NAVE = 1.45, REACH = 2.7, CELL = 2.6, FIRST = -3.1, HALF = 0.293;
const int STACKS = 5;
const float BACK = FIRST - CELL * STACKS;
const float BOOST = 1.7; // dark woods swallow light; let a little more of it bounce

struct Rng { uint64_t s; float operator()() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return (s >> 40) * (1.f / 16777216.f); } };
struct Prim { bool box; V a, b, c, n; V col; V lo, hi; };
vector<Prim> prims;
void box(V lo, V hi, V col) { Prim p{}; p.box = true; p.lo = lo; p.hi = hi; p.col = col; prims.push_back(p); }
void tri(V a, V b, V c, V col) {
  Prim p{}; p.box = false; p.a = a; p.b = b - a; p.c = c - a; p.n = norm(cross(p.b, p.c)); p.col = col;
  p.lo = {min({a.x, b.x, c.x}), min({a.y, b.y, c.y}), min({a.z, b.z, c.z})}; p.hi = {max({a.x, b.x, c.x}), max({a.y, b.y, c.y}), max({a.z, b.z, c.z})};
  prims.push_back(p);
}
struct Node { V lo, hi; int left, count; };
vector<Node> nodes;
void build(int id, int first, int count) {
  V lo{1e9, 1e9, 1e9}, hi{-1e9, -1e9, -1e9};
  for (int i = first; i < first + count; i++) for (int k = 0; k < 3; k++) { (&lo.x)[k] = min((&lo.x)[k], at(prims[i].lo, k)); (&hi.x)[k] = max((&hi.x)[k], at(prims[i].hi, k)); }
  nodes[id] = {lo, hi, first, count};
  if (count <= 3) return;
  int ax = 0; V e = hi - lo; if (e.y > e.x) ax = 1; if (at(e, 2) > at(e, ax)) ax = 2;
  int mid = first + count / 2;
  nth_element(prims.begin() + first, prims.begin() + mid, prims.begin() + first + count, [ax](const Prim& p, const Prim& q) { return at(p.lo, ax) + at(p.hi, ax) < at(q.lo, ax) + at(q.hi, ax); });
  int l = nodes.size(); nodes.push_back({}); nodes.push_back({});
  nodes[id].left = l; nodes[id].count = 0;
  build(l, first, mid - first); build(l + 1, mid, first + count - mid);
}
struct Hit { float t; V n; const Prim* p; };
static inline bool slab(const V& lo, const V& hi, const V& o, const V& inv, float tmax, float& tn, float& tf, int& axis) {
  tn = -1e30f; tf = 1e30f; axis = 0;
  for (int k = 0; k < 3; k++) {
    float a = (at(lo, k) - at(o, k)) * at(inv, k), b = (at(hi, k) - at(o, k)) * at(inv, k);
    if (a > b) swap(a, b);
    if (a > tn) { tn = a; axis = k; }
    tf = min(tf, b);
  }
  return tn <= tf && tf > 0 && tn < tmax;
}
bool trace(V o, V d, float tmax, Hit* h) {
  V inv{1 / (fabsf(d.x) < 1e-9f ? 1e-9f : d.x), 1 / (fabsf(d.y) < 1e-9f ? 1e-9f : d.y), 1 / (fabsf(d.z) < 1e-9f ? 1e-9f : d.z)};
  int stack[64], sp = 0; stack[sp++] = 0; bool any = false; float tn, tf; int ax;
  while (sp) {
    const Node& n = nodes[stack[--sp]];
    if (!slab(n.lo, n.hi, o, inv, tmax, tn, tf, ax)) continue;
    if (!n.count) { stack[sp++] = n.left; stack[sp++] = n.left + 1; continue; }
    for (int i = n.left; i < n.left + n.count; i++) {
      const Prim& p = prims[i];
      if (p.box) {
        if (!slab(p.lo, p.hi, o, inv, tmax, tn, tf, ax) || tn < 1e-4f) continue;
        any = true; if (!h) return true;
        tmax = tn; h->t = tn; h->p = &p; h->n = {0, 0, 0}; (&h->n.x)[ax] = at(d, ax) > 0 ? -1 : 1;
      } else {
        V q = cross(d, p.c); float det = dot(p.b, q); if (fabsf(det) < 1e-12f) continue;
        float f = 1 / det; V s = o - p.a; float u = f * dot(s, q); if (u < 0 || u > 1) continue;
        V r = cross(s, p.b); float v = f * dot(d, r); if (v < 0 || u + v > 1) continue;
        float t = f * dot(p.c, r); if (t < 1e-4f || t >= tmax) continue;
        any = true; if (!h) return true;
        tmax = t; h->t = t; h->p = &p; h->n = dot(p.n, d) > 0 ? p.n * -1 : p.n;
      }
    }
  }
  return any;
}
struct Lamp { V at; float r; V power; int cell; int side; };
vector<Lamp> lamps;
const V NAVE_LAMP{9.6, 6.1, 3.0}, ALCOVE_LAMP{6.6, 4.1, 1.9};
bool daylight = false; // the sky alone, or else the lamps alone
/** Glass: its middle, half its width and height as vectors, the way it faces, and how much of it the bars leave open. */
struct Pane { V at, u, v, n; float open; };
vector<Pane> panes;
/** Above the horizon there is sky, below it the darker land. */
float outside(V d) { return .32f + .68f * min(1.f, max(0.f, d.y * 6 + .5f)); }
/** Seen from inside, glass returns next to nothing. */
bool black(V p) {
  for (auto& g : panes) { V d = p - g.at; if (fabsf(dot(d, g.n)) < .03f && fabsf(dot(d, g.u)) < dot(g.u, g.u) && fabsf(dot(d, g.v)) < dot(g.v, g.v)) return true; }
  return false;
}
V colour(const Hit& h, V p) {
  V c = h.p->col;
  if (c.x < 0) { // floor: parquet, or the runner
    c = (fabsf(p.x) < 0.75 && p.z < -1.5 && p.z > BACK + 1.1) ? V{0.12, 0.02, 0.015} : V{0.112, 0.056, 0.022};
  }
  c = c * BOOST;
  return {min(c.x, .8f), min(c.y, .8f), min(c.z, .8f)};
}
V around(V n, Rng& r) {
  float u = r(), a = 6.2831853f * r(), s = sqrtf(u);
  V t = fabsf(n.x) > .5f ? V{0, 1, 0} : V{1, 0, 0}; V b = norm(cross(n, t)); t = cross(b, n);
  return norm(t * (s * cosf(a)) + b * (s * sinf(a)) + n * sqrtf(max(0.f, 1 - u)));
}
V ball(Rng& r) { V p; do p = {r() * 2 - 1, r() * 2 - 1, r() * 2 - 1}; while (dot(p, p) > 1); return p; }
/** Light from one place on a window. */
V through(const Pane& g, V p, V n, float a, float b) {
  V d = g.at + g.u * a + g.v * b - p; float dd = dot(d, d), l = sqrtf(dd); d = d * (1 / l);
  float c = dot(d, n), k = -dot(d, g.n); if (c <= 0 || k <= 0 || trace(p, d, l - .02f, nullptr)) return {0, 0, 0};
  float e = outside(d) * g.open * c * k * 4 * sqrtf(dot(g.u, g.u) * dot(g.v, g.v)) / max(dd, .02f); return {e, e, e};
}
V onePane(V p, V n, Rng& r) {
  float w[24], sum = 0;
  for (size_t i = 0; i < panes.size(); i++) { V d = panes[i].at - p; w[i] = dot(d, panes[i].n) < 0 ? 1 / (dot(d, d) + .3f) : 0; sum += w[i]; }
  if (sum <= 0) return {0, 0, 0};
  float u = r() * sum; size_t i = 0; while (i + 1 < panes.size() && (u -= w[i]) > 0) i++;
  if (w[i] <= 0) return {0, 0, 0};
  return through(panes[i], p, n, r() * 2 - 1, r() * 2 - 1) * (sum / w[i]);
}
/** One lamp, chosen by how much it can matter here. */
V oneLamp(V p, V n, Rng& r) {
  if (daylight) return onePane(p, n, r);
  float w[40], sum = 0;
  for (size_t i = 0; i < lamps.size(); i++) { V d = lamps[i].at - p; float dd = dot(d, d); w[i] = dot(d, n) > 0 ? lamps[i].power.x / dd : 0; sum += w[i]; }
  if (sum <= 0) return {0, 0, 0};
  float u = r() * sum; size_t i = 0; while (i + 1 < lamps.size() && (u -= w[i]) > 0) i++;
  if (w[i] <= 0) return {0, 0, 0};
  V d = lamps[i].at + ball(r) * lamps[i].r - p; float dd = dot(d, d), l = sqrtf(dd); d = d * (1 / l);
  float c = dot(d, n); if (c <= 0 || trace(p, d, l, nullptr)) return {0, 0, 0};
  return lamps[i].power * (c / dd * sum / w[i]);
}
/** Radiance arriving along a ray, without the lamps and windows themselves. */
V arriving(V o, V d, Rng& r, int bounces = 4) {
  V got{0, 0, 0}, left{1, 1, 1};
  for (int b = 0; b < bounces; b++) {
    Hit h; if (!trace(o, d, 60, &h)) break;
    V p = o + d * h.t; if (black(p)) break;
    left = left * colour(h, p);
    p = p + h.n * 2e-4f;
    got = got + left * oneLamp(p, h.n, r) * (1 / 3.14159265f);
    o = p; d = around(h.n, r);
  }
  return got;
}
void save(const string& name, const vector<float>& v) { FILE* f = fopen(name.c_str(), "wb"); fwrite(v.data(), 4, v.size(), f); fclose(f); }
bool inside(V p) { for (auto& b : prims) if (b.box && p.x > b.lo.x - .002 && p.x < b.hi.x + .002 && p.y > b.lo.y - .002 && p.y < b.hi.y + .002 && p.z > b.lo.z - .002 && p.z < b.hi.z + .002) return true; return false; }

/** Full light on a flat surface: lamps at full resolution, everything else coarser. */
void sheet(const string& name, V o, V du, V dv, V n, int w, int h, int part) {
  if (part & 1) {
    vector<float> out(w * h * 3, -1.f);
#pragma omp parallel for schedule(dynamic, 4)
    for (int y = 0; y < h; y++) { Rng r{(uint64_t)(y * 7919 + 104729) * 2654435761u + 1};
      for (int x = 0; x < w; x++) {
        V c = o + du * ((x + .5f) / w) + dv * ((y + .5f) / h) + n * 1e-3f; if (inside(c + n * .01f)) continue;
        V e{0, 0, 0};
        if (daylight) for (auto& g : panes) {
          V dc = g.at - c; if (dot(dc, dc) > 260) continue;
          const int N = dot(dc, dc) < 30 ? 8 : 4; V s{0, 0, 0};
          for (int a = 0; a < N; a++) for (int b = 0; b < N; b++) {
            V p = o + du * ((x + r()) / w) + dv * ((y + r()) / h) + n * 1e-3f;
            s = s + through(g, p, n, (a + r()) / N * 2 - 1, (b + r()) / N * 2 - 1);
          }
          e = e + s * (1.f / (N * N));
        }
        else for (auto& l : lamps) {
          V dc = l.at - c; if (l.power.x / dot(dc, dc) < 0.006f) continue;
          const int N = 32; V s{0, 0, 0};
          for (int k = 0; k < N; k++) {
            V p = o + du * ((x + r()) / w) + dv * ((y + r()) / h) + n * 1e-3f;
            V d = l.at + ball(r) * l.r - p; float dd = dot(d, d), len = sqrtf(dd), cs = dot(d, n) / len;
            if (cs > 0 && !trace(p, d * (1 / len), len, nullptr)) s = s + l.power * (cs / dd);
          }
          e = e + s * (1.f / N);
        }
        memcpy(&out[(y * w + x) * 3], &e, 12);
      } }
    save(name + ".direct", out);
  }
  if (part & 2) {
    int lw = w / 3, lh = h / 3; vector<float> out(lw * lh * 3, -1.f);
#pragma omp parallel for schedule(dynamic, 2)
    for (int y = 0; y < lh; y++) { Rng r{(uint64_t)(y * 6151 + 15485863) * 2654435761u + 7};
      for (int x = 0; x < lw; x++) {
        V c = o + du * ((x + .5f) / lw) + dv * ((y + .5f) / lh) + n * 1e-3f; if (inside(c + n * .01f)) continue;
        V e{0, 0, 0}; const int N = 420; int used = 0;
        for (int k = 0; k < N; k++) {
          V p = o + du * ((x + r()) / lw) + dv * ((y + r()) / lh) + n * 1e-3f; if ((k & 7) == 0 && inside(p + n * .01f)) continue;
          V g = arriving(p, around(n, r), r); float m = max(g.x, g.z); if (m > 6) g = g * (6 / m); e = e + g; used++;
        }
        e = e * (3.14159265f / max(used, 1)); memcpy(&out[(y * lw + x) * 3], &e, 12);
      } }
    save(name + ".indirect", out);
    printf("%s %d %d low %d %d\n", name.c_str(), w, h, lw, lh);
  }
}
int main(int argc, char** argv) {
  string dir = argv[1]; float depth = FRONT - BACK, mid = (FRONT + BACK) / 2; (void)mid;
  V wood{.09, .035, .018}, books{.1, .05, .03}, wall{.107, .162, .117}, ceil{.089, .065, .044}, desk{.05, .02, .012};
  box({-WALL - .1f, -.1f, BACK - .1f}, {WALL + .1f, 0, FRONT + .1f}, {-1, 0, 0});
  box({-WALL - .1f, TOP - .01f, BACK - .1f}, {WALL + .1f, TOP + .1f, FRONT + .1f}, ceil);
  for (int s : {-1, 1}) { float x = s * (WALL - .01f); box({min(x, x + s * .1f), 0, BACK - .1f}, {max(x, x + s * .1f), TOP, FRONT + .1f}, wall); }
  box({-WALL, 0, FRONT - .01f}, {WALL, TOP, FRONT + .1f}, wall); box({-WALL, 0, BACK - .1f}, {WALL, TOP, BACK + .01f}, wall);
  auto face = [&](float x0, float x1, float z, int dir) { // shelves in front of a slab of books
    auto put = [&](float a0, float a1, float y0, float y1, float d0, float d1, V c) { float u = z + dir * d0, v = z + dir * d1; box({a0, y0, min(u, v)}, {a1, y1, max(u, v)}, c); };
    put(x0, x1, .09, 2.84, 0, .225, books);
    for (int r = 0; r <= 8; r++) put(x0, x1, .066 + r * .345, .094 + r * .345, 0, .293, wood);
    put(x0, x1, 0, .08, 0, .3, wood); put(x0 - .04, x1 + .04, 2.88, 2.97, 0, .363, wood); put(x0 - .07, x1 + .07, 2.965, 2.995, 0, .393, wood);
    for (int i = 0; i <= 3; i++) put(x0 + i * .9 - .03, x0 + i * .9 + .03, 0, 2.88, 0, .307, wood);
  };
  for (int i = 0; i < STACKS; i++) for (int s : {-1, 1}) {
    float a = s * NAVE, b = s * (NAVE + REACH); face(min(a, b), max(a, b), FIRST - i * CELL, 1); face(min(a, b), max(a, b), FIRST - i * CELL, -1);
    box({min(a, a - s * .03f), 0, FIRST - i * CELL - .31f}, {max(a, a - s * .03f), 2.88, FIRST - i * CELL + .31f}, wood);
  }
  for (int s : {-1, 1}) face(s * 2.75 - 1.35, s * 2.75 + 1.35, BACK + .012, 1);
  for (int i = -1; i <= STACKS; i++) { float z = max(FIRST - i * CELL, BACK + .1f); box({-WALL, TOP - .24f, z - .1f}, {WALL, TOP, z + .1f}, wood); }
  for (int s : {-1, 1}) box({s * (NAVE + .05f) - .08f, TOP - .18f, BACK}, {s * (NAVE + .05f) + .08f, TOP, FRONT}, wood);
  box({-.95, .722, -.62}, {.95, .76, .36}, desk); box({-.9, .6, -.57}, {.9, .722, .31}, desk);
  for (float x : {-.86f, .86f}) for (float z : {-.53f, .27f}) box({x - .035f, 0, z - .035f}, {x + .035f, .62, z + .035f}, desk);
  // Chairs
  FILE* f = fopen(argv[2], "r"); int nv, nt; if (fscanf(f, "%d %d", &nv, &nt) != 2) return 1;
  vector<V> P(nv), N(nv); for (int i = 0; i < nv; i++) if (fscanf(f, "%f %f %f %f %f %f", &P[i].x, &P[i].y, &P[i].z, &N[i].x, &N[i].y, &N[i].z) != 6) return 1;
  vector<int> I(nt * 3); for (int& i : I) if (fscanf(f, "%d", &i) != 1) return 1; fclose(f);
  struct Chair { V at; float turn; int cell; } chairs[2] = {{{3.35, 0, FIRST - 1.5f * CELL + .05f}, -1.25, 1}, {{-.55, 0, BACK + .95f}, .35, 4}};
  vector<V> CP[2], CN[2];
  for (int k = 0; k < 2; k++) {
    float c = cosf(chairs[k].turn), s = sinf(chairs[k].turn);
    auto turn = [&](V v) { return V{c * v.x + s * v.z, v.y, -s * v.x + c * v.z}; };
    for (int i = 0; i < nv; i++) { CP[k].push_back(turn(P[i]) + chairs[k].at); CN[k].push_back(turn(N[i])); }
    for (int i = 0; i < nt; i++) tri(CP[k][I[i * 3]], CP[k][I[i * 3 + 1]], CP[k][I[i * 3 + 2]], {.3, .26, .2});
  }
  nodes.reserve(prims.size() * 2 + 8); nodes.push_back({}); build(0, 0, prims.size());
  for (int i = -1; i < STACKS; i++) { float z = FIRST - (i + .5f) * CELL; lamps.push_back({{0, 2.85, z}, .11, NAVE_LAMP, i, 0}); for (int s : {-1, 1}) lamps.push_back({{s * 2.75f, 2.55, z}, .085, ALCOVE_LAMP, i, s}); }

  for (int i = -2; i < STACKS; i++) for (int s : {-1, 1}) panes.push_back({{s * (WALL - .02f), 1.95, FIRST - (i + .5f) * CELL}, {0, 0, .525}, {0, 1.05, 0}, {(float)-s, 0, 0}, .82});
  panes.push_back({{0, 2.05, BACK + .02f}, {.85, 0, 0}, {0, 1.35, 0}, {0, 0, 1}, .85});

  string job = argv[3]; daylight = argc > 4 && string(argv[4]) == "sky";
  if (job == "floor1" || job == "floor2") sheet(dir + "/floor", {-WALL, 0, BACK}, {WALL * 2, 0, 0}, {0, 0, depth}, {0, 1, 0}, 360, 744, job == "floor1" ? 1 : 2);
  if (job == "walls") {
    sheet(dir + "/ceiling", {-WALL, TOP - .01f, BACK}, {WALL * 2, 0, 0}, {0, 0, depth}, {0, -1, 0}, 180, 372, 3);
    sheet(dir + "/left", {-WALL + .01f, 0, BACK}, {0, 0, depth}, {0, TOP, 0}, {1, 0, 0}, 456, 99, 3);
    sheet(dir + "/front", {-WALL, 0, FRONT - .01f}, {WALL * 2, 0, 0}, {0, TOP, 0}, {0, 0, -1}, 219, 99, 3);
    sheet(dir + "/back", {-WALL, 0, BACK + .01f}, {WALL * 2, 0, 0}, {0, TOP, 0}, {0, 0, 1}, 219, 99, 3);
  }
  if (job == "volume") {
    const int nx = 26, ny = 20, nz = 142; vector<float> out(nx * ny * nz * 12, 0.f); vector<float> ok(nx * ny * nz, 0.f);
#pragma omp parallel for schedule(dynamic, 1)
    for (int z = 0; z < nz; z++) { Rng r{(uint64_t)(z * 6151 + 32452843) * 2654435761u + 3};
      for (int y = 0; y < ny; y++) for (int x = 0; x < nx; x++) {
        V p{(x + .5f) / nx * WALL, (y + .5f) / ny * TOP, BACK + (z + .5f) / nz * depth}; int at = (z * ny + y) * nx + x;
        bool in = inside(p); for (int k = 0; k <= STACKS && !in; k++) in = k < STACKS && fabsf(p.z - (FIRST - k * CELL)) < HALF + .01 && p.x > NAVE - .03 && p.x < NAVE + REACH && p.y < 2.99;
        if (in) continue; ok[at] = 1;
        V S{0, 0, 0}, D[3] = {{0, 0, 0}, {0, 0, 0}, {0, 0, 0}};
        auto put = [&](V L, V w, float solid) { S = S + L * (solid / 4); for (int k = 0; k < 3; k++) D[k] = D[k] + L * ((&w.x)[k] * solid / 2); };
        const int N = 420;
        for (int k = 0; k < N; k++) { float c = r() * 2 - 1, a = 6.2831853f * r(), s = sqrtf(1 - c * c); V w{s * cosf(a), c, s * sinf(a)}; V L = arriving(p, w, r); float m = max(L.x, L.z); if (m > 6) L = L * (6 / m); put(L, w, 12.5663706f / N); }
        int cell = max(-1, min(STACKS - 1, (int)floorf((FIRST - p.z) / CELL)));
        if (daylight) for (auto& g : panes) for (int a = 0; a < 6; a++) for (int b = 0; b < 6; b++) {
          V d = g.at + g.u * ((a + r()) / 3 - 1) + g.v * ((b + r()) / 3 - 1) - p; float dd = dot(d, d), len = sqrtf(dd); d = d * (1 / len);
          float k = -dot(d, g.n); if (k <= 0 || trace(p, d, len - .02f, nullptr)) continue;
          float L = outside(d) * g.open * k * 4 * sqrtf(dot(g.u, g.u) * dot(g.v, g.v)) / max(dd, .02f); put({L, L, L}, d, 1.f / 36);
        }
        else for (auto& l : lamps) {
          if (l.cell == cell && l.side >= 0) continue; // drawn exactly by the shader
          V dc = l.at - p; if (l.power.x / dot(dc, dc) < .01f) continue;
          for (int k = 0; k < 8; k++) { V d = l.at + ball(r) * l.r - p; float dd = dot(d, d), len = sqrtf(dd); d = d * (1 / len); if (!trace(p, d, len, nullptr)) put(l.power * (1 / dd), d, 1.f / 8); }
        }
        float* o = &out[at * 12]; memcpy(o, &S, 12); for (int k = 0; k < 3; k++) memcpy(o + 3 + k * 3, &D[k], 12);
      } }
    save(dir + "/volume", out); save(dir + "/volume.ok", ok);
  }
  if (job == "chairs") {
    vector<float> out(2 * nv * 3);
#pragma omp parallel for schedule(dynamic, 64)
    for (int j = 0; j < 2 * nv; j++) { int k = j / nv, i = j % nv; Rng r{(uint64_t)(j * 6151 + 86028121) * 2654435761u + 5};
      V n = norm(CN[k][i]), p = CP[k][i] + n * .004f; float open = 0;
      for (int s = 0; s < 256; s++) { Hit h; open += trace(p, around(n, r), .7, &h) ? min(1.f, h.t / .7f) * .6f : 1; }
      out[j * 3] = open / 256;
      V at[2] = {{0, 2.85, FIRST - (chairs[k].cell + .5f) * CELL}, {k ? -2.75f : 2.75f, 2.55, FIRST - (chairs[k].cell + .5f) * CELL}};
      for (int q = 0; q < 2; q++) { float v = 0; for (int s = 0; s < 64; s++) { V d = at[q] + ball(r) * .12f - p; float l = sqrtf(dot(d, d)); v += !trace(p, d * (1 / l), l, nullptr); } out[j * 3 + 1 + q] = v / 64; }
    }
    save(dir + "/chairs", out); printf("chairs %d\n", nv);
  }
}
