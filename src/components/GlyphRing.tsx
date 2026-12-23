"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

export const CONFIG = {
    count: 28,
    radius: 138,
    spinDegPerSec: 10,
    // Random glitch timing bounds (seconds between bursts, and burst duration)
    glitchIntervalMinSec: 0.15,
    glitchIntervalMaxSec: 1.6,
    glitchBurstMinSec: 0.05,
    glitchBurstMaxSec: 0.24,
    glitchChance: 0.22,
    jitterPx: 3.5,
    color: "#d8fff1",
    glow: true,
    seed: 1337,
} as const;

const GLYPHS = [
    "M-6,-2 Q0,-9 7,-1",
    "M-5,4 L2,-6 L6,5",
    "M-6,-5 Q4,0 -5,6",
    "M0,-7 L0,7 M-5,-1 L5,2",
    "M-6,1 Q0,-7 6,2 M-2,5 L4,6",
    "M-5,-4 L5,-2 L-3,6",
    "M-4,-6 Q-7,2 3,6",
    "M-6,0 L6,-5 M1,-1 L5,6",
    "M-5,5 Q2,-6 6,-3",
    "M-3,-6 L4,-1 L-5,5",
] as const;

const rng32 = (seed: number) => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const randRange = (rand: () => number, min: number, max: number) => {
    const lo = Math.max(0, Math.min(min, max));
    const hi = Math.max(lo, Math.max(min, max));
    return lo + rand() * (hi - lo);
};

export interface GlyphRingProps {
    className?: string;
    rate?: number;
}

export function GlyphRing({ className, rate = 1 }: GlyphRingProps) {
    const glowId = useId().replace(/:/g, "");
    const [tick, setTick] = useState(0);
    const [angle, setAngle] = useState(0);
    const timingRngRef = useRef<() => number>(rng32(CONFIG.seed ^ 0xa5a5a5a5));

    const slots = useMemo(() => {
        const rand = rng32(CONFIG.seed);
        return Array.from({ length: CONFIG.count }, (_, i) => ({
            baseAngle: (i / CONFIG.count) * Math.PI * 2 + (rand() - 0.5) * 0.09,
            radiusOffset: (rand() - 0.5) * 8,
            glyphIndex: Math.floor(rand() * GLYPHS.length),
            scale: 0.72 + rand() * 0.58,
            dot: rand() < 0.25,
        }));
    }, []);

    useEffect(() => {
        let raf = 0;
        let last = performance.now();
        const rand = timingRngRef.current;

        let nextBurstIn = randRange(rand, CONFIG.glitchIntervalMinSec, CONFIG.glitchIntervalMaxSec);
        let burstRemaining = 0;
        let subPulseIn = 0;
        let glitchBucket = 0;

        const frame = (now: number) => {
            const dt = Math.min(0.1, (now - last) / 1000) * Math.max(0, rate);
            last = now;

            setAngle((a) => (a + dt * CONFIG.spinDegPerSec) % 360);

            if (CONFIG.glitchChance > 0 && dt > 0) {
                if (burstRemaining > 0) {
                    burstRemaining -= dt;
                    subPulseIn -= dt;
                    if (subPulseIn <= 0) {
                        glitchBucket += 1;
                        setTick(glitchBucket);
                        subPulseIn = randRange(rand, 0.03, 0.09);
                    }
                    if (burstRemaining <= 0) {
                        nextBurstIn = randRange(
                            rand,
                            CONFIG.glitchIntervalMinSec,
                            CONFIG.glitchIntervalMaxSec
                        );
                        glitchBucket += 1;
                        setTick(glitchBucket);
                    }
                } else {
                    nextBurstIn -= dt;
                    if (nextBurstIn <= 0) {
                        burstRemaining = randRange(
                            rand,
                            CONFIG.glitchBurstMinSec,
                            CONFIG.glitchBurstMaxSec
                        );
                        subPulseIn = 0;
                    }
                }
            }

            raf = requestAnimationFrame(frame);
        };

        raf = requestAnimationFrame(frame);
        return () => cancelAnimationFrame(raf);
    }, [rate]);

    const glitchState = useMemo(() => {
        const rand = rng32(CONFIG.seed ^ Math.imul(tick + 1, 0x9e3779b1));
        return slots.map((slot) => {
            const active = tick > 0 && rand() < CONFIG.glitchChance;
            if (!active) {
                return {
                    glyph: GLYPHS[slot.glyphIndex],
                    dx: 0,
                    dy: 0,
                    rot: 0,
                    opacity: 0.92,
                    scale: slot.scale,
                };
            }
            return {
                glyph: GLYPHS[Math.floor(rand() * GLYPHS.length)],
                dx: (rand() - 0.5) * 2 * CONFIG.jitterPx,
                dy: (rand() - 0.5) * 2 * CONFIG.jitterPx,
                rot: (rand() - 0.5) * 34,
                opacity: 0.35 + rand() * 0.65,
                scale: slot.scale * (0.85 + rand() * 0.35),
            };
        });
    }, [slots, tick]);

    return (
        <svg
            viewBox="0 0 360 360"
            role="img"
            aria-label="Glitching glyph ring"
            className={className}
            style={{ background: "transparent", width: "100%", height: "100%", display: "block" }}
        >
            {CONFIG.glow && (
                <defs>
                    <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
                        <feGaussianBlur stdDeviation="3.2" result="blur" />
                        <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                        </feMerge>
                    </filter>
                </defs>
            )}
            <g
                transform={`translate(180 180) rotate(${angle.toFixed(2)})`}
                filter={CONFIG.glow ? `url(#${glowId})` : undefined}
            >
                {slots.map((slot, i) => {
                    const g = glitchState[i];
                    const r = CONFIG.radius + slot.radiusOffset;
                    const x = Math.cos(slot.baseAngle) * r;
                    const y = Math.sin(slot.baseAngle) * r;
                    const radialDeg = (slot.baseAngle * 180) / Math.PI + 90 + g.rot;

                    return (
                        <g
                            key={i}
                            transform={`translate(${(x + g.dx).toFixed(2)} ${(y + g.dy).toFixed(2)}) rotate(${radialDeg.toFixed(2)}) scale(${g.scale.toFixed(2)})`}
                            opacity={g.opacity.toFixed(2)}
                        >
                            <path
                                d={g.glyph}
                                fill="none"
                                stroke={CONFIG.color}
                                strokeWidth="2.1"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                            {slot.dot && <circle cx="0" cy="-10" r="1.4" fill={CONFIG.color} />}
                        </g>
                    );
                })}
            </g>
        </svg>
    );
}

export default GlyphRing;