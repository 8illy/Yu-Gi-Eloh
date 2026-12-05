// Top 8 graphic for whatever the Format selector currently shows (a format, a calendar month, a custom date range or all time).
// Drawn on a 1920x1080 canvas, shown in a dialog, and saved as a PNG. Needs the page globals D, S, curPer, periodName, fmtDate, CFG from index.html / lib.js.
//
// Saving a PNG needs a "clean" canvas, but the card-art host (images.ygoprodeck.com) does not allow its images to be used that way.
// So the avatars are fetched through an image proxy that does (default below). In config.json -> settings you can change it:
//   "graphicProxy": "https://wsrv.nl/?url={url}"   a proxy; {url} is replaced by the encoded avatar address
//   "graphicProxy": ""                              no proxy (only works if your avatar host allows cross-site use)
// If the avatars can't be fetched cleanly the graphic is still shown, but the browser will refuse to save it (see the note in the dialog).
(() => {
const W = 1920, H = 1080, DEF_PROXY = 'https://wsrv.nl/?url={url}', TIMEOUT = 12000;
const SANS = '"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif', SERIF = '"Iowan Old Style",Palatino,Georgia,serif';
const GOLD = '#e0b13a';
const TONE = (r, acc) => r === 1 ? '#f0c551' : r === 2 ? '#d4dae6' : r === 3 ? '#d0905a' : acc;   // rank colour: gold, silver, bronze, then the theme colour

// ---------- colour theme ----------
// The background, glow, header line and the frames of places 4-8 take their colour from the winner's avatar.
// (Reading the pixels needs a clean canvas, so for avatars that can't be read, and for greyscale art, the default blue theme is used.)
const DEFAULT_THEME = { bg: ['#0a101c', '#15203a', '#0b1120'], glow: ['rgba(154,164,255,.22)', 'rgba(154,164,255,0)'], line: [GOLD, 'rgba(224,177,58,0)'], acc: '#8597c2', accDim: 'rgba(133,151,194,.35)', numDim: 'rgba(133,151,194,.4)' };
function hue(r, g, b) { const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); if (!d) return 0; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round((h * 60 + 360) % 360) }
function themeFrom(img) {
	if (!img) return DEFAULT_THEME;
	let d; try { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 48, 48); d = g.getImageData(0, 0, 48, 48).data } catch { return DEFAULT_THEME }
	const N = 36, W8 = new Float64Array(N), R = new Float64Array(N), G = new Float64Array(N), B = new Float64Array(N); let tot = 0;
	for (let i = 0; i < d.length; i += 4) {   // vote for a hue with every colourful, not-too-dark pixel; stronger colours count more
		const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx / 255, s = mx ? (mx - mn) / mx : 0;
		if (s < .28 || v < .22) continue;
		const k = Math.floor(hue(r, g, b) / (360 / N)) % N, w = s * v; W8[k] += w; R[k] += r * w; G[k] += g * w; B[k] += b * w; tot += w;
	}
	if (tot < 40) return DEFAULT_THEME;   // greyscale or almost no colour
	let best = 0, bs = -1; for (let k = 0; k < N; k++) { const sc = W8[k] + .5 * W8[(k + N - 1) % N] + .5 * W8[(k + 1) % N]; if (sc > bs) { bs = sc; best = k } }
	let r = 0, g = 0, b = 0, w = 0; [best + N - 1, best, best + 1].forEach(k => { k %= N; r += R[k]; g += G[k]; b += B[k]; w += W8[k] });
	r /= w; g /= w; b /= w; const H = hue(r, g, b), mx = Math.max(r, g, b), sat = mx ? (mx - Math.min(r, g, b)) / mx : 0, k = Math.min(1, sat / .8), S = Math.round(30 + 25 * k);
	return { bg: [`hsl(${H},${S + 5}%,6%)`, `hsl(${H},${S}%,15%)`, `hsl(${H},${S + 5}%,7%)`], glow: [`hsla(${H},80%,60%,.28)`, `hsla(${H},80%,60%,0)`], line: [`hsl(${H},70%,64%)`, `hsla(${H},70%,64%,0)`],
		acc: `hsl(${H},40%,70%)`, accDim: `hsla(${H},40%,70%,.35)`, numDim: `hsla(${H},40%,70%,.4)` };
}

// ---------- images ----------
const proxy = () => { const s = typeof D === 'object' && D && D.settings; return s && s.graphicProxy != null ? String(s.graphicProxy) : DEF_PROXY };
const load = (src, cors) => new Promise((ok, no) => {
	const i = new Image(), t = setTimeout(() => no(new Error('timeout')), TIMEOUT);
	if (cors) i.crossOrigin = 'anonymous';
	i.onload = () => { clearTimeout(t); ok(i) }; i.onerror = () => { clearTimeout(t); no(new Error('load')) };
	i.src = src;
});
// Same-site image: used directly. Other site: through the proxy, else with a cross-site request, else as a plain image (the canvas can then be shown but not saved).
async function avatar(url) {
	let abs; try { abs = new URL(url, location.href) } catch { return null }
	if (abs.origin === location.origin) return load(abs.href).catch(() => null);
	const px = proxy();
	if (px) { try { return await load(px.replace('{url}', encodeURIComponent(abs.href)), true) } catch {} }
	else { try { return await load(abs.href, true) } catch {} }
	return load(abs.href).catch(() => null);
}

// ---------- drawing helpers ----------
function rrect(g, x, y, w, h, r) {
	g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function cover(g, img, x, y, w, h, fy = .35) {   // fill the box, cropping the picture; fy = how much of the crop is taken from the bottom (faces are usually high up)
	const s = Math.max(w / img.width, h / img.height), iw = w / s, ih = h / s;
	g.drawImage(img, (img.width - iw) / 2, (img.height - ih) * fy, iw, ih, x, y, w, h);
}
function fit(g, text, maxW, px, weight, family, min = 18) {   // shrink the text to fit; as a last resort cut it with "…"
	let s = px; g.font = `${weight} ${s}px ${family}`;
	while (g.measureText(text).width > maxW && s > min) { s -= 2; g.font = `${weight} ${s}px ${family}` }
	if (g.measureText(text).width > maxW) { let t = text; while (t.length > 1 && g.measureText(t + '…').width > maxW) t = t.slice(0, -1); text = t + '…' }
	return text;
}

// A player name as one line if it fits without shrinking much, otherwise two lines (split at a space or after a hyphen), otherwise shortened.
function nameLines(g, text, maxW, px, weight, family, min = 18) {
	const wd = (s, z) => { g.font = `${weight} ${z}px ${family}`; return g.measureText(s).width };
	for (let z = px; z >= Math.round(px * .62); z -= 2) if (wd(text, z) <= maxW) return { lines: [text], size: z };
	let best = null;
	for (let i = 1; i < text.length - 1; i++) {
		const c = text[i]; if (c !== ' ' && c !== '-') continue;
		const a = text.slice(0, c === ' ' ? i : i + 1).trim(), b = text.slice(c === ' ' ? i + 1 : i + 1).trim(); if (!a || !b) continue;
		const m = Math.max(wd(a, px), wd(b, px)); if (!best || m < best.m) best = { a, b, m };
	}
	if (best) {
		for (let z = px; z >= min; z -= 2) if (wd(best.a, z) <= maxW && wd(best.b, z) <= maxW) return { lines: [best.a, best.b], size: z };
		const z = min, cut = t => { while (t.length > 1 && wd(t + '…', z) > maxW) t = t.slice(0, -1); return wd(t, z) > maxW ? t + '…' : t };
		return { lines: [cut(best.a), cut(best.b)], size: z };
	}
	const t = fit(g, text, maxW, px, weight, family, min); return { lines: [t], size: parseInt(g.font.match(/(\d+)px/)[1], 10) };
}

// ---------- the graphic ----------
function layout() {   // big #1 tile on the left; #2-#4 top right; #5-#8 below
	const X0 = 60, X1 = W - 60, Y0 = 186, Y1 = 1020, G = 20, bigW = 800, rx = X0 + bigW + G, rw = X1 - rx, h1 = 456, h2 = Y1 - Y0 - h1 - G;
	const t = [{ r: 1, x: X0, y: Y0, w: bigW, h: Y1 - Y0, k: 0 }];
	for (let i = 0; i < 3; i++) { const w = (rw - 2 * G) / 3; t.push({ r: 2 + i, x: rx + i * (w + G), y: Y0, w, h: h1, k: 1 }) }
	for (let i = 0; i < 4; i++) { const w = (rw - 3 * G) / 4; t.push({ r: 5 + i, x: rx + i * (w + G), y: Y0 + h1 + G, w, h: h2, k: 2 }) }
	return t.map(o => ({ ...o, x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.w), h: Math.round(o.h) }));
}
const SIZES = [{ pad: 30, rank: 170, name: 84, elo: 46, r: 22, bw: 7 }, { pad: 18, rank: 104, name: 44, elo: 33, r: 16, bw: 5 }, { pad: 16, rank: 84, name: 34, elo: 27, r: 14, bw: 5 }];

function tile(g, o, p, img, th) {
	const z = SIZES[o.k], c = TONE(o.r, th.acc), { x, y, w, h } = o;
	// picture (or a plain panel with initials when there is none)
	g.save(); rrect(g, x, y, w, h, z.r); g.clip();
	const bg = g.createLinearGradient(x, y, x + w, y + h); bg.addColorStop(0, '#1d2842'); bg.addColorStop(1, '#0c1322'); g.fillStyle = bg; g.fillRect(x, y, w, h);
	if (p && img) cover(g, img, x, y, w, h);
	else if (p) { g.fillStyle = 'rgba(255,255,255,.12)'; g.font = `800 ${Math.round(h * .3)}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((p.name || '?').slice(0, 2).toUpperCase(), x + w / 2, y + h * .42); g.textAlign = 'left'; g.textBaseline = 'alphabetic' }
	const sh = g.createLinearGradient(0, y + h * .42, 0, y + h); sh.addColorStop(0, 'rgba(7,11,19,0)'); sh.addColorStop(1, 'rgba(7,11,19,.94)'); g.fillStyle = sh; g.fillRect(x, y + h * .42, w, h * .58);
	const tp = g.createLinearGradient(0, y, 0, y + h * .3); tp.addColorStop(0, 'rgba(7,11,19,.55)'); tp.addColorStop(1, 'rgba(7,11,19,0)'); g.fillStyle = tp; g.fillRect(x, y, w, h * .3);
	g.restore();
	// frame
	rrect(g, x + z.bw / 2, y + z.bw / 2, w - z.bw, h - z.bw, z.r - z.bw / 2); g.lineWidth = z.bw; g.strokeStyle = p ? c : th.accDim;
	if (!p) g.setLineDash([14, 12]); g.stroke(); g.setLineDash([]);
	// placement number
	g.font = `italic 900 ${z.rank}px ${SANS}`; g.lineJoin = 'round'; g.lineWidth = Math.max(8, z.rank * .09); g.strokeStyle = 'rgba(0,0,0,.7)';
	const nx = x + z.pad, ny = y + z.rank * .86 + 8; g.strokeText(o.r, nx, ny); g.fillStyle = p ? c : th.numDim; g.fillText(o.r, nx, ny);
	if (!p) return;
	// Elo plate and name
	const elo = `${Math.round(p.elo)} Elo`, ph = Math.round(z.elo * 1.6);
	g.font = `700 ${z.elo}px ${SANS}`; const pw = Math.round(g.measureText(elo).width + z.elo * 1.1), py = y + h - z.pad - ph;
	rrect(g, x + z.pad, py, pw, ph, ph / 2); g.fillStyle = 'rgba(224,177,58,.18)'; g.fill(); g.lineWidth = 2; g.strokeStyle = GOLD; g.stroke();
	g.fillStyle = '#f6d36e'; g.textBaseline = 'middle'; g.fillText(elo, x + z.pad + z.elo * .55, py + ph / 2 + 1); g.textBaseline = 'alphabetic';
	const nm = nameLines(g, p.name || '?', w - 2 * z.pad, z.name, 800, SANS), lh = Math.round(nm.size * 1.08), base = py - Math.round(nm.size * .28);
	g.font = `800 ${nm.size}px ${SANS}`; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 10; g.shadowOffsetY = 3; g.fillStyle = '#fff';
	nm.lines.forEach((t, i) => g.fillText(t, x + z.pad, base - (nm.lines.length - 1 - i) * lh));
	g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
}

function info() {   // what the graphic says about the selection
	const p = curPer(), ds = S.events.map(e => e.date).sort();
	const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
	// a format, month or range that has not finished yet runs up to today, so a picture viewed later still says when it was made
	const range = p => { const end = p.end && p.end < today ? p.end : today; return end === p.start ? fmtDate(p.start) : `${fmtDate(p.start)} – ${fmtDate(end)}` };
	let label, sub = '';
	if (PER === 'custom') { label = range(p); sub = 'Custom range' }          // a custom range is named by its dates
	else if (p) { label = periodName(p); sub = range(p) }                      // a format or a month: its real name (not "Current Format", which would go stale), then its dates
	else { label = 'All time'; if (ds.length) sub = `${fmtDate(ds[0])} – ${fmtDate(ds.at(-1))}` }
	return { label, sub };
}

async function build() {
	const list = S.list.slice(0, 8), tiles = layout(), nf = info();
	const logoEl = document.querySelector('img.logo');
	const [logo, ...imgs] = await Promise.all([load(logoEl && logoEl.src ? logoEl.src : 'logo.png').catch(() => null), ...list.map(p => avatar(CFG.avatar(p.avatar)))]);
	const th = themeFrom(imgs[0]);   // colours from the winner's avatar
	const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
	// background
	const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, th.bg[0]); bg.addColorStop(.55, th.bg[1]); bg.addColorStop(1, th.bg[2]); g.fillStyle = bg; g.fillRect(0, 0, W, H);
	const glow = g.createRadialGradient(W * .15, 0, 0, W * .15, 0, 900); glow.addColorStop(0, th.glow[0]); glow.addColorStop(1, th.glow[1]); g.fillStyle = glow; g.fillRect(0, 0, W, H);
	g.save(); g.globalAlpha = .05; g.strokeStyle = '#fff'; g.lineWidth = 2; for (let i = -H; i < W; i += 46) { g.beginPath(); g.moveTo(i, H); g.lineTo(i + H, 0); g.stroke() } g.restore();
	// header: logo, title, period
	let tx = 60;
	if (logo) { const lh = 100, lw = Math.min(460, Math.round(logo.width * lh / logo.height)); g.drawImage(logo, 60, 30, lw, Math.round(lw * logo.height / logo.width)); tx = 60 + lw + 48 }
	g.font = `italic 900 118px ${SANS}`; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.55)'; g.strokeText('TOP 8', tx, 122); g.fillStyle = '#f0c551'; g.fillText('TOP 8', tx, 122);
	const titleEnd = tx + g.measureText('TOP 8').width + 40, maxR = W - 60 - titleEnd;
	g.textAlign = 'right'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8;
	g.fillText(fit(g, nf.label, maxR, 62, 800, SERIF, 30), W - 60, nf.sub ? 92 : 112);
	g.shadowColor = 'transparent'; g.shadowBlur = 0;
	if (nf.sub) { g.fillStyle = '#9fb0d0'; g.fillText(fit(g, nf.sub, maxR, 32, 500, SANS, 20), W - 60, 136) }
	g.textAlign = 'left';
	const ln = g.createLinearGradient(60, 0, W - 60, 0); ln.addColorStop(0, th.line[1]); ln.addColorStop(.15, th.line[0]); ln.addColorStop(.85, th.line[0]); ln.addColorStop(1, th.line[1]); g.fillStyle = ln; g.fillRect(60, 160, W - 120, 3);
	// tiles
	tiles.forEach(o => tile(g, o, list[o.r - 1], imgs[o.r - 1], th));
	let clean = true; try { g.getImageData(0, 0, 1, 1) } catch { clean = false }   // throws if any picture was loaded in a way that stops the canvas being saved
	return { cv, clean, label: nf.label, count: list.length };
}

// ---------- dialog ----------
let box = null, token = 0, opener = null;
function close() {
	if (!box) return; token++; box.remove(); box = null; document.body.classList.remove('t8open'); document.removeEventListener('keydown', keys, true);
	if (opener && opener.isConnected) opener.focus(); opener = null;
}
function keys(e) {
	if (!box) return;
	if (e.key === 'Escape') { e.preventDefault(); close(); return }
	if (e.key === 'Tab') {   // keep Tab inside the dialog
		const f = [...box.querySelectorAll('button:not([disabled])')]; if (!f.length) return;
		const i = f.indexOf(document.activeElement), n = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
		e.preventDefault(); f[n].focus();
	}
}
const slug = s => 'top8-' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

async function open(trigger) {
	close(); opener = trigger; const my = ++token;
	box = document.createElement('div'); box.className = 't8m'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Top 8 graphic');
	box.innerHTML = '<div class=t8box><div class=t8bar><b>Top 8 graphic</b><span class=t8act><button type=button id=t8dl disabled>Download PNG</button><button type=button id=t8x>Close</button></span></div><div class=t8note id=t8n hidden></div><div class=t8cv id=t8c>Generating…</div></div>';
	document.body.appendChild(box); document.body.classList.add('t8open'); document.addEventListener('keydown', keys, true);
	box.addEventListener('click', e => { if (e.target === box) close() });
	box.querySelector('#t8x').onclick = close; box.querySelector('#t8x').focus();
	if (!S.list.length) { box.querySelector('#t8c').textContent = 'No players to show for this selection.'; return }
	let r; try { r = await build() } catch (e) { console.error(e); if (my === token) box.querySelector('#t8c').textContent = 'Could not generate the graphic (' + e.message + ').'; return }
	if (my !== token || !box) return;   // closed (or reopened) while it was being drawn
	const c = box.querySelector('#t8c'); c.textContent = ''; r.cv.setAttribute('aria-label', 'Top 8 for ' + r.label); c.appendChild(r.cv);
	const dl = box.querySelector('#t8dl'), note = box.querySelector('#t8n');
	if (r.clean) {
		dl.disabled = false;
		dl.onclick = () => r.cv.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = slug(r.label) + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }, 'image/png');
	} else {
		note.hidden = false;
		note.textContent = 'The avatars could not be loaded in a way that lets the browser save the picture, so Download is unavailable (taking a screenshot works). The site owner can fix this with an image proxy: settings.graphicProxy in config.json.';
	}
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-top8]'); if (b && typeof S !== 'undefined' && S) open(b) });
})();
