/* The draft editor's edit store.
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("Three layers", "Persistence").
 * The Revisions page has three layers per editable part:
 *   1. original  - the 2014 text/photo, static markup, never stored
 *   2. edit      - Jared's red-pen replacement, authored in index.html
 *   3. published - what Publish produces from layer 2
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

    var SECTIONS = ['text', 'choice', 'list', 'repos'];   // every { key: value } section of a state

    function emptyState() {
        return { v: VERSION, text: {}, choice: {}, list: {}, repos: {}, social: [] };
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
        // Picked GitHub repos (batch 3): a convenience copy, so a bad entry is dropped on its own
        // instead of costing the visitor every other edit.
        if (isMapOf(parsed.repos, function () { return true; })) {
            Object.keys(parsed.repos).forEach(function (name) {
                var repo = parsed.repos[name];
                if (repo && typeof repo === 'object' && typeof repo.name === 'string') state.repos[name] = repo;
            });
        }
        // Links the visitor added to the social row (batch 3): each one is checked again here,
        // because saved data can be edited by hand; a bad one is dropped, the rest kept.
        if (Array.isArray(parsed.social)) state.social = parsed.social.filter(isSocialLink);
        return state;
    }

    /* A typed URL -> the trimmed URL if it's a real http(s) link, else null. Nothing else may
       become a link on the page (no javascript:, data:, ftp:, ...). */
    function validSocialUrl(text) {
        var trimmed = String(text).trim();
        try {
            var protocol = new URL(trimmed).protocol;
            return protocol === 'http:' || protocol === 'https:' ? trimmed : null;
        } catch (error) { return null; }
    }

    /* One added social link: an icon name, an http(s) URL (or none, when shown disabled), and the
       reason shown on a disabled one (at most REASON_LIMIT characters). */
    var REASON_LIMIT = 80;
    function isSocialLink(link) {
        return !!link && typeof link === 'object' && typeof link.icon === 'string' && typeof link.disabled === 'boolean' &&
            typeof link.reason === 'string' && link.reason.length <= REASON_LIMIT && typeof link.url === 'string' &&
            (validSocialUrl(link.url) !== null || (link.disabled && link.url === ''));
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

    /* A shallow copy of every section, so a change never touches the state it was made from. */
    function copyState(state) {
        var next = { v: VERSION };
        SECTIONS.forEach(function (name) { next[name] = Object.assign({}, state[name]); });
        next.social = (state.social || []).slice();
        return next;
    }

    /* Copy a state with one section changed. The with* helpers never mutate what they're given. */
    function withSection(state, section, id, value) {
        var next = copyState(state);
        if (value === undefined) delete next[section][id];
        else next[section][id] = value;
        return next;
    }

    /* A typed replacement. Cleared to nothing -> the override is dropped, so the field falls back
       to Jared's edit instead of publishing a hole ("I am an , , and"). */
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

    /* A picked GitHub repo's data (js/ink-repos.js cleanRepos shape), kept by name. */
    function withRepo(state, repo) {
        return withSection(state, 'repos', repo.name, repo);
    }

    /* The visitor's added social links, in the order they were added. */
    function withSocial(state, links) {
        var next = copyState(state);
        next.social = links.filter(isSocialLink);
        return next;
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
        withText: withText, withChoice: withChoice, withList: withList, withRepo: withRepo, withSocial: withSocial,
        validSocialUrl: validSocialUrl, REASON_LIMIT: REASON_LIMIT, createSession: createSession,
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
