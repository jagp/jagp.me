/* Edition toggle: 2014 / revisions (pencil) / 2026
 * (markup: .mode-toggle in all three pages: index.html and 2014to2026.html, built from
 *  src/page.html, and 2014/index.html; styles: css/mode-toggle.css)
 *
 * The markup contract:
 *   .mode-toggle[data-stop]         the page's own stop: "2026" (index.html), "revisions"
 *                                   (2014to2026.html) or "2014" (2014/index.html)
 *   a.mode-toggle-stop[data-stop]   every stop: a plain link to its page, so the toggle still
 *                                   works with JS off (single-source design, "Addresses")
 *   [aria-current="page"]           on the stop for the page you're on
 *
 * Following a link:
 *   set data-stop to the target, so the CSS springs the peg over (LEAVE_MS), then navigate.
 *   Reduced-motion visitors go straight there. Either way the visitor has picked a mode, so the
 *   arrival chooser (js/mode-chooser.js) is marked as seen for this visit (markChosen).
 *
 * The 2026 stop used to run a "not built yet" routine (a fake API call and a toast); the 2026
 * page now exists, so it's an ordinary link like the others.
 *
 * Plain JS (no jQuery) and loaded as its own file, outside the CodeKit build.
 */
(function () {
    'use strict';

    var LEAVE_MS = 450;                     // the peg's spring to the target stop; keep equal to --leave-time in the CSS

    /* Only a plain left click is ours to animate. Ctrl/Cmd-click (new tab), Shift-click (new
       window), Alt-click (download) and other buttons are left to the browser. */
    function isPlainClick(event) {
        return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
    }

    /* "Arrived through the toggle" mark, carried across the page change in sessionStorage.
     *   markArrival  set by the page we leave, just before navigating
     *   takeArrival  read (and cleared) by the page we land on: true once, then false, so a
     *                later reload is an ordinary visit
     * The landing page uses it to start with the header shown (see init), so the header
     * holds still through the cross-page View Transition (css/mode-toggle.css "Changing pages").
     * Storage can be missing or throw (private mode, blocked site data): then there's no mark,
     * and the header just behaves as on any visit. Both take the window, not the storage,
     * because with site data blocked even READING win.sessionStorage throws, so that read has
     * to happen inside the try. */
    /* The arrival hold: how long the landing page keeps its header shown.
       portfolio.js hides the header near the top and re-shows it 500ms into a scroll, which
       would blink the header we just held in place. So the toggle keeps its own class
       (header.edition-arrived, css/mode-toggle.css) until the visitor has scrolled AND come
       back to the very top: the same point at which portfolio.js drops its own timer-reveal.
       One step per scroll event: state in, scroll position in, next state out. */
    function nextArrivalHold(hold, scrollY) {
        var scrolled = hold.scrolled || scrollY > 0;
        return { scrolled: scrolled, holding: hold.holding && !(scrolled && scrollY <= 0) };
    }

    var ARRIVAL_KEY = 'jagp-edition-switch';
    function markArrival(win) {
        try { win.sessionStorage.setItem(ARRIVAL_KEY, '1'); } catch (ignore) { /* no mark: ordinary visit */ }
    }
    function takeArrival(win) {
        try {
            var arrived = win.sessionStorage.getItem(ARRIVAL_KEY) === '1';
            win.sessionStorage.removeItem(ARRIVAL_KEY);
            return arrived;
        } catch (ignore) { return false; }
    }

    /* "This visitor has picked a mode": set when the slider takes them to another page, so the
       arrival chooser (js/mode-chooser.js, same key) doesn't ask again this visit. Guarded like the
       arrival mark: with site data blocked even reading sessionStorage throws. */
    var MODES_CHOSEN_KEY = 'jagp-modes-chosen';
    function markChosen(win) {
        try { win.sessionStorage.setItem(MODES_CHOSEN_KEY, '1'); } catch (ignore) { /* no mark: the chooser may ask again */ }
    }

    /* Wire up the toggle. A page change is a fixed timeline, so there is nothing to cancel:
     *   click -> data-stop = target (peg springs over) -> [LEAVE_MS] -> navigate
     * A `busy` flag ignores a second click while the first is under way.
     * The peg's movement is CSS (css/mode-toggle.css); this script only moves data-stop. */
    function init() {
        var toggle = document.querySelector('.mode-toggle');
        if (!toggle) { return; }                                     // markup missing: do nothing
        var stop = toggle.dataset.stop;                              // this page's edition: '2026', 'revisions' or '2014'
        var pageLinks = toggle.querySelectorAll('a.mode-toggle-stop:not([aria-current])');   // the other pages
        var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var busy = false;

        /* Landing here through the toggle: start with the header shown (portfolio.js keeps it
           hidden at the top of the page until the visitor scrolls), so it holds still across
           the page change. The toggle's own class does the holding, leaving portfolio.js's
           .shower alone, and lets go per nextArrivalHold (above).
           This script is render-blocking (blocking="render" on its tag in both pages), so
           the class is on before the browser takes the View Transition's "after" picture. */
        if (takeArrival(window)) {
            var header = document.querySelector('header.fixer');
            var hold = { scrolled: false, holding: true };
            header.classList.add('edition-arrived');
            window.addEventListener('scroll', function releaseHold() {
                hold = nextArrivalHold(hold, window.pageYOffset);
                if (!hold.holding) {
                    header.classList.remove('edition-arrived');           // ordinary header rules from here on
                    window.removeEventListener('scroll', releaseHold);
                }
            });
        }

        /* A link to the other page: spring the peg over to the target stop, then go.
           Steps:
             1. modified clicks (new tab / window / download) go to the browser untouched
             2. while busy (a switch already under way), swallow the click
             3. leave the arrival mark for the page we're going to, and mark the mode chosen
             4. reduced motion: go at once; otherwise move data-stop (CSS springs the peg,
                450ms) and go when it lands
           The link itself still works with JS off. */
        function changePage(event) {
            if (!isPlainClick(event)) { return; }                    // 1
            event.preventDefault();                                  // hold the navigation until the peg arrives
            if (busy) { return; }                                    // 2
            busy = true;
            var link = event.currentTarget;
            markArrival(window);                      // 3
            markChosen(window);
            if (reduceMotion) { window.location.href = link.href; return; }   // 4
            toggle.dataset.stop = link.dataset.stop;
            setTimeout(function () { window.location.href = link.href; }, LEAVE_MS);
        }
        Array.prototype.forEach.call(pageLinks, function (link) {
            link.addEventListener('click', changePage);
        });

        /* Back/Forward can restore this page from the browser's memory (bfcache) exactly as it
           was left: peg parked on the other stop, busy still set, toggle dead. Put it back. */
        window.addEventListener('pageshow', function (event) {
            if (!event.persisted) { return; }                        // a fresh load starts clean anyway
            busy = false;
            toggle.dataset.stop = stop;
            takeArrival(window);                      // a mark from an aborted switch is stale
        });
    }

    // Under Node (the tests) there is no page: hand over the pure pieces instead of wiring up the DOM.
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            isPlainClick: isPlainClick, markArrival: markArrival, takeArrival: takeArrival,
            nextArrivalHold: nextArrivalHold, markChosen: markChosen, MODES_CHOSEN_KEY: MODES_CHOSEN_KEY,
            timing: { LEAVE_MS: LEAVE_MS }
        };
        return;
    }
    init(); // the <script defer> tag in each page means the DOM is already parsed here
}());
