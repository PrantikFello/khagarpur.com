"use client";

import { useEffect, useId, useRef, useState } from "react";

export type ThemeMode = "dark" | "light";
export type ThemeColor = string | readonly [string, string];

// Config panel: adjust `magnify`, `randomSeed` (fresh positions per mount), and theme colors.
export const CONFIG = {
    duration: 23,
    defaultTime: 4.2,
    playbackRate: 0.5,
    magnify: 2.5,
    randomSeed: false,
    seed: 8,
    density: 100,
    linkDist: 40,
    motionRange: 20,
    coreClearance: 100,
    showReticle: false,
    showGlow: true,
    showFaces: true,
    seamlessLoop: true,
    faceThreshold: 0.2,
    drift: 0.6,
    orbitSpeed: 0.5,
    wobble: 0.2,
    color: ["#2c1001", "#ffcaca"],
} as const;

const MAGNIFY = Math.max(0.25, Math.min(4.0, Number(CONFIG.magnify) || 1));

function resolveThemeColor(color: ThemeColor, theme: ThemeMode): string {
    if (typeof color === "string") return color;
    return theme === "light" ? color[0] : color[1];
}

function clamp(v: number, min = 0, max = 1): number {
    return Math.max(min, Math.min(max, v));
}

function generateTrueSeed(): number {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        const buf = new Uint32Array(1);
        crypto.getRandomValues(buf);
        return buf[0] >>> 0;
    }
    return (Math.random() * 0xffffffff) >>> 0;
}

function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function edgeSeed(baseSeed: number, a: number, b: number): number {
    const lo = a < b ? a : b;
    const hi = a < b ? b : a;
    let h =
        (baseSeed ^ Math.imul(lo + 1, 0x9e3779b1) ^ Math.imul(hi + 1, 0x85ebca6b)) >>> 0;
    h ^= h >>> 16;
    h = Math.imul(h, 0x7feb352d) >>> 0;
    h ^= h >>> 15;
    return h >>> 0;
}

function softContainRadius(
    x: number,
    y: number,
    z: number,
    maxRadius: number
): [number, number, number] {
    const len = Math.hypot(x, y, z);
    if (len <= 1e-5) return [x, y, z];
    const contained = maxRadius * Math.tanh(len / maxRadius);
    const k = contained / len;
    return [x * k, y * k, z * k];
}

function detectTheme(): ThemeMode {
    if (typeof document !== "undefined") {
        const attr = document.documentElement.getAttribute("data-theme");
        if (attr === "light" || attr === "dark") return attr;
        if (document.documentElement.classList.contains("light")) return "light";
    }
    return "dark";
}

export interface PlexusVisualProps {
    seconds?: number;
    theme?: ThemeMode;
    autoPlay?: boolean;
    rate?: number;
    loop?: boolean;
    focused?: boolean;
    className?: string;
}

export function PlexusVisual({
    seconds: controlledSeconds,
    theme,
    autoPlay = true,
    rate = CONFIG.playbackRate,
    loop = true,
    focused = false,
    className,
}: PlexusVisualProps) {
    const glowId = useId().replace(/:/g, "");
    const svgRef = useRef<SVGSVGElement | null>(null);
    const duration = Math.max(0.001, CONFIG.duration);

    const [activeSeed] = useState<number>(() =>
        CONFIG.randomSeed ? generateTrueSeed() : CONFIG.seed >>> 0
    );
    const [internalSeconds, setInternalSeconds] = useState<number>(CONFIG.defaultTime ?? 0);
    const [docTheme, setDocTheme] = useState<ThemeMode>("dark");
    const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
        width: 480,
        height: 360,
    });

    useEffect(() => {
        setDocTheme(detectTheme());
        if (theme !== undefined || typeof MutationObserver === "undefined") return;
        const observer = new MutationObserver(() => setDocTheme(detectTheme()));
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme", "class"],
        });
        return () => observer.disconnect();
    }, [theme]);

    useEffect(() => {
        const el = svgRef.current;
        if (!el || typeof ResizeObserver === "undefined") return;

        const updateSize = () => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setBoxSize((prev) =>
                    Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1
                        ? prev
                        : { width: rect.width, height: rect.height }
                );
            }
        };

        updateSize();
        const ro = new ResizeObserver(updateSize);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        if (controlledSeconds !== undefined || !autoPlay) return;
        let rafId = 0;
        let lastTs = performance.now();
        const tick = (now: number) => {
            const dt = Math.min(0.1, (now - lastTs) / 1000) * rate;
            lastTs = now;
            setInternalSeconds((prev) => {
                const next = prev + dt;
                return next >= duration ? (loop ? next % duration : duration) : next;
            });
            rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, [controlledSeconds, autoPlay, rate, loop, duration]);

    const seconds = controlledSeconds ?? internalSeconds;
    const activeTheme: ThemeMode = theme ?? docTheme;

    const fittedScale = Math.min(boxSize.width / 480, boxSize.height / 360);
    const weightCompensation = clamp(1 / Math.sqrt(Math.max(0.25, fittedScale)), 0.65, 2.2);
    const effectiveLinkDist = CONFIG.linkDist * MAGNIFY;

    const renderScene = () => {
        const t = seconds / duration;
        const cycleAngle = t * Math.PI * 2;
        const orbitSpeed: number = CONFIG.orbitSpeed;
        const quantizeTurns = (turns: number) =>
            turns === 0 ? 0 : Math.max(0.1, Math.round(turns * 10) / 10);

        const yawTurns = quantizeTurns(orbitSpeed);
        const pitchTurns = quantizeTurns(orbitSpeed * 0.85);
        const rollTurns = quantizeTurns(orbitSpeed * 0.5);
        const driftCycles = Math.max(0.5, Math.round(CONFIG.drift * 2) / 2);
        const rng = mulberry32(activeSeed);
        const strokeColor = resolveThemeColor(CONFIG.color, activeTheme);
        const coreHighlight = activeTheme === "light" ? "#0f172a" : "#ffffff";
        const cx = 240;
        const cy = 180;
        const fov = 360;
        const areaRadius = 122 * MAGNIFY;
        const clearance = CONFIG.coreClearance * MAGNIFY;
        const motion = CONFIG.motionRange * MAGNIFY;

        const yaw = CONFIG.seamlessLoop
            ? cycleAngle * yawTurns
            : cycleAngle * CONFIG.orbitSpeed;
        const pitch = CONFIG.seamlessLoop
            ? Math.sin(cycleAngle * pitchTurns) * CONFIG.wobble
            : Math.sin(cycleAngle * CONFIG.orbitSpeed * 0.85) * CONFIG.wobble;
        const roll = CONFIG.seamlessLoop
            ? Math.cos(cycleAngle * rollTurns) * 0.16
            : Math.cos(cycleAngle * CONFIG.orbitSpeed * 0.5) * 0.16;

        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const cosX = Math.cos(pitch);
        const sinX = Math.sin(pitch);
        const cosZ = Math.cos(roll);
        const sinZ = Math.sin(roll);

        const pts = Array.from({ length: CONFIG.density }, (_, i) => {
            const shell = i % 5;
            const minR = shell === 0 ? clearance * 0.75 : clearance + (shell - 1) * 14 * MAGNIFY;
            const maxR =
                shell === 0
                    ? Math.max(minR + 18 * MAGNIFY, clearance + 26 * MAGNIFY)
                    : Math.min(areaRadius, minR + 34 * MAGNIFY);
            const baseRadius = minR + (maxR - minR) * Math.pow(rng(), 0.55);
            const theta = rng() * Math.PI * 2;
            const phi = Math.acos(2 * rng() - 1);

            const anchorX = baseRadius * Math.sin(phi) * Math.cos(theta);
            const anchorY = baseRadius * Math.sin(phi) * Math.sin(theta) * 0.9;
            const anchorZ = baseRadius * Math.cos(phi);

            const harmX = CONFIG.seamlessLoop
                ? Math.max(1, Math.round(0.25 + rng() * 0.75) * driftCycles)
                : 0.25 + rng() * 0.75;
            const harmY = CONFIG.seamlessLoop
                ? Math.max(1, Math.round(0.25 + rng() * 0.75) * driftCycles)
                : 0.25 + rng() * 0.75;
            const harmZ = CONFIG.seamlessLoop
                ? Math.max(1, Math.round(0.25 + rng() * 0.75) * driftCycles)
                : 0.25 + rng() * 0.75;

            const phaseX = rng() * Math.PI * 2;
            const phaseY = rng() * Math.PI * 2;
            const phaseZ = rng() * Math.PI * 2;

            const driftArgX = CONFIG.seamlessLoop
                ? cycleAngle * harmX
                : seconds * CONFIG.drift * harmX;
            const driftArgY = CONFIG.seamlessLoop
                ? cycleAngle * harmY
                : seconds * CONFIG.drift * harmY;
            const driftArgZ = CONFIG.seamlessLoop
                ? cycleAngle * harmZ
                : seconds * CONFIG.drift * harmZ;

            const cellRadius = motion * (0.45 + rng() * 0.55);
            const [x0, y0, z0] = softContainRadius(
                anchorX + Math.sin(driftArgX + phaseX) * cellRadius,
                anchorY + Math.cos(driftArgY + phaseY) * cellRadius,
                anchorZ + Math.sin(driftArgZ + phaseZ) * cellRadius,
                areaRadius
            );

            const x1 = x0 * cosY - z0 * sinY;
            const z1 = x0 * sinY + z0 * cosY;
            const y2 = y0 * cosX - z1 * sinX;
            const z2 = y0 * sinX + z1 * cosX;
            const x3 = x1 * cosZ - y2 * sinZ;
            const y3 = x1 * sinZ + y2 * cosZ;
            const scale = fov / Math.max(120, fov + z2);

            return {
                x: x3,
                y: y3,
                z: z2,
                sx: cx + x3 * scale,
                sy: cy + y3 * scale,
                scale,
            };
        });

        const links: Array<{
            x1: number;
            y1: number;
            x2: number;
            y2: number;
            zAvg: number;
            opacity: number;
            width: number;
        }> = [];
        const edgeIntensity = new Map<string, number>();
        const neighbors: number[][] = Array.from({ length: pts.length }, () => []);
        const edgeKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);

        for (let i = 0; i < pts.length; i++) {
            for (let j = i + 1; j < pts.length; j++) {
                const dist3 = Math.hypot(
                    pts[j].x - pts[i].x,
                    pts[j].y - pts[i].y,
                    pts[j].z - pts[i].z
                );
                if (dist3 >= effectiveLinkDist) continue;
                const proximity = clamp(1 - dist3 / effectiveLinkDist, 0, 1);
                const pairRng = mulberry32(edgeSeed(activeSeed, i, j));
                const renderChance = clamp(
                    Math.pow(proximity, 1.25) * 0.88 + (pairRng() - 0.5) * 2 * (0.52 - proximity * 0.34),
                    0,
                    1
                );
                const gateWeight = clamp((renderChance - 0.25) / 0.5, 0, 1);
                if (gateWeight <= 0.02) continue;

                const depthFade = clamp(
                    0.55 + ((pts[i].scale + pts[j].scale) * 0.5 - 0.8) * 0.6,
                    0.35,
                    1
                );
                const intensity = clamp(
                    (0.16 + proximity * 0.8) * depthFade * gateWeight,
                    0.04,
                    0.98
                );
                links.push({
                    x1: pts[i].sx,
                    y1: pts[i].sy,
                    x2: pts[j].sx,
                    y2: pts[j].sy,
                    zAvg: (pts[i].z + pts[j].z) * 0.5,
                    opacity: intensity,
                    width: ((focused ? 0.9 : 0.6) + proximity * 1.1) * weightCompensation,
                });
                edgeIntensity.set(edgeKey(i, j), intensity);
                neighbors[i].push(j);
                neighbors[j].push(i);
            }
        }

        const faces: Array<{ points: string; zAvg: number; opacity: number }> = [];
        if (CONFIG.showFaces) {
            for (let i = 0; i < pts.length; i++) {
                const ni = neighbors[i];
                for (let a = 0; a < ni.length; a++) {
                    const j = ni[a];
                    if (j <= i) continue;
                    const eIJ = edgeIntensity.get(edgeKey(i, j));
                    if (eIJ === undefined) continue;
                    for (let b = a + 1; b < ni.length; b++) {
                        const k = ni[b];
                        if (k <= j) continue;
                        const eIK = edgeIntensity.get(edgeKey(i, k));
                        const eJK = edgeIntensity.get(edgeKey(j, k));
                        if (eIK === undefined || eJK === undefined) continue;
                        const pI = pts[i];
                        const pJ = pts[j];
                        const pK = pts[k];
                        if (
                            Math.abs(
                                (pJ.sx - pI.sx) * (pK.sy - pI.sy) - (pK.sx - pI.sx) * (pJ.sy - pI.sy)
                            ) *
                            0.5 <=
                            16
                        ) {
                            continue;
                        }
                        const mean = (eIJ + eIK + eJK) / 3;
                        if (mean >= CONFIG.faceThreshold) {
                            const excess = clamp(
                                (mean - CONFIG.faceThreshold) / Math.max(0.05, 1 - CONFIG.faceThreshold),
                                0,
                                1
                            );
                            faces.push({
                                points: `${pI.sx.toFixed(1)},${pI.sy.toFixed(1)} ${pJ.sx.toFixed(1)},${pJ.sy.toFixed(1)} ${pK.sx.toFixed(1)},${pK.sy.toFixed(1)}`,
                                zAvg: (pI.z + pJ.z + pK.z) / 3,
                                opacity: clamp((0.06 + excess * 0.18) * (focused ? 1.2 : 1), 0.05, 0.28),
                            });
                        }
                    }
                }
            }
            faces.sort((a, b) => a.zAvg - b.zAvg);
        }

        links.sort((a, b) => a.zAvg - b.zAvg);
        const sortedNodes = [...pts].sort((a, b) => a.z - b.z);
        const glowPeak = (focused ? 0.14 : 0.08) * (0.9 + Math.sin(cycleAngle) * 0.1);

        return (
            <g>
                {CONFIG.showGlow && (
                    <>
                        <defs>
                            <radialGradient id={glowId} cx="50%" cy="50%" r="44%">
                                <stop offset="0%" stopColor={strokeColor} stopOpacity={glowPeak.toFixed(3)} />
                                <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                            </radialGradient>
                        </defs>
                        <circle cx={cx} cy={cy} r={116 * MAGNIFY} fill={`url(#${glowId})`} />
                    </>
                )}
                {CONFIG.showReticle && (
                    <circle
                        cx={cx}
                        cy={cy}
                        r={132 * MAGNIFY}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={0.8 * weightCompensation}
                        strokeOpacity={focused ? 0.55 : 0.28}
                    />
                )}
                {faces.map((f, idx) => (
                    <polygon
                        key={idx}
                        points={f.points}
                        fill={strokeColor}
                        fillOpacity={f.opacity.toFixed(3)}
                        stroke="none"
                    />
                ))}
                {links.map((l, idx) => (
                    <line
                        key={idx}
                        x1={l.x1.toFixed(1)}
                        y1={l.y1.toFixed(1)}
                        x2={l.x2.toFixed(1)}
                        y2={l.y2.toFixed(1)}
                        stroke={strokeColor}
                        strokeWidth={l.width.toFixed(2)}
                        strokeOpacity={l.opacity.toFixed(2)}
                    />
                ))}
                {sortedNodes.map((pt, idx) => {
                    const r = Math.max(1.1, (focused ? 2.4 : 1.9) * pt.scale * weightCompensation);
                    return (
                        <g key={idx}>
                            <circle
                                cx={pt.sx.toFixed(1)}
                                cy={pt.sy.toFixed(1)}
                                r={r.toFixed(2)}
                                fill={strokeColor}
                                fillOpacity={clamp(0.55 + pt.scale * 0.45, 0.4, 1).toFixed(2)}
                            />
                            <circle
                                cx={pt.sx.toFixed(1)}
                                cy={pt.sy.toFixed(1)}
                                r={(r * 0.45).toFixed(2)}
                                fill={coreHighlight}
                                fillOpacity={clamp(0.45 + pt.scale * 0.45, 0.35, 0.95).toFixed(2)}
                            />
                        </g>
                    );
                })}
            </g>
        );
    };

    return (
        <svg
            ref={svgRef}
            viewBox="0 0 480 360"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Plexus 3D Lattice"
            data-theme={activeTheme}
            className={className}
            style={{
                background: "transparent",
                width: "100%",
                height: "100%",
                minWidth: 0,
                minHeight: 0,
                maxWidth: "100%",
                maxHeight: "100%",
                display: "block",
            }}
        >
            <title>Plexus 3D Lattice</title>
            <desc>
                Scattered 3D lattice with continuous cycle-locked drift, soft radial containment,
                proximity links, and triangle faces.
            </desc>
            {renderScene()}
        </svg>
    );
}

export default PlexusVisual;