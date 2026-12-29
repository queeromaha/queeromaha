import site from '#data/site.json'
import { initTurnstile } from './turnstile.ts'

type Options = {
    form: HTMLFormElement
    button: HTMLButtonElement
    /** Prefix of the `-thanks` and `-error` message classes. */
    classPrefix: string
    /** PostHog event captured on success. */
    event: string
    thanks: string
}

/** Submits a form in place, with a Turnstile token, and shows the result. */
export function initFormSubmit({
    form,
    button,
    classPrefix,
    event,
    thanks,
}: Options) {
    const turnstile = initTurnstile(form)
    let error: HTMLElement | undefined
    let sending = false

    function showError(message: string, offerEmail = true) {
        error = document.createElement('p')
        error.className = `${classPrefix}-error`
        error.setAttribute('role', 'alert')
        error.textContent = message
        if (offerEmail) {
            const link = document.createElement('a')
            link.href = `mailto:${site.contactEmail}`
            link.textContent = site.contactEmail
            error.append(' Try again, or email ', link)
        }
        form.insertAdjacentElement('beforebegin', error)
        error.scrollIntoView({ block: 'nearest' })
    }

    async function send() {
        // Still sent without a token: Netlify doesn't check it, and the Worker
        // answers 403.
        const token = await turnstile.waitForToken()
        const data = new URLSearchParams(
            new FormData(form) as unknown as Record<string, string>,
        )
        data.set('form-name', form.name)
        data.set('cf-turnstile-response', token)
        const res = await fetch('/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: data.toString(),
        })
        if (!res.ok) {
            turnstile.reset()
            showError(
                res.status === 403
                    ? "We couldn't check that you're human."
                    : 'Something went wrong.',
            )
            return
        }
        window.posthog?.capture(event)
        const message = document.createElement('p')
        message.className = `${classPrefix}-thanks`
        message.textContent = thanks
        form.replaceWith(message)
        // The Suggestion Box's button sits outside its form, so the swap above
        // doesn't take it along.
        button.remove()
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault()
        // Waiting for a token can take seconds; a second press must not send
        // the message twice.
        if (sending) return
        sending = true
        // Not `disabled`, which would drop keyboard focus.
        button.setAttribute('aria-disabled', 'true')
        error?.remove()
        send()
            .catch(() => {
                turnstile.reset()
                showError(
                    'Something went wrong. Check your connection and try again.',
                    false,
                )
            })
            .finally(() => {
                sending = false
                button.removeAttribute('aria-disabled')
            })
    })
}
