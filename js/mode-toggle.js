/* Edition toggle: 2014 / revisions (pencil) / 2026
 * (markup: .mode-toggle + #mode-toggle-panel in BOTH index.html and 2014/index.html;
 *  styles: css/mode-toggle.css)
 *
 * The markup contract:
 *   .mode-toggle[data-stop]         the page's own stop: "revisions" (index.html) or "2014"
 *   a.mode-toggle-stop[data-stop]   2014 and the pencil: plain links to the other page, so the
 *                                   toggle still works with JS off
 *   button.mode-toggle-stop         2026: runs the "not built yet" routine below
 *   [aria-current="page"]           on the stop for the page you're on
 *
 * Following a link (2014 <-> revisions):
 *   set data-stop to the target, so the CSS springs the peg over (LEAVE_MS), then navigate.
 *   Reduced-motion visitors go straight there.
 *
 * The 2026 joke: the site isn't built yet. The toggle pretends to try:
 *   1. Click 2026           -> the fake GET request is logged; the peg pushes from its stop
 *                              toward 2026 against resistance, getting knocked back
 *                              ("trying... struggling...")
 *   2. STRUGGLE_MS, then a  -> it sits at the give-up point for BEAT_MS
 *      beat
 *   3. "Response" arrives   -> "aha!" together: the peg swells slightly, then shrinks into the
 *                              dot of a "!" as the bar extends down, and the toast peeks out
 *   4. After HOLD_MS        -> the "!" folds back into the round peg; then, together, the peg
 *                              springs home to the page's stop and the toast slides back in;
 *                              then the toggle is ready again
 *
 * Two audiences:
 *   - visitors see only the friendly toast (worded per page: WORDING below)
 *   - anyone with DevTools open gets the "API" story, tagged [mode switch] and written to
 *     make sense without watching the page: the switch to 2026 being requested, the GET,
 *     the 202 Accepted, which edition the site stays in, the sprint board, and how many
 *     days the ticket has been pending since FILED_ON (the backstop date, counted in the
 *     browser so it stays current without further commits)
 *
 * Plain JS (no jQuery) and loaded as its own file, outside the CodeKit build.
 * Page text uses HTML entities, not literal characters: the pages declare no charset.
 */
(function () {
    'use strict';

    var FILED_ON = new Date(2026, 10, 3);   // Nov 3, 2026 (JS months are 0-based, so 10 = November)
    var STRUGGLE_MS = 1200;                 // the push against resistance; = --struggle-time in the CSS
    var BEAT_MS = 250;                      // the pause before "aha"
    var FAKE_LATENCY_MS = STRUGGLE_MS + BEAT_MS;
    var HOLD_MS = 1667;                     // how long the "!" and the toast stay out ("a beat")
    var UNBANG_MS = 200;                    // "!" back to the round peg before sliding home; = --unbang-time in the CSS
    var LEAVE_MS = 450;                     // slide-in length (= the peg's return); keep equal to --leave-time in the CSS
    var MS_PER_DAY = 86400000;
    var REQUEST = 'GET /api/site?mode=2026';
    var LOG_TAG = '[mode switch]';          // prefix on each console line, so the log reads on its own
    var LOG_TAG_STYLE = 'color: #1295ff; font-weight: bold;';

    /* Whole days from `date` to today.
     * Both ends are local midnights, so the count ticks over at the
     * visitor's midnight. Never negative, even if a clock is wrong.
     * `now` is only passed by the tests (test/mode-toggle.test.js); the page uses the real time. */
    function daysSince(date, now) {
        now = now || new Date();
        var today = new Date(now.getFullYear(), now.getMonth(), now.getDate()); // strip the time of day
        return Math.max(0, Math.round((today - date) / MS_PER_DAY));             // round absorbs DST hour shifts
    }

    /* Turn the day count into words: "filed today" / "pending 1 day" / "pending N days" */
    function pendingPhrase(days) {
        if (days === 0) { return 'filed today'; }
        return 'pending ' + days + (days === 1 ? ' day' : ' days');
    }

    /* What the 2026 routine says, by the page it runs on (`stop` = the page's data-stop:
     * 'revisions' on index.html, '2014' on 2014/index.html).
     *   WORDING.toast  the visitor-facing toast (HTML entities: the pages declare no charset)
     *   WORDING.stay   the console line saying which edition the site stays in
     * PLACEHOLDER: Jared may reword. */
    var WORDING = {
        revisions: {
            toast: '&#x1F6A7; 2026 refresh coming soon! Revisions are the current edition &#x270E;',
            stay: 'Site stays in revisions mode (the 2014 build, marked up), see below'
        },
        '2014': {
            toast: '&#x1F6A7; 2026 refresh coming soon! Meanwhile, see the revisions &#x270E;',
            stay: 'Site stays in 2014 mode (the archive); revisions are one stop over'
        }
    };
    function toastHtml(stop) { return WORDING[stop].toast; }
    function stayLine(stop) { return WORDING[stop].stay; }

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

    /* Wire up the toggle. Each run (2026 routine or a page change) is a fixed timeline, so
     * there is nothing to cancel:
     *   2026:  click -> [struggle + beat] -> respond -> [peek HOLD_MS] -> hide -> [UNBANG_MS] -> release -> [LEAVE_MS] -> ready
     *   link:  click -> data-stop = target (peg springs over) -> [LEAVE_MS] -> navigate
     * One `busy` flag covers both, so a click during either run is ignored.
     * The peg's movement and the toast's slides are CSS (css/mode-toggle.css); this
     * script only adds and removes classes at the right moments. */
    function init() {
        var toggle = document.querySelector('.mode-toggle');
        var panel = document.getElementById('mode-toggle-panel');   // lives outside .mode-toggle: see index.html
        if (!toggle || !panel) { return; }                           // markup missing: do nothing
        var stop = toggle.dataset.stop;                              // this page's edition: 'revisions' or '2014'
        var futureButton = toggle.querySelector('button.mode-toggle-stop');                  // 2026
        var pageLinks = toggle.querySelectorAll('a.mode-toggle-stop:not([aria-current])');   // the other page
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
             2. while busy (2026 routine or a switch already under way), swallow the click
             3. leave the arrival mark for the page we're going to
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

        function respond() {                                         // step 3: peg stays at the give-up point (is-loading kept)
            toggle.classList.remove('is-struggling');                // struggle finished; clear it so the next run replays it
            toggle.classList.add('is-alert');                        // CSS swells the peg, then turns it into a "!"...
            panel.innerHTML = toastHtml(stop);                       // ...as the toast peeks out (worded for this page)
            panel.hidden = false;
            console.log(                                             // the outcome, readable without seeing the page
                '%c' + LOG_TAG + '%c %c202 Accepted%c ' + REQUEST + '\n' +
                stayLine(stop) + '\n' +
                "It's on the sprint board! Ticket filed Nov 3, 2026, " + pendingPhrase(daysSince(FILED_ON)) + '.',
                LOG_TAG_STYLE, '', 'color: #7fd37f; font-weight: bold;', 'color: inherit;'
            );
            setTimeout(hide, HOLD_MS);
        }

        function hide() {                                            // step 4, part 1
            toggle.classList.remove('is-alert');                     // "!" folds back into the round peg, at the give-up point
            setTimeout(release, UNBANG_MS);
        }

        function release() {                                         // step 4, part 2: both go together
            toggle.classList.remove('is-loading');                   // peg springs home to this page's stop...
            panel.classList.add('is-leaving');                       // ...as the toast slides back under the navbar
            setTimeout(function () {
                panel.hidden = true;
                panel.classList.remove('is-leaving');
                busy = false;
            }, LEAVE_MS);
        }

        futureButton.addEventListener('click', function () {        // steps 1-2
            if (busy) { return; }
            busy = true;
            toggle.classList.add('is-loading', 'is-struggling');     // CSS starts the push against resistance
            console.log(                                             // what was asked for, readable without seeing the page
                '%c' + LOG_TAG + '%c Switching from ' + stop + ' mode to 2026 mode... %c' + REQUEST,
                LOG_TAG_STYLE, '', 'color: #b1b1b1;'
            );
            setTimeout(respond, FAKE_LATENCY_MS);
        });
    }

    // Under Node (the tests) there is no page: hand over the pure pieces instead of wiring up the DOM.
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            FILED_ON: FILED_ON, daysSince: daysSince, pendingPhrase: pendingPhrase,
            toastHtml: toastHtml, stayLine: stayLine,
            isPlainClick: isPlainClick, markArrival: markArrival, takeArrival: takeArrival,
            nextArrivalHold: nextArrivalHold,
            timing: { STRUGGLE_MS: STRUGGLE_MS, UNBANG_MS: UNBANG_MS, LEAVE_MS: LEAVE_MS }
        };
        return;
    }
    init(); // the <script defer> tag in index.html means the DOM is already parsed here
}());
