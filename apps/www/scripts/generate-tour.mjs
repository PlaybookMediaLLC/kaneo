// Builds the one-minute product tour from the real support screenshots (sample data): a slow
// camera move over each screen, crossfades between them, and WebVTT captions, so the text is
// readable, translatable and never baked into pixels. Needs ffmpeg with libx264.
// Usage: node scripts/generate-tour.mjs   → public/videos/tour.{mp4,vtt} and tour-poster.jpg
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("../", import.meta.url));
const shots = join(site, "public/images/product/support");
const out = join(site, "public/videos");
const seconds = 9;
const fade = 0.6;
const fps = 30;
const frames = seconds * fps;

// Each view is the visible part of the screen as fractions: left, top, width (16:10 like the
// screenshot, so height equals width as a fraction).
export const steps = [
  {
    file: "inbox.png",
    from: [0, 0, 1],
    to: [0.2, 0, 0.58],
    caption:
      "A customer asks in the inbox whether the CSV export can include comments.",
  },
  {
    file: "inbox.png",
    from: [0.2, 0, 0.58],
    to: [0.33, 0.3, 0.47],
    caption: "The reply links her request on the roadmap and adds her vote.",
  },
  {
    file: "assistant.png",
    from: [0, 0, 1],
    to: [0.205, 0, 0.62],
    caption: "Autopilot spots the same kind of request in other conversations.",
  },
  {
    file: "feedback.png",
    from: [0.2, 0, 0.8],
    to: [0.58, 0.15, 0.42],
    caption: "The roadmap shows what is planned, with every vote attached.",
  },
  {
    file: "changelog.png",
    from: [0, 0, 1],
    to: [0.14, 0.1, 0.58],
    caption:
      "When a request ships, the changelog names it and tells the people who asked.",
  },
  {
    file: "help-center.png",
    from: [0, 0, 1],
    to: [0.135, 0, 0.71],
    caption: "The help center answers the next person before they write in.",
  },
];

// Smoothstep from one view to the next over the clip; zoompan reads iw/ih as the input size.
const ease = `(on/${frames - 1})*(on/${frames - 1})*(3-2*on/${frames - 1})`;
const lerp = (a, b) => `(${a}+(${b - a})*${ease})`;
const inputs = steps.flatMap((step) => ["-i", join(shots, step.file)]);
const clips = steps.map(
  ({ from, to }, i) =>
    `[${i}:v]scale=5760:-1,zoompan=z='1/${lerp(from[2], to[2])}':x='${lerp(from[0], to[0])}*iw':y='${lerp(from[1], to[1])}*ih':d=${frames}:s=1280x800:fps=${fps},setsar=1,format=yuv420p[v${i}]`,
);
const fades = steps.slice(1).map((_, i) => {
  const offset = ((i + 1) * (seconds - fade)).toFixed(2);
  const input = i === 0 ? "[v0]" : `[x${i}]`;
  return `${input}[v${i + 1}]xfade=transition=fade:duration=${fade}:offset=${offset}[x${i + 1}]`;
});

mkdirSync(out, { recursive: true });
execFileSync(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    ...inputs,
    "-filter_complex",
    [...clips, ...fades].join(";"),
    "-map",
    `[x${steps.length - 1}]`,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "26",
    "-movflags",
    "+faststart",
    "-an",
    join(out, "tour.mp4"),
  ],
  { stdio: "inherit" },
);
execFileSync("ffmpeg", [
  "-y",
  "-loglevel",
  "error",
  "-ss",
  "1.5",
  "-i",
  join(out, "tour.mp4"),
  "-frames:v",
  "1",
  "-q:v",
  "4",
  join(out, "tour-poster.jpg"),
]);

const stamp = (time) => {
  const whole = Math.floor(time);
  const ms = Math.round((time - whole) * 1000);
  return `00:00:${String(whole).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
};
writeFileSync(
  join(out, "tour.vtt"),
  `WEBVTT\n\n${steps
    .map((step, i) => {
      const start = i * (seconds - fade);
      return `${stamp(start)} --> ${stamp(start + seconds - fade)}\n${step.caption}\n`;
    })
    .join("\n")}`,
);
console.log("Generated public/videos/tour.mp4, tour.vtt and tour-poster.jpg");
