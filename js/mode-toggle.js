/* 2014 / 2026 mode switch  (markup: index.html .mode-toggle + #mode-toggle-panel; styles: css/mode-toggle.css)
 *
 * The joke: the site is still the 2014 build. The switch pretends to try:
 *   1. Click the switch     -> the fake GET request is logged; the peg pushes toward the middle
 *                              of the track against resistance, getting knocked back
 *                              ("trying... struggling...")
 *   2. STRUGGLE_MS, then a  -> it sits at the middle for BEAT_MS
 *      beat
 *   3. "Response" arrives   -> "aha!" together: the peg swells slightly, then shrinks into the
 *                              dot of a "!" as the bar extends down, and the toast peeks out
 *   4. After HOLD_MS        -> the "!" folds back into the round peg, still mid-track; then,
 *                              together, the peg springs home to 2014 and the toast slides back
 *                              in; then the switch is ready again
 *
 * Two audiences:
 *   - visitors see only the friendly toast
 *   - anyone with DevTools open gets the "API" story, tagged [mode switch] and written to
 *     make sense without watching the page: the switch to 2026 being requested, the GET,
 *     the 202 Accepted, that the site stays in 2014 mode, the sprint
 *     board, and how many days the ticket has been pending since FILED_ON (the backstop date,
 *     counted in the browser so it stays current without further commits)
 *
 * Plain JS (no jQuery) and loaded as its own file, outside the CodeKit build.
 * Page text uses HTML entities, not literal characters: index.html declares no charset.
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

    /* Wire up the switch. One run is a fixed timeline, so there is nothing to cancel:
     *   click -> [struggle + beat] -> respond -> [peek HOLD_MS] -> hide -> [UNBANG_MS] -> release -> [LEAVE_MS] -> ready
     * `busy` ignores clicks until the timeline has finished.
     * The peg's movement and the toast's slides are CSS (css/mode-toggle.css); this
     * script only adds and removes classes at the right moments. */
    function init() {
        var toggle = document.querySelector('.mode-toggle');
        var panel = document.getElementById('mode-toggle-panel');   // lives outside .mode-toggle: see index.html
        if (!toggle || !panel) { return; }                           // markup missing: do nothing
        var switchButton = toggle.querySelector('.mode-toggle-switch');
        var busy = false;

        function respond() {                                         // step 3: peg stays mid-track (is-loading kept)
            toggle.classList.remove('is-struggling');                // struggle finished; clear it so the next run replays it
            toggle.classList.add('is-alert');                        // CSS swells the peg, then turns it into a "!"...
            panel.innerHTML = '&#x1F6A7; 2026 refresh coming soon!'; // ...as the toast peeks out (construction sign)
            panel.hidden = false;
            console.log(                                             // the outcome, readable without seeing the page
                '%c' + LOG_TAG + '%c %c202 Accepted%c ' + REQUEST + '\n' +
                '2014 mode currently accepting revisions, see below\n' +
                "It's on the sprint board! Ticket filed Nov 3, 2026, " + pendingPhrase(daysSince(FILED_ON)) + '.',
                LOG_TAG_STYLE, '', 'color: #7fd37f; font-weight: bold;', 'color: inherit;'
            );
            setTimeout(hide, HOLD_MS);
        }

        function hide() {                                            // step 4, part 1
            toggle.classList.remove('is-alert');                     // "!" folds back into the round peg, mid-track
            setTimeout(release, UNBANG_MS);
        }

        function release() {                                         // step 4, part 2: both go together
            toggle.classList.remove('is-loading');                   // peg springs home to 2014...
            panel.classList.add('is-leaving');                       // ...as the toast slides back under the navbar
            setTimeout(function () {
                panel.hidden = true;
                panel.classList.remove('is-leaving');
                busy = false;
            }, LEAVE_MS);
        }

        switchButton.addEventListener('click', function () {        // steps 1-2
            if (busy) { return; }
            busy = true;
            toggle.classList.add('is-loading', 'is-struggling');     // CSS starts the push against resistance
            console.log(                                             // what was asked for, readable without seeing the page
                '%c' + LOG_TAG + '%c Switching from 2014 mode to 2026 mode... %c' + REQUEST,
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
            timing: { STRUGGLE_MS: STRUGGLE_MS, UNBANG_MS: UNBANG_MS, LEAVE_MS: LEAVE_MS }
        };
        return;
    }
    init(); // the <script defer> tag in index.html means the DOM is already parsed here
}());
