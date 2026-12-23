
"use client";

import { useEffect, useId, useRef, useState } from "react";

export const CONFIG = {
    duration: 30,
    defaultTime: 4.2,
    playbackRate: 0.5,
    magnify: 3.0,
    seed: 1337,
    density: 76,
    linkDist: 45,
    motionRange: 25,
    coreClearance: 100,
    showReticle: false,
    showGlow: true,
    showFaces: true,
    seamlessLoop: true,
    faceThreshold: 0.25,
    drift: 2.0,
    orbitSpeed: 0.2 as number,
    wobble: 0.2,
    color: "#626b30",
    highlight: "#489d9d",
} as const;

const clamp = (v: number, min = 0, max = 1) =>
    Math.max(min, Math.min(max, v));

const rng32 = (seed: number) => {
    let a = seed >>> 0;

    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const edgeSeed = (base: number, a: number, b: number) => {
    const [lo, hi] = a < b ? [a, b] : [b, a];

    let h = (
        base ^
        Math.imul(lo + 1, 0x9e3779b1) ^
        Math.imul(hi + 1, 0x85ebca6b)
    ) >>> 0;

    h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;

    return (h ^ (h >>> 15)) >>> 0;
};

const contain = (
    x: number,
    y: number,
    z: number,
    maxR: number
): [number, number, number] => {
    const len = Math.hypot(x, y, z);

    if (len <= 1e-5) return [x, y, z];

    const k = (maxR * Math.tanh(len / maxR)) / len;

    return [x * k, y * k, z * k];
};

export interface PlexusVisualProps {
    seconds?: number;
    autoPlay?: boolean;
    rate?: number;
    loop?: boolean;
    focused?: boolean;
    className?: string;
}

export function PlexusVisual({
    seconds: controlledSeconds,
    autoPlay = true,
    rate = CONFIG.playbackRate,
    loop = true,
    focused = false,
    className,
}: PlexusVisualProps) {
    const glowId = useId().replace(/:/g, "");
    const svgRef = useRef<SVGSVGElement | null>(null);
    const duration = Math.max(0.001, CONFIG.duration);

    // FIX: Explicitly widen literal 4.2 to number.
    const [internalSeconds, setInternalSeconds] =
        useState<number>(CONFIG.defaultTime);

    const [box, setBox] = useState({ width: 480, height: 360 });

    useEffect(() => {
        const el = svgRef.current;

        if (!el || typeof ResizeObserver === "undefined") return;

        const sync = () => {
            const r = el.getBoundingClientRect();

            if (r.width > 0 && r.height > 0) {
                setBox({ width: r.width, height: r.height });
            }
        };

        sync();

        const ro = new ResizeObserver(sync);
        ro.observe(el);

        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        if (controlledSeconds !== undefined || !autoPlay) return;

        let raf = 0;
        let last = performance.now();

        const tick = (now: number) => {
            const dt = Math.min(0.1, (now - last) / 1000) * rate;
            last = now;

            setInternalSeconds((p) => {
                const next = p + dt;

                return next >= duration
                    ? (loop ? next % duration : duration)
                    : next;
            });

            raf = requestAnimationFrame(tick);
        };

        raf = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(raf);
    }, [controlledSeconds, autoPlay, rate, loop, duration]);

    const seconds = controlledSeconds ?? internalSeconds;
    const mag = clamp(CONFIG.magnify, 0.25, 4);

    const weight = clamp(
        1 / Math.sqrt(
            Math.max(
                0.25,
                Math.min(box.width / 480, box.height / 360)
            )
        ),
        0.65,
        2.2
    );

    const t = seconds / duration;
    const angle = t * Math.PI * 2;
    const orbit = CONFIG.orbitSpeed;

    const turns = (k: number) =>
        orbit === 0 ? 0 : Math.max(1, Math.round(orbit * k));

    const driftCycles = Math.max(1, Math.round(CONFIG.drift * 2));

    const yaw = CONFIG.seamlessLoop ? angle * turns(1) : angle * orbit;

    const pitch =
        (CONFIG.seamlessLoop
            ? Math.sin(angle * turns(0.85))
            : Math.sin(angle * orbit * 0.85)) * CONFIG.wobble;

    const roll =
        (CONFIG.seamlessLoop
            ? Math.cos(angle * turns(0.5))
            : Math.cos(angle * orbit * 0.5)) * 0.16;

    const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
    const [cxp, sxp] = [Math.cos(pitch), Math.sin(pitch)];
    const [cz, sz] = [Math.cos(roll), Math.sin(roll)];

    const cx = 240;
    const cyCenter = 180;
    const fov = 360;

    const areaRadius = 122 * mag;
    const clearance = CONFIG.coreClearance * mag;
    const motion = CONFIG.motionRange * mag;
    const linkDist = CONFIG.linkDist * mag;

    const rng = rng32(CONFIG.seed);

    const pts = Array.from({ length: CONFIG.density }, (_, i) => {
        const shell = i % 5;

        const minR =
            shell === 0
                ? clearance * 0.75
                : clearance + (shell - 1) * 14 * mag;

        const maxR =
            shell === 0
                ? Math.max(minR + 18 * mag, clearance + 26 * mag)
                : Math.min(areaRadius, minR + 34 * mag);

        const r = minR + (maxR - minR) * Math.pow(rng(), 0.55);

        const theta = rng() * Math.PI * 2;
        const phi = Math.acos(2 * rng() - 1);

        const harm = () =>
            CONFIG.seamlessLoop
                ? Math.max(
                    1,
                    Math.round((0.25 + rng() * 0.75) * driftCycles)
                )
                : 0.25 + rng() * 0.75;

        const [hx, hy, hz] = [harm(), harm(), harm()];

        const [px, py, pz] = [
            rng() * Math.PI * 2,
            rng() * Math.PI * 2,
            rng() * Math.PI * 2,
        ];

        const cell = motion * (0.45 + rng() * 0.55);

        const [x0, y0, z0] = contain(
            r * Math.sin(phi) * Math.cos(theta) +
            Math.sin(
                (CONFIG.seamlessLoop
                    ? angle * hx
                    : seconds * CONFIG.drift * hx) + px
            ) * cell,

            r * Math.sin(phi) * Math.sin(theta) * 0.9 +
            Math.cos(
                (CONFIG.seamlessLoop
                    ? angle * hy
                    : seconds * CONFIG.drift * hy) + py
            ) * cell,

            r * Math.cos(phi) +
            Math.sin(
                (CONFIG.seamlessLoop
                    ? angle * hz
                    : seconds * CONFIG.drift * hz) + pz
            ) * cell,

            areaRadius
        );

        const x1 = x0 * cy - z0 * sy;
        const z1 = x0 * sy + z0 * cy;

        const y2 = y0 * cxp - z1 * sxp;
        const z2 = y0 * sxp + z1 * cxp;

        const x3 = x1 * cz - y2 * sz;
        const y3 = x1 * sz + y2 * cz;

        const scale = fov / Math.max(120, fov + z2);

        return {
            x: x3,
            y: y3,
            z: z2,
            sx: cx + x3 * scale,
            sy: cyCenter + y3 * scale,
            scale,
        };
    });

    const links: Array<{
        x1: number;
        y1: number;
        x2: number;
        y2: number;
        z: number;
        o: number;
        w: number;
    }> = [];

    const edgeMap = new Map<string, number>();

    const neighbors: number[][] = Array.from(
        { length: pts.length },
        () => []
    );

    const key = (a: number, b: number) =>
        a < b ? `${a}:${b}` : `${b}:${a}`;

    for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(
                pts[j].x - pts[i].x,
                pts[j].y - pts[i].y,
                pts[j].z - pts[i].z
            );

            if (d >= linkDist) continue;

            const prox = 1 - d / linkDist;
            const pRng = rng32(edgeSeed(CONFIG.seed, i, j));

            const gate = clamp(
                (
                    clamp(
                        Math.pow(prox, 1.25) * 0.88 +
                        (pRng() - 0.5) * 2 * (0.52 - prox * 0.34)
                    ) - 0.25
                ) / 0.5
            );

            if (gate <= 0.02) continue;

            const depth = clamp(
                0.55 + ((pts[i].scale + pts[j].scale) * 0.5 - 0.8) * 0.6,
                0.35,
                1
            );

            const o = clamp(
                (0.16 + prox * 0.8) * depth * gate,
                0.04,
                0.98
            );

            links.push({
                x1: pts[i].sx,
                y1: pts[i].sy,
                x2: pts[j].sx,
                y2: pts[j].sy,
                z: (pts[i].z + pts[j].z) * 0.5,
                o,
                w: ((focused ? 0.9 : 0.6) + prox * 1.1) * weight,
            });

            edgeMap.set(key(i, j), o);
            neighbors[i].push(j);
            neighbors[j].push(i);
        }
    }

    const faces: Array<{
        points: string;
        z: number;
        o: number;
    }> = [];

    if (CONFIG.showFaces) {
        for (let i = 0; i < pts.length; i++) {
            const ni = neighbors[i];

            for (let a = 0; a < ni.length; a++) {
                const j = ni[a];

                if (j <= i) continue;

                const eIJ = edgeMap.get(key(i, j));

                if (eIJ === undefined) continue;

                for (let b = a + 1; b < ni.length; b++) {
                    const k = ni[b];

                    if (k <= j) continue;

                    const eIK = edgeMap.get(key(i, k));
                    const eJK = edgeMap.get(key(j, k));

                    if (eIK === undefined || eJK === undefined) continue;

                    const [pI, pJ, pK] = [pts[i], pts[j], pts[k]];

                    if (
                        Math.abs(
                            (pJ.sx - pI.sx) * (pK.sy - pI.sy) -
                            (pK.sx - pI.sx) * (pJ.sy - pI.sy)
                        ) * 0.5 <= 16
                    ) continue;

                    const mean = (eIJ + eIK + eJK) / 3;

                    if (mean >= CONFIG.faceThreshold) {
                        const ex = clamp(
                            (mean - CONFIG.faceThreshold) /
                            Math.max(0.05, 1 - CONFIG.faceThreshold)
                        );

                        faces.push({
                            points:
                                `${pI.sx.toFixed(1)},${pI.sy.toFixed(1)} ` +
                                `${pJ.sx.toFixed(1)},${pJ.sy.toFixed(1)} ` +
                                `${pK.sx.toFixed(1)},${pK.sy.toFixed(1)}`,
                            z: (pI.z + pJ.z + pK.z) / 3,
                            o: clamp(
                                (0.06 + ex * 0.18) * (focused ? 1.2 : 1),
                                0.05,
                                0.28
                            ),
                        });
                    }
                }
            }
        }

        faces.sort((a, b) => a.z - b.z);
    }

    links.sort((a, b) => a.z - b.z);

    const nodes = [...pts].sort((a, b) => a.z - b.z);

    const glowPeak =
        (focused ? 0.14 : 0.08) * (0.9 + Math.sin(angle) * 0.1);

    return (
        <svg
            ref={svgRef}
            viewBox="0 0 480 360"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Plexus 3D Lattice"
            className={className}
            style={{
                background: "transparent",
                width: "100%",
                height: "100%",
                display: "block",
            }}
        >
            {CONFIG.showGlow && (
                <>
                    <defs>
                        <radialGradient
                            id={glowId}
                            cx="50%"
                            cy="50%"
                            r="44%"
                        >
                            <stop
                                offset="0%"
                                stopColor={CONFIG.color}
                                stopOpacity={glowPeak.toFixed(3)}
                            />
                            <stop
                                offset="100%"
                                stopColor={CONFIG.color}
                                stopOpacity="0"
                            />
                        </radialGradient>
                    </defs>

                    <circle
                        cx={cx}
                        cy={cyCenter}
                        r={116 * mag}
                        fill={`url(#${glowId})`}
                    />
                </>
            )}

            {CONFIG.showReticle && (
                <circle
                    cx={cx}
                    cy={cyCenter}
                    r={132 * mag}
                    fill="none"
                    stroke={CONFIG.color}
                    strokeWidth={0.8 * weight}
                    strokeOpacity={focused ? 0.55 : 0.28}
                />
            )}

            {faces.map((f, i) => (
                <polygon
                    key={i}
                    points={f.points}
                    fill={CONFIG.color}
                    fillOpacity={f.o.toFixed(3)}
                />
            ))}

            {links.map((l, i) => (
                <line
                    key={i}
                    x1={l.x1.toFixed(1)}
                    y1={l.y1.toFixed(1)}
                    x2={l.x2.toFixed(1)}
                    y2={l.y2.toFixed(1)}
                    stroke={CONFIG.color}
                    strokeWidth={l.w.toFixed(2)}
                    strokeOpacity={l.o.toFixed(2)}
                />
            ))}

            {nodes.map((pt, i) => {
                const r = Math.max(
                    1.1,
                    (focused ? 2.4 : 1.9) * pt.scale * weight
                );

                return (
                    <g key={i}>
                        <circle
                            cx={pt.sx.toFixed(1)}
                            cy={pt.sy.toFixed(1)}
                            r={r.toFixed(2)}
                            fill={CONFIG.color}
                            fillOpacity={clamp(
                                0.55 + pt.scale * 0.45,
                                0.4,
                                1
                            ).toFixed(2)}
                        />

                        <circle
                            cx={pt.sx.toFixed(1)}
                            cy={pt.sy.toFixed(1)}
                            r={(r * 0.45).toFixed(2)}
                            fill={CONFIG.highlight}
                            fillOpacity={clamp(
                                0.45 + pt.scale * 0.45,
                                0.35,
                                0.95
                            ).toFixed(2)}
                        />
                    </g>
                );
            })}
        </svg>
    );
}

export default PlexusVisual;
