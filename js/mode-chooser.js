/* The arrival chooser: "How would you like to see jagp.me?", with the site's three modes.
 *
 * Specs: docs/superpowers/specs/2026-11-28-three-modes-design.md ("The chooser") and
 * 2026-11-28-single-source-design.md ("Addresses"). It replaces the old "save changes?" prompt,
 * whose fake system window read as malware to at least one visitor; this is the site's own panel.
 *
 * How it behaves (both built pages load it; the 2014 archive doesn't):
 *   1. once per visit: skipped if a mode was already chosen this browser session
 *      (sessionStorage MODES_CHOSEN_KEY, also set by the slider, js/mode-toggle.js)
 *   2. a modal <dialog> with the heading and three options, each its name, one line of what you'll
 *      see, and the slider stop it matches; Collaborative Revision is focused
 *   3. picking the mode already open closes the panel (on the revisions page the attention cursor
 *      then starts: it waits for any open dialog to close); picking another goes there
 *   4. Escape, the close button, or a click on the dimmed page closes it and stays on this mode
 *   5. any of these marks the mode chosen, so the panel doesn't return this visit; with storage
 *      blocked it simply shows again next time
 * Text goes in with textContent only. Under Node (test/mode-chooser.test.js) only the copy and the
 * helpers are exported. Nothing here sends anything anywhere. */
(function () {
    'use strict';

    var MODES_CHOSEN_KEY = 'jagp-modes-chosen';                    // = js/mode-toggle.js MODES_CHOSEN_KEY

    // Jared's copy (2026-12-30). The stop is the slider's label for the mode (the pencil for revisions);
    // emphasis is the closing words, shown in bold italics after the line (all three share the style).
    // mode '2026' is only the code's name for the newest page (as in data-stop); visitors read 2027.
    // \u00A0 is a space that never breaks across lines, so "NO FUN." stays together.
    var CHOOSER_COPY = {
        heading: 'How would you like to see jagp.me?',
        options: [
            { mode: '2014', name: 'Wayback Machine', line: 'Exactly as I left it in 2014...', emphasis: 'the least informative.', stop: '2014' },
            { mode: 'revisions', name: 'Collaborative Revision', line: 'An offbeat exercise capturing the anxiety-provoking need to "rebrand" yourself on the web, constantly.', emphasis: 'The most fun.', stop: '\u270E' },
            { mode: '2026', name: 'Refreshed for 2027', line: 'The one you\'re probably looking for. Just the facts, no confusing creativity.', emphasis: 'NO\u00A0FUN.', stop: '2027' },
        ],
    };

    /* Each mode's page, from the site root (both pages that load the chooser live there). */
    function modeHref(mode) { return { '2014': '2014/', revisions: '2014to2026', '2026': './' }[mode]; }

    /* 1, 5. Has this visit chosen a mode? Any storage failure counts as "no". */
    function chooserSeen(storage) {
        try { return !!storage && storage.getItem(MODES_CHOSEN_KEY) === '1'; } catch (error) { return false; }
    }
    function markChooserSeen(storage) {
        try { if (storage) storage.setItem(MODES_CHOSEN_KEY, '1'); } catch (error) { /* blocked: shows again next time */ }
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { CHOOSER_COPY: CHOOSER_COPY, chooserSeen: chooserSeen, markChooserSeen: markChooserSeen, modeHref: modeHref };
        return;
    }

    var storage = null;
    try { storage = window.sessionStorage; } catch (error) { /* access itself can throw */ }
    if (chooserSeen(storage)) return;                              // 1.
    var toggle = document.querySelector('.mode-toggle');
    var current = toggle ? toggle.dataset.stop : '2026';          // this page's mode, as the slider names it

    /* 2. The panel. */
    var dialog = document.createElement('dialog');
    dialog.className = 'mode-chooser';
    dialog.setAttribute('aria-labelledby', 'mode-chooser-heading');
    var heading = document.createElement('h2');
    heading.id = 'mode-chooser-heading';
    heading.textContent = CHOOSER_COPY.heading;
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'mode-chooser-close';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '\u00D7';
    var list = document.createElement('div');
    list.className = 'mode-chooser-options';
    var focusFirst = null;
    CHOOSER_COPY.options.forEach(function (option) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'mode-chooser-option';
        if (option.mode === current) button.setAttribute('aria-current', 'page');
        var stop = document.createElement('span');
        stop.className = 'mode-chooser-stop';
        stop.setAttribute('aria-hidden', 'true');
        stop.textContent = option.stop;
        var name = document.createElement('strong');
        name.textContent = option.name;
        var line = document.createElement('span');
        line.className = 'mode-chooser-line';
        line.textContent = option.line;
        var emphasis = document.createElement('em');               // the closing words, set apart by a space
        emphasis.textContent = option.emphasis;
        line.append(' ', emphasis);
        button.append(stop, name, line);
        button.addEventListener('click', function () {             // 3.
            markChooserSeen(storage);
            if (option.mode === current) { dialog.close(); return; }
            window.location.href = modeHref(option.mode);
        });
        if (option.mode === 'revisions') focusFirst = button;
        list.appendChild(button);
    });
    close.addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (event) {           // 4. a click on the dimmed page (the dialog's own box, outside the card)
        if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', function () { markChooserSeen(storage); });   // 5. (Escape closes a modal dialog by itself)
    var card = document.createElement('div');
    card.className = 'mode-chooser-card';
    card.append(close, heading, list);
    dialog.appendChild(card);
    document.body.appendChild(dialog);
    dialog.showModal();
    if (focusFirst) focusFirst.focus();
}());
