/* The draft editor's edit store.
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("Three layers", "Persistence").
 * The Revisions page has three layers per editable part:
 *   1. original  - the 2014 text/photo, static markup, never stored
 *   2. edit      - Jared's red-pen replacement, authored in index.html
 *   3. compiled  - what Compile produces from layer 2
 * This file keeps ONLY the visitor's overrides of layer 2, as one small JSON object in
 * localStorage. Reset deletes it; with no overrides the page shows Jared's draft.
 *
 * State shape (version 1):
 *   { v: 1,
 *     text:   { [partId]: string },     typed replacements (role words, lines, the bio)
 *     choice: { [partId]: string },     picked options (the bio version, the headshot)
 *     list:   { [partId]: string[] } }  picked project ids (the work-to-add list)
 *
 * Loaded as a classic script (test/site-files.test.js parses js/*.js with vm.Script, so no
 * import/export). Same pattern as js/mode-toggle.js: under Node it exports its pure pieces for
 * test/ink-store.test.js; in the browser it publishes window.InkStore with a live session. */
(function () {
    'use strict';

    var STORAGE_KEY = 'jagp-revisions-edits';
    var VERSION = 1;
    var LIMITS = { word: 40, line: 120, bio: 1200 };     // characters per field kind (spec "Safety")

    function emptyState() {
        return { v: VERSION, text: {}, choice: {}, list: {} };
    }

    /* Is this a plain { key: value } object whose every value passes `isValue`? */
    function isMapOf(value, isValue) {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
        return Object.keys(value).every(function (key) { return isValue(value[key]); });
    }
    function isString(value) { return typeof value === 'string'; }
    function isStringArray(value) { return Array.isArray(value) && value.every(isString); }

    /* Saved JSON -> State. Anything unexpected (no entry, junk, an older version, a wrong shape)
       gives an empty state: stale data is dropped silently, never an error. */
    function parseState(raw) {
        var parsed;
        try { parsed = JSON.parse(raw); } catch (error) { return emptyState(); }
        if (!parsed || parsed.v !== VERSION) return emptyState();
        var state = emptyState();
        var fields = { text: isString, choice: isString, list: isStringArray };
        for (var field in fields) {
            if (parsed[field] === undefined) continue;                    // a missing section is fine
            if (!isMapOf(parsed[field], fields[field])) return emptyState(); // a malformed one is not
            state[field] = parsed[field];
        }
        return state;
    }

    /* Clean up what a visitor typed or pasted, for one field kind:
     *   word / line  every whitespace run (newlines too) becomes one space: these are one-line fields
     *   bio          paragraph breaks survive (3+ newlines -> 2), other whitespace runs -> one space
     * then trim, then cut to the kind's character limit. */
    function normalizeText(text, kind) {
        var cleaned = kind === 'bio'
            ? String(text).replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n')
            : String(text).replace(/\s+/g, ' ');
        return cleaned.trim().slice(0, LIMITS[kind]).trim();
    }

    /* Copy a state with one section changed. The with* helpers never mutate what they're given. */
    function withSection(state, section, id, value) {
        var next = { v: VERSION, text: Object.assign({}, state.text), choice: Object.assign({}, state.choice), list: Object.assign({}, state.list) };
        if (value === undefined) delete next[section][id];
        else next[section][id] = value;
        return next;
    }

    /* A typed replacement. Cleared to nothing -> the override is dropped, so the field falls back
       to Jared's edit instead of compiling to a hole ("I am an , , and"). */
    function withText(state, id, text, kind) {
        var cleaned = normalizeText(text, kind);
        return withSection(state, 'text', id, cleaned === '' ? undefined : cleaned);
    }

    function withChoice(state, id, value) {
        return withSection(state, 'choice', id, String(value));
    }

    /* A picked list of ids, duplicates removed, first occurrence kept. */
    function withList(state, id, ids) {
        var unique = ids.filter(function (value, index) { return ids.indexOf(value) === index; });
        return withSection(state, 'list', id, unique);
    }

    /* A live session over a Storage (or null when storage is unavailable).
     *   - reads the saved state once, then keeps it in memory
     *   - every update() writes straight through (tiny, synchronous writes; no debounce needed)
     *   - every storage call is guarded: if storage throws (private window, blocked site data),
     *     the session keeps working in memory and edits simply last for this visit */
    function createSession(storage) {
        var state;
        try { state = parseState(storage ? storage.getItem(STORAGE_KEY) : null); } catch (error) { state = emptyState(); }
        return {
            get: function () { return state; },
            update: function (change) {
                state = change(state);
                try { if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (error) { /* memory only */ }
            },
            clear: function () {
                state = emptyState();
                try { if (storage) storage.removeItem(STORAGE_KEY); } catch (error) { /* memory only */ }
            },
        };
    }

    var api = {
        STORAGE_KEY: STORAGE_KEY, VERSION: VERSION, LIMITS: LIMITS,
        emptyState: emptyState, parseState: parseState, normalizeText: normalizeText,
        withText: withText, withChoice: withChoice, withList: withList, createSession: createSession,
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;                                   // Node (tests): pure pieces only
    } else {
        var storage = null;
        try { storage = window.localStorage; } catch (error) { /* access itself can throw */ }
        api.session = createSession(storage);
        window.InkStore = api;
    }
}());
