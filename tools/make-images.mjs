/* Renders docs/assets/icon.svg from js/art.js, plus HTML for the PNG sizes. SPDX-License-Identifier: GPL-3.0-or-later */
import fs from "node:fs"; import { logoSVG, portraitSVG, pieceSVG } from "../docs/js/art.js";
fs.writeFileSync(new URL("../docs/assets/icon.svg", import.meta.url), logoSVG(512));
const f = `<style>@font-face{font-family:F;src:url(file://${new URL("../docs/assets/figtree-latin-wght-normal.woff2", import.meta.url).pathname});font-weight:300 900}body{margin:0;font-family:F}</style>`;
fs.writeFileSync("/tmp/icon.html", f + `<div style="width:512px;height:512px">${logoSVG(512)}</div>`);
const faces = ["kofi", "sana", "ravi", "amara", "hugo", "yuki", "zainab", "diego", "okoro"];
const sq = Array.from({ length: 64 }, (_, i) => `<i style="background:${(i + (i >> 3)) % 2 ? "#5f8fa3" : "#e6ebe6"}"></i>`).join("");
fs.writeFileSync("/tmp/story.html", f + `<div style="width:1080px;height:1920px;background:#1b2333;color:#f3f5f9;position:relative;overflow:hidden"><div style="position:absolute;left:90px;top:250px;font-size:168px;font-weight:850;letter-spacing:-.045em;line-height:.92">Brilliant<br>Chess</div><div style="position:absolute;left:-60px;top:700px;width:1200px;height:1200px;display:grid;grid-template-columns:repeat(8,1fr);transform:rotate(-8deg)"><style>i{display:block}</style>${sq}</div>${faces.map((n, i) => `<div style="position:absolute;width:250px;height:250px;border-radius:56px;overflow:hidden;left:${95 + (i % 3) * 320}px;top:${820 + ((i / 3) | 0) * 320}px;box-shadow:0 14px 40px rgba(0,0,0,.4)">${portraitSVG(n)}</div>`).join("")}</div>`);
void pieceSVG;
