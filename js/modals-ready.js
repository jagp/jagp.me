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
    var hash = window.location.hash;
    var openByAddress = /^#[\w-]+$/.test(hash) && document.querySelector(hash + '.modal');
    if (window.jQuery && window.jQuery.fn && window.jQuery.fn.modal && !openByAddress) document.documentElement.classList.add('modals-ready');
}());
