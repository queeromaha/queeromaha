// Turnstile for the two forms. api.js loads on first focus inside a form (or
// on submit, if that failed), so pages nobody types on never contact
// Cloudflare's challenge service. formSubmit.ts sends the token along; the
// Worker does the verification.

const API_URL =
    'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const POLL_MS = 100
// How long a submit waits for a token. A visible challenge needs a person to
// act, so it gets longer.
const TOKEN_WAIT_MS = 10_000
const CHALLENGE_WAIT_MS = 60_000

type TurnstileApi = {
    render(
        el: HTMLElement,
        options: Record<string, unknown>,
    ): string | null | undefined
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
        // Either failure clears the way for the next call to load it again.
        const fail = (reason: string) => {
            loading = undefined
            script.remove()
            reject(new Error(reason))
        }
        script.src = API_URL
        script.async = true
        script.addEventListener('load', () => {
            if (window.turnstile) resolve(window.turnstile)
            else fail('turnstile missing')
        })
        script.addEventListener('error', () => fail('turnstile blocked'))
        document.head.append(script)
    })
    return loading
}

export type Turnstile = {
    /** The current token, or '' if none arrives within the time limit. */
    waitForToken(): Promise<string>
    /** Gets a fresh token after a failed submit (tokens are single-use). */
    reset(): void
}

/** Renders the form's `[data-turnstile]` slot on first focus or submit. */
export function initTurnstile(form: HTMLFormElement): Turnstile {
    const slot = form.querySelector<HTMLElement>('[data-turnstile]')
    let rendering: Promise<void> | undefined
    let widgetId: string | undefined
    let token = ''
    let challengeVisible = false

    async function renderWidget() {
        if (!slot) throw new Error('no turnstile slot')
        const api = await loadApi()
        const id = api.render(slot, {
            sitekey: slot.dataset.sitekey,
            action: slot.dataset.action,
            // Nothing visible unless a visitor has to interact.
            appearance: 'interaction-only',
            size: slot.dataset.size ?? 'flexible',
            // The token is tracked here, not in a hidden input.
            'response-field': false,
            callback: (value: string) => {
                token = value
                challengeVisible = false
            },
            'expired-callback': () => {
                token = ''
            },
            'before-interactive-callback': () => {
                challengeVisible = true
            },
        })
        if (!id) throw new Error('turnstile did not render')
        widgetId = id
    }

    /** Renders once; after a failure the next call tries again. */
    function render(): Promise<void> {
        rendering ??= renderWidget().catch((e) => {
            rendering = undefined
            throw e
        })
        return rendering
    }

    form.addEventListener('focusin', () => {
        // Submitting retries a failed load.
        render().catch(() => {})
    })

    return {
        async waitForToken() {
            let failed = false
            let revealed = false
            render().catch(() => {
                failed = true
            })
            const start = performance.now()
            while (!token && !failed) {
                const limit = challengeVisible
                    ? CHALLENGE_WAIT_MS
                    : TOKEN_WAIT_MS
                if (performance.now() - start >= limit) break
                if (challengeVisible && !revealed) {
                    slot?.scrollIntoView({ block: 'nearest' })
                    revealed = true
                }
                await new Promise((resolve) => setTimeout(resolve, POLL_MS))
            }
            return token
        },
        reset() {
            // Without a token the challenge is still running: leave it alone.
            if (!widgetId || !token) return
            token = ''
            window.turnstile?.reset(widgetId)
        },
    }
}
