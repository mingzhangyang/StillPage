/*
 * Looks round from a summit over real mountains and writes down what is seen: range.py calls this.
 *
 *   range <heights.raw> <size> <cell> <out folder>
 *
 * Heights: size × size floats, metres above the eye, already stretched; the eye is in the middle,
 * the reader looks along -z (up in the picture), and the right hand is +x.
 */
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <thread>
#include <vector>
using namespace std;
typedef vector<float> Grid;
static int N; static float CELL;
static const float R = 6371000.f * 7 / 6, PI = 3.14159265f;
static float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static float smooth(float a, float b, float v) { float t = clampf((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static float at(const Grid& g, float x, float z) {
  float u = clampf(x / CELL + N * 0.5f, 0, N - 1.01f), v = clampf(z / CELL + N * 0.5f, 0, N - 1.01f);
  int i = (int)u, j = (int)v; float f = u - i, k = v - j; const float* p = &g[(size_t)j * N + i];
  return (p[0] * (1 - f) + p[1] * f) * (1 - k) + (p[N] * (1 - f) + p[N + 1] * f) * k;
}
static float mix(float a, float b, float t) { return a + (b - a) * t; }
template <class F> static void all(int n, F f) {
  int cores = max(1u, thread::hardware_concurrency()); vector<thread> t;
  for (int c = 0; c < cores; c++) t.emplace_back([=] { for (int i = c; i < n; i += cores) f(i); });
  for (auto& x : t) x.join();
}
static float chance(int x, int y, int s) {
  unsigned h = x * 374761393u + y * 668265263u + s * 2246822519u; h = (h ^ (h >> 13)) * 1274126177u;
  return ((h ^ (h >> 16)) & 0xffffff) / 16777215.f;
}
static float noise(float x, float y, int s) {
  int i = floor(x), j = floor(y); float f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  return (chance(i, j, s) * (1 - f) + chance(i + 1, j, s) * f) * (1 - g) + (chance(i, j + 1, s) * (1 - f) + chance(i + 1, j + 1, s) * f) * g;
}
/* The way of the sun over the day (0 to 1), and by night of the moon: the same in src/summit/hours.ts. */
static void sun(float t, float& x, float& y, float& z) {
  float a = (-150 + 110 * t) * PI / 180, h = 44 * sin(PI * t) * PI / 180;
  x = sin(a) * cos(h); y = sin(h); z = -cos(a) * cos(h);
}

int main(int argc, char** argv) {
  N = atoi(argv[2]); CELL = atof(argv[3]); string out = argv[4];
  Grid H((size_t)N * N);
  FILE* f = fopen(argv[1], "rb"); if (fread(H.data(), 4, H.size(), f) != H.size()) return 1; fclose(f);

  /* Gullies and ribs too fine for the survey: chance, drawn out along the way water and snow would take. */
  Grid fine(H.size(), 0.f), plain = H; // `plain`: what throws the shadows, without what is too fine for them
  const float STRETCH = atof(argv[5]), EYE = atof(argv[6]);
  for (int pass = 0; pass < 3; pass++) {
    const float wide[] = {170, 74, 34}, high[] = {30, 13, 5.5}; const int steps[] = {16, 18, 16};
    // The way down from everywhere, over a stretch as wide as the gully, so that they do not wind about.
    Grid downX(H.size()), downZ(H.size()), steep(H.size()), add(H.size(), 0.f);
    const int e = max(2, (int)(wide[pass] * 0.7f / CELL));
    all(N, [&](int j) {
      for (int i = 0; i < N; i++) {
        int a = max(0, i - e), b = min(N - 1, i + e), c = max(0, j - e), d = min(N - 1, j + e); size_t k = (size_t)j * N + i;
        float gx = (H[(size_t)j * N + b] - H[(size_t)j * N + a]) / ((b - a) * CELL), gz = (H[(size_t)d * N + i] - H[(size_t)c * N + i]) / ((d - c) * CELL), l = hypot(gx, gz);
        steep[k] = l; downX[k] = gx / (l + 1e-4f); downZ[k] = gz / (l + 1e-4f);
      }
    });
    all(N, [&, pass](int j) {
      for (int i = 0; i < N; i++) {
        float x0 = (i - N * 0.5f) * CELL, z0 = (j - N * 0.5f) * CELL, far = hypot(x0, z0); size_t here = (size_t)j * N + i;
        if (far > (pass ? 34000 : 50000) || far < 1200 || z0 > (pass ? 4000 : 14000) || steep[here] < 0.2f) continue;
        float sum = 0, n = 0;
        for (int way = -1; way < 2; way += 2) {
          float x = x0, z = z0;
          for (int s = 0; s < steps[pass]; s++) {
            size_t k = (size_t)clampf(z / CELL + N * 0.5f + 0.5f, 0, N - 1) * N + (size_t)clampf(x / CELL + N * 0.5f + 0.5f, 0, N - 1);
            x += way * downX[k] * wide[pass] * 0.6f; z += way * downZ[k] * wide[pass] * 0.6f;
            sum += noise(x / wide[pass], z / wide[pass], pass * 7 + 1); n++;
          }
        }
        // Averages of chance crowd about the middle; and ribs are sharp, but gullies round.
        float v = clampf((sum / n - 0.5f) * sqrt(n) * 1.35f, -1.4f, 1.4f), up = H[here] / STRETCH + EYE;
        v = v > 0 ? pow(v, 0.8f) : v * 0.8f;
        add[here] = v * high[pass] * smooth(0.25, 0.95, steep[here]) * mix(pass ? 0.12f : 0.6f, 1, smooth(3700, 4900, up)) * STRETCH;
      }
    });
    const float weigh[] = {0.55f, 0.6f, 0.3f};
    for (size_t i = 0; i < H.size(); i++) { H[i] += add[i]; fine[i] += add[i] / high[pass] * weigh[pass]; }
    fprintf(stderr, "gullies %d\n", pass);
  }

  /* When the sun gets to a place, and when it leaves: the longest stretch of the day. */
  auto hours = [&](float X, float y0, float Z, float& rises, float& sets) {
    const int K = 100; int best = 0, from = 0, run = 0, start = 0;
    for (int k = 0; k <= K; k++) {
      float x, y, z; bool lit = false;
      if (k < K) {
        sun((k + 0.5f) / K, x, y, z); float flat = hypot(x, z), rise = y / flat; x /= flat; z /= flat; lit = true;
        for (float d = CELL * 4; d < 60000; d = d * 1.05f + CELL * 0.6f) {
          float ray = y0 + rise * d + d * d / (2 * R), ox = X + x * d, oz = Z + z * d; if (ray > 4900) break;
          // What lies right round the reader is not as it is in truth, and has no part in this.
          if (ox * ox + oz * oz > 2000.f * 2000.f && at(plain, ox, oz) > ray) { lit = false; break; }
        }
      }
      if (lit) { if (!run) start = k; run++; } else { if (run > best) { best = run; from = start; } run = 0; }
    }
    rises = best ? (float)from / K : 1; sets = best ? (float)(from + best) / K : 0;
  };

  /* The sea of clouds as a map, round the eye and ever coarser outwards (as in src/summit/clouds.ts): the hours of light on it, and the land that stands in it. */
  {
    const int W = 512, HIGH = 256; const float NEAR = 40, FAR_ = 70000; vector<float> img((size_t)W * HIGH * 3);
    all(HIGH, [&](int j) {
      for (int i = 0; i < W; i++) {
        float a = ((i + 0.5f) / W - 0.5f) * 2 * PI, r = NEAR * pow(FAR_ / NEAR, (j + 0.5f) / HIGH), x = sin(a) * r, z = -cos(a) * r, land = at(plain, x, z);
        float* o = &img[((size_t)j * W + i) * 3];
        hours(x, max(land, -200.f) + 12, z, o[0], o[2]); o[1] = clampf((land + 800) / 1600, 0, 1);
      }
    });
    FILE* w = fopen((out + "/sea.raw").c_str(), "wb"); fwrite(img.data(), 4, img.size(), w); fclose(w);
  }

  struct Part { const char* name; int w, h; float from, to, low, high; } parts[] = {
    {"ahead", 4096, 640, -64, 64, -7, 13}, {"behind", 4096, 320, 64, 296, -7, 11.12f},
  };
  enum { NR, NU, FAR, COVER, SNOW, RISE, SET, OPEN, KINDS };
  for (auto& p : parts) {
    vector<float> img((size_t)p.w * p.h * KINDS, 0.f);
    const int SA = 2, SE = 3; const float da = (p.to - p.from) / p.w, de = (p.high - p.low) / p.h;
    all(p.w, [&](int i) {
      struct Hit { float d, x, z; };
      vector<vector<Hit>> seen(p.h);
      for (int s = 0; s < SA; s++) {
        float a = (p.from + (i + (s + 0.5f) / SA) * da) * PI / 180, sa = sin(a), ca = cos(a);
        int row = p.h * SE - 1; float d = 1800, before = d, was = -99;
        while (d < 61000 && row >= 0) {
          float y = at(H, sa * d, -ca * d) - d * d / (2 * R), e = atan2(y, d) * 180 / PI;
          while (row >= 0) {
            float want = p.high - (row + 0.5f) * de / SE;
            if (e < want) break;
            float t = was < -90 ? 1 : clampf((want - was) / max(e - was, 1e-6f), 0, 1), h = before + (d - before) * t;
            seen[row / SE].push_back({h, sa * h, -ca * h}); row--;
          }
          before = d; was = e; d += max(6.f, d * 0.0006f);
        }
      }
      float a = (p.from + (i + 0.5f) * da) * PI / 180, sa = sin(a), ca = cos(a);
      for (int j = 0; j < p.h; j++) {
        auto& v = seen[j]; if (v.empty()) continue;
        float* o = &img[((size_t)j * p.w + i) * KINDS];
        o[COVER] = (float)v.size() / (SA * SE);
        // What most of this dot shows; the rest of it is not mixed in.
        vector<float> ds; for (auto& h : v) ds.push_back(h.d);
        nth_element(ds.begin(), ds.begin() + ds.size() / 2, ds.end()); float mid = ds[ds.size() / 2];
        float n[3] = {0, 0, 0}, snow = 0, count = 0, X = 0, Z = 0; 
        for (auto& h : v) {
          if (fabs(log(h.d / mid)) > 0.03) continue;
          float e = max(CELL * 0.8f, h.d * de * PI / 180 * 0.5f);
          float gx = (at(H, h.x + e, h.z) - at(H, h.x - e, h.z)) / (2 * e), gz = (at(H, h.x, h.z + e) - at(H, h.x, h.z - e)) / (2 * e), l = 1 / sqrt(1 + gx * gx + gz * gz);
          n[0] -= gx * l; n[1] += l; n[2] -= gz * l;
          // Snow lies where it is high, not too steep, and most in the gullies and out of the sun.
          float up = at(H, h.x, h.z) / STRETCH + EYE, steep = hypot(gx, gz) / STRETCH, g = at(fine, h.x, h.z);
          float line = 4520 + 420 * (noise(h.x / 900, h.z / 900, 3) - 0.5f) + 120 * (noise(h.x / 210, h.z / 210, 5) - 0.5f) + 170 * gz * l + 300 * clampf(g, -1.2f, 1.2f);
          float lies = 1.0f + 0.9f * smooth(5100, 6700, up) - 0.42f * clampf(g, -1.2f, 1.2f) + 0.12f * (noise(h.x / 95, h.z / 95, 9) - 0.5f);
          snow += smooth(line - 190, line + 230, up) * (1 - smooth(lies, lies + 0.95f, steep));
          if (h.d == mid) { X = h.x; Z = h.z; }
          count++;
        }
        float l = 1 / sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]); for (float& c : n) c *= l;
        o[FAR] = mid; o[NR] = n[0] * ca + n[2] * sa; o[NU] = n[1]; o[SNOW] = snow / count;
        float y0 = max(at(plain, X, Z), at(H, X, Z)) + 12;
        hours(X, y0, Z, o[RISE], o[SET]);
        /* How much of the sky is seen. */
        float open = 0;
        for (int k = 0; k < 16; k++) {
          float b = k * PI / 8, x = cos(b), z = sin(b), top = 0;
          for (float d = CELL * 1.5f; d < 9000; d *= 1.3f) top = max(top, (at(plain, X + x * d, Z + z * d) - y0 + 12) / d);
          open += 1 - top / sqrt(1 + top * top);
        }
        o[OPEN] = open / 16;
      }
    });
    FILE* w = fopen((out + "/" + p.name + ".raw").c_str(), "wb"); fwrite(img.data(), 4, img.size(), w); fclose(w);
    fprintf(stderr, "%s\n", p.name);
  }
}
