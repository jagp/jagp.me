/* InkFinal: the finished state of every revision, as HTML strings.
 *
 * Spec: docs/superpowers/specs/2026-11-28-single-source-design.md (Goals 4).
 * One renderer, two callers, so the two can't drift apart:
 *   - tools/build-pages.js, building the 2026 page (index.html) from content/revisions.js
 *   - each editor part's publish() on the revisions page (js/ink-edit.js, ink-choice, ink-photo,
 *     ink-social), with the visitor's current values
 * The one deliberate difference: Publish passes { changed: true }, which adds the wavy "this
 * changed" underline (.ink-changed, css/ink-editor.css; shown only while the bar's "What's changed?"
 * toggle is on); the 2026 page never has it.
 *
 * The contract every function keeps:
 *   - revised values are plain TEXT, never markup: escapeText() turns & < > " into entities, so
 *     visitor text (typed into the editor) can never become live HTML or break out of an attribute
 *   - every non-ASCII character becomes a numeric entity (&#8217;), because the pages declare no
 *     charset and must stay pure ASCII (test/site-files.test.js)
 *   - markup that is NOT text (a 2014 icon's glyph, a kept link's 2014 markup, an inserted
 *     section's body) comes from Jared's own source files and is passed through as is
 * Under Node (the tests, the page build) it is a module; in the browser it is window.InkFinal. */
(function () {
    'use strict';

    /* Text -> HTML-safe, ASCII-only text. Walks code points (not UTF-16 halves), so an emoji is
       one entity, not two broken ones. */
    function escapeText(text) {
        var out = '';
        for (var character of String(text)) {
            var code = character.codePointAt(0);
            out += character === '&' ? '&amp;' : character === '<' ? '&lt;' : character === '>' ? '&gt;'
                : character === '"' ? '&quot;' : code > 126 ? '&#' + code + ';' : character;
        }
        return out;
    }

    /* The class attribute Publish adds to changed text, or nothing. */
    function changedClass(options) { return options && options.changed ? ' class="ink-changed"' : ''; }

    /* An edit (word or line): the revised text. Publish wraps it in a span so the underline can sit
       on it. options.link ({ href, className }, from content/revisions.js) makes the words a link. */
    function finalEdit(text, options) {
        var html = options && options.changed ? '<span class="ink-changed">' + escapeText(text) + '</span>' : escapeText(text);
        var link = options && options.link;
        return link ? '<a class="' + escapeText(link.className) + '" href="' + escapeText(link.href) + '">' + html + '</a>' : html;
    }

    /* A choice (the bio, Presently): the chosen draft, one <p> per paragraph. */
    function finalParagraphs(paragraphs, options) {
        return paragraphs.map(function (text) { return '<p' + changedClass(options) + '>' + escapeText(text) + '</p>'; }).join('');
    }

    /* The photo: the picked one, with the alt text Publish gives it. */
    function finalPhoto(option) {
        return '<img class="ink-original" src="' + escapeText(option.src) + '" alt="Jared Parmenter">';
    }

    /* One account in the social row:
         kept           its 2014 markup, unchanged
         struck, added  a finished, disabled icon: greyed, focusable so a keyboard reaches its
                        reason, which shows on hover and focus (css/finished.css). The same
                        markup js/ink-social.js disabledIcon() built (now built here). */
    function finalSocialItem(item) {
        if (item.state === 'kept') return item.html;
        return '<span class="social-link is-disabled" tabindex="0" data-disabled-reason="' + escapeText(item.reason) +
            '" aria-disabled="true">' + item.glyph + '<span class="sr-only">' + escapeText(item.name + ' (' + item.reason + ')') +
            '</span></span>';
    }

    /* A section the 2014 page never had: an ordinary section with its title (on the revisions page
       the title is the fold's label), no caret, no fold. */
    function finalInsert(entry) {
        return '<section class="banner revision-inserted"><h1>' + escapeText(entry.summary) + '</h1>' + entry.body + '</section>';
    }

    var api = {
        escapeText: escapeText, finalEdit: finalEdit, finalParagraphs: finalParagraphs,
        finalPhoto: finalPhoto, finalSocialItem: finalSocialItem, finalInsert: finalInsert,
    };
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;                                      // Node: the tests and the page build
    } else {
        /* Browser only: this renderer's HTML as nodes, for a part's publish() to put on the page.
           Safe to parse: every piece of text in it went through escapeText. */
        api.toNodes = function (html) {
            var holder = document.createElement('template');
            holder.innerHTML = html;
            return Array.prototype.slice.call(holder.content.childNodes);
        };
        window.InkFinal = api;
    }
}());
