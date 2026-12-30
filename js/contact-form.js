/* The contact form: "contact me directly" opens a small window with a real form (both pages).
 *
 * Without JS the link is what it always was, an email link (mailto:). It also stays one until the
 * server says it can send (GET /api/contact, worker/index.js), so a form that can't work never
 * replaces a link that does. Once it says so:
 *   1. a click on a.contact-open opens a modal <dialog>: Name, Email, Message, Send / Cancel.
 *      A hidden "website" field is a honeypot for bots (worker/contact.js)
 *   2. Send checks the fields in the browser first (the browser's own required / type=email
 *      messages), then posts JSON to /api/contact (worker/index.js, which emails Jared via Resend)
 *        - while sending: the button says "Sending...", the fields are locked
 *        - sent: the form is replaced by a thank-you, with a Close button
 *        - a problem the visitor can fix (400): its message shows above the buttons
 *        - anything else (offline, not set up, Resend down): the message shows with a plain
 *          email link, so nobody is ever stuck
 *   3. each submission carries one id (made when the window opens), which the Worker passes to
 *      Resend as an idempotency key: a double click or a retry never sends twice
 *   4. Escape or Cancel closes it; focus goes back to the link */
(function () {
    'use strict';

    var ADDRESS = '/api/contact';                                   // worker/index.js answers here
    var dialog, form, status, sendButton, opener, submissionId;

    function newId() {
        return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10);
    }

    function field(labelText, control) {
        var label = document.createElement('label');
        label.className = 'contact-field';
        var caption = document.createElement('span');
        caption.textContent = labelText;
        label.append(caption, control);
        return label;
    }

    function input(name, type, autocomplete, maxLength) {
        var element = document.createElement(type === 'textarea' ? 'textarea' : 'input');
        if (type !== 'textarea') element.type = type;
        element.name = name;
        element.required = true;
        element.maxLength = maxLength;
        if (autocomplete) element.autocomplete = autocomplete;
        return element;
    }

    /* 1. The window, built once. */
    function build(mailto) {
        dialog = document.createElement('dialog');
        dialog.className = 'contact-dialog';
        dialog.setAttribute('aria-labelledby', 'contact-heading');
        var heading = document.createElement('h2');
        heading.id = 'contact-heading';
        heading.textContent = 'Get in touch';
        var help = document.createElement('p');
        help.className = 'contact-help';
        help.textContent = 'Send me a note and I\u2019ll reply by email.';
        form = document.createElement('form');
        form.noValidate = false;
        var trap = input('website', 'text', 'off', 200);               // the honeypot: off screen, out of the tab order
        trap.required = false;
        trap.tabIndex = -1;
        var trapLabel = field('Website', trap);
        trapLabel.className = 'contact-trap';
        trapLabel.setAttribute('aria-hidden', 'true');
        status = document.createElement('p');
        status.className = 'contact-status';
        status.setAttribute('role', 'alert');
        status.hidden = true;
        var actions = document.createElement('div');
        actions.className = 'contact-actions';
        var cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.className = 'contact-cancel';
        cancel.textContent = 'Cancel';
        cancel.addEventListener('click', function () { dialog.close(); });
        sendButton = document.createElement('button');
        sendButton.type = 'submit';
        sendButton.className = 'contact-send';
        sendButton.textContent = 'Send';
        actions.append(cancel, sendButton);
        form.append(
            field('Name', input('name', 'text', 'name', 120)),
            field('Email', input('email', 'email', 'email', 254)),
            field('Message', input('message', 'textarea', '', 5000)),
            trapLabel, status, actions);
        form.addEventListener('submit', function (event) { event.preventDefault(); submit(mailto); });
        dialog.append(heading, help, form);
        dialog.addEventListener('close', function () { if (opener) opener.focus(); });
        document.body.appendChild(dialog);
    }

    function show(message, mailto) {                                    // 2. a problem, with the email link when it isn't the visitor's to fix
        status.replaceChildren(document.createTextNode(message));
        if (mailto) {
            var link = document.createElement('a');
            link.href = mailto;
            link.textContent = 'email me directly';
            status.append(' You can also ', link, '.');
        }
        status.hidden = false;
    }

    function lock(locked) {
        Array.prototype.forEach.call(form.elements, function (element) { element.disabled = locked; });
        sendButton.textContent = locked ? 'Sending\u2026' : 'Send';
    }

    /* 2. Send. */
    function submit(mailto) {
        var data = { id: submissionId };
        ['name', 'email', 'message', 'website'].forEach(function (name) { data[name] = form.elements[name].value; });
        status.hidden = true;
        lock(true);
        fetch(ADDRESS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
            .then(function (response) {
                return response.json().catch(function () { return {}; }).then(function (body) { return { status: response.status, body: body }; });
            })
            .then(function (result) {
                if (result.body && result.body.ok) return thank(data.email);
                lock(false);
                if (result.status === 400) return show(result.body.error || 'Please check the form.');
                show((result.body && result.body.error) || 'The message couldn\u2019t be sent just now.', mailto);
            })
            .catch(function () { lock(false); show('The message couldn\u2019t be sent (are you offline?).', mailto); });
    }

    function thank(email) {
        var done = document.createElement('div');
        done.className = 'contact-done';
        var line = document.createElement('p');
        line.textContent = 'Thanks, your message is on its way. I\u2019ll reply to ' + email + '.';
        var close = document.createElement('button');
        close.type = 'button';
        close.className = 'contact-send';
        close.textContent = 'Close';
        close.addEventListener('click', function () { dialog.close(); });
        done.append(line, close);
        form.replaceWith(done);
        close.focus();
    }

    /* 1, 3. Open it from the link; a sent form starts fresh next time. */
    function openFromLink(event) {
        var link = event.target.closest && event.target.closest('a.contact-open');
        if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        opener = link;
        if (!dialog || !dialog.contains(form)) {
            if (dialog) dialog.remove();
            build(link.href);
        }
        submissionId = newId();
        dialog.showModal();
        form.elements.name.focus();
    }

    /* Ask whether the form can send, and only then take over the link. Any other answer (not set up,
       offline, the local server's 404 page) leaves the email link alone. */
    fetch(ADDRESS)
        .then(function (response) { return response.json(); })
        .then(function (answer) { if (answer.ready) document.addEventListener('click', openFromLink); })
        .catch(function () { /* stays an email link */ });
}());
