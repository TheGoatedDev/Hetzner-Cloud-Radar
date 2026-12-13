"use client";

import { useEffect, useRef } from "react";

const SCRIPT_ID = "cf-turnstile-script";
const SCRIPT_SRC =
    "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileApi = {
    render: (
        el: HTMLElement,
        opts: {
            sitekey: string;
            callback: (token: string) => void;
            "expired-callback"?: () => void;
            "error-callback"?: () => void;
            theme?: "light" | "dark" | "auto";
        },
    ) => string;
    reset: (widgetId?: string) => void;
    remove: (widgetId?: string) => void;
};

declare global {
    interface Window {
        turnstile?: TurnstileApi;
    }
}

function loadScript(): Promise<void> {
    if (window.turnstile) return Promise.resolve();
    const existing = document.getElementById(SCRIPT_ID);
    if (existing) {
        return new Promise((resolve, reject) => {
            existing.addEventListener("load", () => resolve(), { once: true });
            existing.addEventListener(
                "error",
                () => reject(new Error("Turnstile script failed")),
                {
                    once: true,
                },
            );
        });
    }
    return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.id = SCRIPT_ID;
        script.src = SCRIPT_SRC;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Turnstile script failed"));
        document.head.appendChild(script);
    });
}

type Props = {
    onToken: (token: string | null) => void;
    resetSignal?: number;
};

export function TurnstileWidget({ onToken, resetSignal = 0 }: Props) {
    const hostRef = useRef<HTMLDivElement>(null);
    const widgetIdRef = useRef<string | null>(null);
    const onTokenRef = useRef(onToken);
    onTokenRef.current = onToken;

    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

    useEffect(() => {
        if (!siteKey || !hostRef.current) return;

        let cancelled = false;

        loadScript()
            .then(() => {
                if (cancelled || !hostRef.current || !window.turnstile) return;
                if (widgetIdRef.current) {
                    window.turnstile.remove(widgetIdRef.current);
                    widgetIdRef.current = null;
                }
                hostRef.current.innerHTML = "";
                widgetIdRef.current = window.turnstile.render(hostRef.current, {
                    sitekey: siteKey,
                    callback: (token) => onTokenRef.current(token),
                    "expired-callback": () => onTokenRef.current(null),
                    "error-callback": () => onTokenRef.current(null),
                    theme: "auto",
                });
            })
            .catch(() => {
                onTokenRef.current(null);
            });

        return () => {
            cancelled = true;
            if (widgetIdRef.current && window.turnstile) {
                window.turnstile.remove(widgetIdRef.current);
                widgetIdRef.current = null;
            }
        };
    }, [siteKey]);

    useEffect(() => {
        if (resetSignal === 0) return;
        if (widgetIdRef.current && window.turnstile) {
            window.turnstile.reset(widgetIdRef.current);
            onTokenRef.current(null);
        }
    }, [resetSignal]);

    // No site key (local dev): reserve nothing, so the form has no dead gap.
    if (!siteKey) return null;
    return <div ref={hostRef} className="min-h-[65px]" />;
}
