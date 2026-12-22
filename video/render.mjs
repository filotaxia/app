/* ============================================
   Video — Render
   ============================================ */

// Renderiza el video cuadro por cuadro con Chrome sin ventana y ffmpeg:
//
//   node video/render.mjs                → video/horizonte.mp4 (1080×1920, para redes)
//                                          y el liviano de la app (540×960):
//                                          src/assets/videos/onboarding/capa-4.mp4
//   node video/render.mjs --terrario 01  → el del reproductor de ese terrario (720×1280,
//                                          sin sonido): src/assets/videos/terrarios/tr01.mp4
//   … --sheet a.jpg                      → una hoja con un cuadro cada 0,5 s (de cualquiera)
//
// Chrome abre la página desde un servidor local y le manda cada cuadro (y el
// sonido) por POST. Chrome: el de CHROME=…, o el instalado en la Mac.

import { createServer } from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, extname, normalize } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const option = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
const sheet = option("--sheet");
const terrario = option("--terrario");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".otf": "font/otf" };

const temp = await mkdtemp(join(tmpdir(), "video-"));
const wav = join(temp, "sonido.wav");
// El video se reparte en partes que se renderizan a la vez, cada una con su
// Chrome y su ffmpeg, y al final se pegan (la hoja sale de una sola)
const PARTS = sheet ? 1 : 3;
const parts = Array.from({ length: PARTS }, (_, i) => join(temp, `parte-${i}.mp4`));
const encoders = parts.map((part) => spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", "30", "-i", "-",
  ...(sheet ? ["-vf", "scale=216:-1,tile=14x4", "-frames:v", "1", sheet]
    : ["-c:v", "libx264", "-crf", "24", "-preset", "medium", "-pix_fmt", "yuv420p", part])], { stdio: ["pipe", "inherit", "inherit"] }));
const encoded = Promise.all(encoders.map((encoder) => new Promise((resolve) => encoder.on("close", resolve))));

// Lo que corre adentro de la página
const driver = `
  while (!window.ready) await new Promise((r) => setTimeout(r, 50));
  const { drawFrame, canvas, DURATION, FPS, audio } = window.film;
  const post = (url, body) => fetch(url, { method: "POST", body });
  const step = ${sheet ? 0.5 : "1 / FPS"};
  const part = Number(new URLSearchParams(location.search).get("render"));
  const count = Math.round(DURATION / step), at = (n) => Math.round((count * n) / ${PARTS});
  for (let i = at(part); i < at(part + 1); i++) {
    drawFrame(i * step + ${sheet ? 0.2 : 0});
    await post("/frame/" + part, await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.97)));
  }
  if (part === 0 && ${!terrario}) await post("/audio", await audio());
  await post("/done");`;

let finish, ready = 0;
const done = new Promise((resolve) => (finish = resolve));
const server = createServer(async (request, response) => {
  if (request.method === "POST") {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    if (request.url.startsWith("/frame/")) {
      const { stdin } = encoders[Number(request.url.slice(7))];
      if (!stdin.destroyed) stdin.write(body);
    }
    if (request.url === "/audio") await writeFile(wav, body);
    if (request.url === "/error") finish(body.toString());
    if (request.url === "/done" && ++ready === PARTS) finish();
    return response.end();
  }
  const path = normalize(decodeURIComponent(request.url.split("?")[0]));
  try {
    let file = await readFile(join(ROOT, path));
    if (path === "/video/index.html") file = file.toString().replace("</html>",
      `<script>addEventListener("error", (e) => fetch("/error", { method: "POST", body: e.message }));
      addEventListener("unhandledrejection", (e) => fetch("/error", { method: "POST", body: String(e.reason) }));</script>
      <script type="module">${driver}</script></html>`);
    response.setHeader("Content-Type", TYPES[extname(path)] ?? "application/octet-stream");
    response.end(file);
  } catch { response.statusCode = 404; response.end(); }
}).listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));

const browsers = parts.map((_, i) => spawn(CHROME, ["--headless", "--use-angle=metal", "--enable-gpu", "--no-first-run",
  `--user-data-dir=${join(temp, `perfil-${i}`)}`, `http://127.0.0.1:${server.address().port}/video/index.html?render=${i}${terrario ? `&terrario=${terrario}` : ""}`], { stdio: "ignore" }));
const error = await done;
browsers.forEach((chrome) => chrome.kill());
encoders.forEach((encoder) => encoder.stdin.end());
await encoded;
server.close();
server.closeAllConnections();

if (error) console.error("Error en la página:", error);
else if (!sheet) {
  const list = join(temp, "partes.txt");
  await writeFile(list, parts.map((part) => `file '${part}'`).join("\n"));
  if (terrario) {
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list,
      "-vf", "scale=720:-2,hqdn3d=3:2:4:4", "-c:v", "libx264", "-crf", "32", "-preset", "slower", "-pix_fmt", "yuv420p", "-an",
      "-movflags", "+faststart", join(ROOT, `src/assets/videos/terrarios/tr${terrario}.mp4`)]);
  } else {
    const mux = (video, audio, file) => execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-i", wav, ...video,
      "-c:a", "aac", "-b:a", audio, "-movflags", "+faststart", "-shortest", join(ROOT, file)]);
    mux(["-c:v", "copy"], "160k", "video/horizonte.mp4");
    mux(["-vf", "scale=540:-2,hqdn3d=3:2:4:4", "-c:v", "libx264", "-crf", "34", "-preset", "slower", "-pix_fmt", "yuv420p"], "80k", "src/assets/videos/onboarding/capa-4.mp4");
  }
}
await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
process.exit(error ? 1 : 0);
