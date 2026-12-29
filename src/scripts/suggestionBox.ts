import { prefersReducedMotion } from '#utils/motion.ts'
import { initFormSubmit } from './formSubmit.ts'

function initFocusOnOpen(details: HTMLDetailsElement, input: HTMLInputElement) {
    details.addEventListener('toggle', () => {
        if (!details.open) return
        details.scrollIntoView({
            block: 'nearest',
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        })
        input.focus()
    })
}

function initCharacterCounter(input: HTMLInputElement, hint: HTMLElement) {
    const max = Number(input.maxLength)
    const defaultHint = hint.textContent ?? ''
    input.addEventListener('input', () => {
        const remaining = max - input.value.length
        hint.textContent = `${remaining} character${remaining === 1 ? '' : 's'} left`
    })
    input.addEventListener('blur', () => {
        if (input.value.length === 0) hint.textContent = defaultHint
    })
}

function init() {
    const details = document.querySelector<HTMLDetailsElement>('#suggestionBox')
    const form = details?.querySelector<HTMLFormElement>('form[name="suggest"]')
    const input = details?.querySelector<HTMLInputElement>('#suggestionMessage')
    const hint = details?.querySelector<HTMLElement>('#suggestionHint')
    const sendButton =
        details?.querySelector<HTMLButtonElement>('.suggestion-submit')
    if (!details || !form || !input || !hint || !sendButton) return

    initFocusOnOpen(details, input)
    initCharacterCounter(input, hint)
    initFormSubmit({
        form,
        button: sendButton,
        classPrefix: 'suggestion',
        event: 'suggestion_submitted',
        thanks: 'Thanks! We got your suggestion.',
    })
}

if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init)
else init()
