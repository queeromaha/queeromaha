import { initFormSubmit } from './formSubmit.ts'

function init() {
    const form = document.querySelector<HTMLFormElement>('form[name="contact"]')
    const button = form?.querySelector<HTMLButtonElement>('.contact-submit')
    if (!form || !button) return
    initFormSubmit({
        form,
        button,
        classPrefix: 'contact',
        event: 'contact_form_submitted',
        thanks: 'Thanks! We got your message.',
    })
}

if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init)
else init()
