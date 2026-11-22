/* The visitor's OS, and the window frame every editor window wears (spec batch 3, section 3).
 *
 * Why: the draft editor pretends to be software on the visitor's own computer, so its windows
 * (photo picker, saved drafts, work picker, add-a-link, the arrival gate) should look like that
 * computer's windows. A site can't use the real OS dialogs, so css/ink-window.css draws them.
 *
 * detectOS(navigator) -> 'windows' | 'mac' | 'other', checking in order of trustworthiness:
 *   1. User-Agent Client Hints (navigator.userAgentData.platform): "Windows", "macOS", ...
 *   2. navigator.platform: "Win32", "MacIntel", ...  An iPad also says "MacIntel" but has a
 *      touch screen (maxTouchPoints > 1), so that combination counts as 'other'
 *   3. the user-agent string: "Windows NT", "Macintosh"
 *   Anything else (Linux, Android, iPhone, unknown) is 'other' and gets a neutral frame.
 *
 * In the browser it also sets <html class="os-windows|os-mac|os-other"> and publishes
 * window.InkOS = { detectOS, frame }. Under Node (test/ink-os.test.js) only detectOS. */
(function () {
    'use strict';

    function detectOS(nav) {
        var hints = nav.userAgentData && nav.userAgentData.platform;
        if (hints) return /^win/i.test(hints) ? 'windows' : /^mac/i.test(hints) ? 'mac' : 'other';   // 1.
        if (nav.platform) {                                                                       // 2.
            if (/^win/i.test(nav.platform)) return 'windows';
            if (/^mac/i.test(nav.platform)) return (nav.maxTouchPoints || 0) > 1 ? 'other' : 'mac';
        }
        var agent = nav.userAgent || '';                                                          // 3.
        if (/Windows NT/.test(agent)) return 'windows';
        if (/Macintosh/.test(agent) && !/Mobile/.test(agent)) return 'mac';
        return 'other';
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { detectOS: detectOS };                 // Node (tests): the pure piece only
        return;
    }

    document.documentElement.classList.add('os-' + detectOS(navigator));

    /* A new, unopened window: <dialog class="ink-window"> with a title bar, a body and a footer.
     *   - title bar: the title (labels the dialog), decorative controls (aria-hidden), and one
     *     working close button. css/ink-window.css arranges them per OS: Windows puts the close
     *     "x" at the right after minimise/maximise; macOS turns it into the red traffic light on
     *     the left beside a decorative yellow and green; 'other' shows a plain close button
     *   - the caller fills body and footer and chooses show() (in place) or showModal()
     *   - appended to <body>, so a click inside never reaches the element that opened it */
    var count = 0;
    function frame(title, options) {
        options = options || {};
        var titleId = 'ink-window-title-' + (++count);
        var root = document.createElement('dialog');
        root.className = 'ink-window';
        root.setAttribute('aria-labelledby', titleId);

        var bar = document.createElement('div');
        bar.className = 'ink-window-bar';
        var close = document.createElement('button');
        close.type = 'button';
        close.className = 'ink-window-close';
        close.setAttribute('aria-label', options.closeLabel || 'Close');
        close.addEventListener('click', function () { root.close(); });
        var lights = document.createElement('span');               // macOS: yellow + green (decoration)
        lights.className = 'ink-window-lights';
        lights.setAttribute('aria-hidden', 'true');
        lights.innerHTML = '<i></i><i></i>';
        var heading = document.createElement('span');
        heading.className = 'ink-window-title';
        heading.id = titleId;
        heading.textContent = title;
        var controls = document.createElement('span');             // Windows: minimise + maximise (decoration)
        controls.className = 'ink-window-controls';
        controls.setAttribute('aria-hidden', 'true');
        controls.innerHTML = '<i class="ink-window-min"></i><i class="ink-window-max"></i>';
        bar.append(close, lights, heading, controls);

        var body = document.createElement('div');
        body.className = 'ink-window-body';
        var footer = document.createElement('div');
        footer.className = 'ink-window-footer';
        root.append(bar, body, footer);
        document.body.appendChild(root);
        return { root: root, body: body, footer: footer };
    }

    window.InkOS = { detectOS: detectOS, frame: frame };
}());
