/* The arrival gate: the page greets each visitor with a word processor's "unsaved changes" prompt,
 * so they know from the first second that they're looking at an unsaved draft they can edit
 * (spec batch 3, section 8; copy picked by Jared: Word's prompt, with a suitably cursed file name).
 *
 * How it behaves:
 *   1. on arrival (JS only; without JS the page is simply the draft), unless this browser session
 *      has already seen it, a modal window in the visitor's OS chrome (js/ink-os.js frame) opens
 *   2. every way out lets you in: Save, Don't Save, Cancel, Escape, the close control. None of
 *      them changes anything; they all just close the prompt
 *   3. closing it marks it seen for this session (sessionStorage). If storage is blocked it shows
 *      on every load, which is harmless
 * Under Node (test/ink-gate.test.js) only the copy and the storage helpers are exported. */
(function () {
    'use strict';

    var GATE_COPY = {
        title: 'jagp.me',
        lines: [
            'Do you want to save changes to jagp-me-FINAL-final-v3(4).html.bak?',
            "Your changes will be lost if you don't save them.",
        ],
        buttons: ['Save', "Don't Save", 'Cancel'],
    };
    var SEEN_KEY = 'jagp-revisions-gate';

    /* Has this session already seen the gate? Any storage failure counts as "no". */
    function gateSeen(storage) {
        try { return !!storage && storage.getItem(SEEN_KEY) === '1'; } catch (error) { return false; }
    }

    function markGateSeen(storage) {
        try { if (storage) storage.setItem(SEEN_KEY, '1'); } catch (error) { /* blocked: show it again next time */ }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { GATE_COPY: GATE_COPY, gateSeen: gateSeen, markGateSeen: markGateSeen };
        return;
    }

    var storage = null;
    try { storage = window.sessionStorage; } catch (error) { /* access itself can throw */ }
    if (gateSeen(storage)) return;

    /* 1. The prompt: a warning icon beside the two lines, the three buttons underneath
          (Save is the default, focused so Enter takes it, as in Word). */
    var frame = window.InkOS.frame(GATE_COPY.title);
    frame.root.classList.add('ink-gate');
    var icon = document.createElement('span');
    icon.className = 'ink-gate-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '!';
    var message = document.createElement('div');
    message.className = 'ink-gate-message';
    GATE_COPY.lines.forEach(function (line, index) {
        var paragraph = document.createElement('p');
        paragraph.textContent = line;
        if (index === 0) paragraph.className = 'ink-gate-question';
        message.appendChild(paragraph);
    });
    frame.body.append(icon, message);
    GATE_COPY.buttons.forEach(function (label, index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        if (index === 0) button.className = 'ink-window-default';
        button.addEventListener('click', function () { frame.root.close(); });   // 2. every button lets you in
        frame.footer.appendChild(button);
    });
    frame.root.addEventListener('close', function () { markGateSeen(storage); });   // 3.
    frame.root.showModal();                                       // Escape closes a modal dialog by itself
    frame.footer.querySelector('.ink-window-default').focus();
}());
