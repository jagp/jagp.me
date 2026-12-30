/* Tells the stylesheet whether the project pop-ups can open the normal way.
 *
 * Spec: docs/superpowers/specs/2026-11-28-single-source-design.md ("No-JS").
 * The pop-ups are Bootstrap modals, which need jQuery (loaded from code.jquery.com). If JavaScript
 * is off, or jQuery or Bootstrap fails to load, css/finished.css opens a pop-up with :target
 * instead (each tile links to its pop-up's id). That fallback stays on unless this script finds
 * Bootstrap's modal plugin and sets html.modals-ready.
 * Loaded deferred, after the deferred jQuery chain, so by the time it runs the chain has run (or
 * failed); with Bootstrap working, its click handler stops the hash from changing, so the two
 * never fight. */
(function () {
    'use strict';
    // A pop-up already opened by :target (a tile clicked while jQuery was still loading) would vanish
    // the moment the flag turns the fallback off, so the flag waits for a page with no pop-up open.
    if (!(window.jQuery && window.jQuery.fn && window.jQuery.fn.modal)) return;     // no Bootstrap: the fallback stays on
    // Loaded onto a pop-up's address (a shared link, or a tile clicked while jQuery was still
    // loading): Bootstrap opens that pop-up itself, so it doesn't vanish when the fallback turns off
    // and it gets Bootstrap's own Close button. (The fallback's Close link can't be used here: the
    // 2014 smooth-scroll script cancels clicks on links to #work once jQuery is running.)
    // By id, not by a selector built from the hash: "#2014" isn't a valid selector and would throw.
    var target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
    var popup = target && target.classList.contains('modal') ? target : null;
    document.documentElement.classList.add('modals-ready');
    if (popup) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);   // :target is no longer needed
        window.jQuery(popup).modal('show');
    }
}());
