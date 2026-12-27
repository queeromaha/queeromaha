// Turnstile for the two forms. api.js loads on first focus inside a form, so
// pages nobody types on never contact Cloudflare's challenge service. The
// widget adds a hidden `cf-turnstile-response` input inside the form, which the
// submit handlers send along; the Worker does the verification.

const API_URL =
    'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

type TurnstileApi = {
    render(el: HTMLElement, options: Record<string, string>): string | undefined
    reset(widgetId: string): void
}

declare global {
    interface Window {
        turnstile?: TurnstileApi
    }
}

let loading: Promise<TurnstileApi> | undefined

function loadApi(): Promise<TurnstileApi> {
    loading ??= new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = API_URL
        script.async = true
        script.addEventListener('load', () => {
            if (window.turnstile) resolve(window.turnstile)
            else reject(new Error('turnstile missing'))
        })
        script.addEventListener('error', () => {
            loading = undefined
            script.remove()
            reject(new Error('turnstile blocked'))
        })
        document.head.append(script)
    })
    return loading
}

/**
 * Renders the form's `[data-turnstile]` slot on first focus. The returned
 * function gets a fresh token after a failed submit (tokens are single-use).
 */
export function initTurnstile(form: HTMLFormElement): () => void {
    const slot = form.querySelector<HTMLElement>('[data-turnstile]')
    let widgetId: string | undefined
    let rendering = false

    async function render() {
        if (!slot || widgetId || rendering) return
        rendering = true
        try {
            const api = await loadApi()
            widgetId = api.render(slot, {
                sitekey: slot.dataset.sitekey ?? '',
                action: slot.dataset.action ?? '',
                // Nothing visible unless a visitor has to interact.
                appearance: 'interaction-only',
                size: slot.dataset.size ?? 'flexible',
            })
        } catch {
            // The next focus retries; the Worker rejects a submit without one.
        } finally {
            rendering = false
        }
    }

    form.addEventListener('focusin', render)

    return () => {
        // Without a token the challenge is still running: leave it alone.
        const token = form.querySelector<HTMLInputElement>(
            'input[name="cf-turnstile-response"]',
        )?.value
        if (widgetId && token) window.turnstile?.reset(widgetId)
    }
}
