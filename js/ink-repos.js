/* Jared's public GitHub repos as work items (spec batch 3, section 6).
 *
 * Where repos come from:
 *   1. a snapshot baked into the site (js/github-snapshot.js, written by tools/github-snapshot.mjs)
 *   2. a live check on each visit, adding anything newer than the snapshot (browser part, below)
 *   3. the visitor's own picks, kept in the store (js/ink-store.js repos), so a repo they picked
 *      that only the live check knew about still shows up when GitHub is unreachable
 * Repos already in the hand-made grid are never offered twice (gridRepoNames).
 *
 * This file's pure pieces are shared by the browser, tools/github-snapshot.mjs and the tests
 * (test/ink-repos.test.js); under Node it exports them and stops. */
(function () {
    'use strict';

    var OWNER = 'jagp';

    /* Grid items whose pop-ups don't link a repo by its own name, mapped to their tile ids. */
    var GRID_ALIASES = {
        'pfa-img.com': 'pfa',
        'physicaltherapist-vite-site': 'pt-framework',
        'jagp.me': 'jagp-revisions',
    };

    /* Public repos that are never work items: scratch and test repos (Jared, 2026-12-21). */
    var NEVER_SHOWN = ['hello-world', 'test-integrations'];

    /* Repo names never offered: every github.com/jagp/<name> link in the page (the grid already
       shows those), the aliases above, and NEVER_SHOWN. (A link to the profile itself,
       github.com/jagp, isn't a repo.) */
    function gridRepoNames(html) {
        var names = Object.keys(GRID_ALIASES).concat(NEVER_SHOWN);
        var pattern = /github\.com\/jagp\/([A-Za-z0-9._-]+)/g, match;
        while ((match = pattern.exec(html))) {
            if (names.indexOf(match[1]) === -1) names.push(match[1]);
        }
        return names;
    }

    function text(value) { return typeof value === 'string' ? value : ''; }
    function day(value) { return /^\d{4}-\d\d-\d\d/.test(text(value)) ? value.slice(0, 10) : ''; }

    /* GitHub's repo list (whatever actually came back) -> the repos worth showing, trimmed to the
     * fields the page uses:
     *   1. anything that isn't a list gives no repos (an error object, a rate-limit message, null)
     *   2. skip entries without a string name, forks, archived and private repos, and `exclude`
     *   3. keep plain strings only; links must point at github.com (else rebuilt from the name) */
    function cleanRepos(list, exclude) {
        if (!Array.isArray(list)) return [];                                                    // 1.
        exclude = exclude || [];
        return list.filter(function (repo) {                                                    // 2.
            return repo && typeof repo === 'object' && typeof repo.name === 'string' && repo.name &&
                !repo.fork && !repo.archived && !repo.private && exclude.indexOf(repo.name) === -1;
        }).map(function (repo) {                                                                // 3.
            var url = text(repo.html_url);
            return {
                name: repo.name,
                description: text(repo.description),
                language: text(repo.language),
                topics: Array.isArray(repo.topics) ? repo.topics.filter(function (topic) { return typeof topic === 'string'; }) : [],
                stars: Number(repo.stargazers_count) || 0,
                created: day(repo.created_at),
                pushed: day(repo.pushed_at),
                url: url.indexOf('https://github.com/') === 0 ? url : 'https://github.com/' + OWNER + '/' + encodeURIComponent(repo.name),
            };
        });
    }

    /* The snapshot, then any live repo it doesn't have yet. Never removes anything: a repo deleted
       on GitHub lingers until the next snapshot run. */
    function mergeRepos(snapshot, live) {
        var known = snapshot.map(function (repo) { return repo.name; });
        return snapshot.concat(live.filter(function (repo) { return known.indexOf(repo.name) === -1; }));
    }

    /* A README's opening, as plain lines for the terminal-style slide: no images or badges, no
       HTML tags, no heading marks, no rules / heading underlines / code fences ("---", "===",
       "```"), no blank lines; the first `count` (12) that are left. */
    function readmeExcerpt(markdown, count) {
        count = count || 12;
        return text(markdown).split(/\r?\n/)
            .filter(function (line) { return !/^\s*!?\[!\[/.test(line) && !/^\s*!\[/.test(line); })
            .map(function (line) { return line.replace(/<[^>]*>/g, '').replace(/^\s*#+\s*/, '').trim(); })
            .filter(function (line) { return line && !/^[-=*_`~\s]+$/.test(line); })
            .slice(0, count);
    }

    /* A safe element id for a repo: "pfa-img.com" -> "gh-pfa-img-com". */
    function repoId(name) {
        return 'gh-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }

    var api = {
        OWNER: OWNER, GRID_ALIASES: GRID_ALIASES, gridRepoNames: gridRepoNames, cleanRepos: cleanRepos,
        mergeRepos: mergeRepos, readmeExcerpt: readmeExcerpt, repoId: repoId,
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;                                     // Node (tests, the snapshot tool)
        return;
    }

    /* --- Browser: tiles, pop-ups and the live check -------------------------------------------
     *
     *   1. at load: build a tile + pop-up for every snapshot repo and every repo the visitor picked
     *      earlier (kept in the store), synchronously, so <ink-grid> finds them when it starts
     *   2. then the live check: one request to GitHub's API (cached for an hour in sessionStorage,
     *      abandoned after LIVE_TIMEOUT_MS); anything new is built too, and 'ink-repos-added' is
     *      dispatched on document so <ink-grid> can pick the new tiles up. Any failure is silent
     *   3. a repo first seen live has no README excerpt yet: its pop-up fetches one from
     *      raw.githubusercontent.com the first time it opens
     * Everything that came from GitHub goes into the page through textContent / setAttribute only. */

    var LIVE_TIMEOUT_MS = 4000;
    var CACHE_KEY = 'jagp-gh-repos';
    var CACHE_MS = 60 * 60 * 1000;
    var STAR = '\u2605', PROMPT = '\u276F', DOT = '\u00B7';

    /* Make an element: el('p', {class: 'x'}, ['text', otherElement]). Strings become text nodes. */
    function el(tag, attributes, children) {
        var element = document.createElement(tag);
        Object.keys(attributes || {}).forEach(function (name) { element.setAttribute(name, attributes[name]); });
        (children || []).forEach(function (child) {
            element.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
        });
        return element;
    }

    function monthYear(dayString) {                       // "2026-08-08" -> "Aug 2026"
        if (!dayString) return '';
        return new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(new Date(dayString + 'T12:00:00'));
    }

    /* A one-line summary: the repo's description, else the first README line that isn't just its
       name (several repos have no description but do say what they are in their README). */
    function summary(repo) {
        if (repo.description) return repo.description;
        var line = (repo.readme || []).filter(function (text) { return text.toLowerCase() !== repo.name.toLowerCase(); })[0];
        return line || 'A public repo on GitHub';
    }

    /* The grid thumbnail: a dark terminal-style title card like the hand-made ones (img/work-*-thumb.png). */
    function thumbnail(repo) {
        return el('div', { class: 'repo-thumb', role: 'img', 'aria-label': repo.name }, [
            el('span', { class: 'repo-dots', 'aria-hidden': 'true' }, [el('i'), el('i'), el('i')]),
            el('strong', {}, [repo.name]),
            el('span', { class: 'repo-thumb-description' }, [summary(repo)]),
            el('code', {}, [PROMPT + ' ' + (repo.language || 'git clone')]),
        ]);
    }

    /* Slide 1: a GitHub-style repo page header over the top of its README. */
    function mockPage(repo) {
        var meta = [repo.language, STAR + ' ' + repo.stars, repo.pushed ? 'Updated ' + monthYear(repo.pushed) : '']
            .filter(Boolean).join('  ' + DOT + '  ');
        return el('div', { class: 'repo-mock repo-mock-page', 'aria-hidden': 'true' }, [
            el('div', { class: 'repo-mock-head' }, [
                el('span', {}, [OWNER + ' / ']), el('strong', {}, [repo.name]), el('em', {}, ['Public']),
            ]),
            el('p', {}, [summary(repo)]),
            el('p', { class: 'repo-mock-meta' }, [meta]),
            el('div', { class: 'repo-mock-readme' }, [el('b', {}, ['README.md'])].concat(
                (repo.readme || []).slice(0, 4).map(function (line) { return el('span', {}, [line]); }))),
        ]);
    }

    /* Slide 2: the README's opening in a terminal. */
    function mockTerminal(repo) {
        var lines = (repo.readme && repo.readme.length ? repo.readme : [repo.description || repo.name]);
        return el('div', { class: 'repo-mock repo-mock-terminal', 'aria-hidden': 'true' }, [
            el('span', { class: 'repo-dots' }, [el('i'), el('i'), el('i')]),
            el('code', { class: 'repo-mock-command' }, [PROMPT + ' cat ' + repo.name + '/README.md']),
        ].concat(lines.map(function (line) { return el('code', {}, [line]); })));
    }

    /* Slide 3: Jared's profile page with this repo's pinned card bolded and outlined. */
    function mockProfile(repo, others) {
        var cards = [repo].concat(others.filter(function (other) { return other.name !== repo.name; }).slice(0, 3));
        return el('div', { class: 'repo-mock repo-mock-profile', 'aria-hidden': 'true' }, [
            el('div', { class: 'repo-mock-person' }, [el('span', { class: 'repo-mock-avatar' }, ['JP']), el('strong', {}, [OWNER])]),
            el('b', {}, ['Pinned']),
            el('div', { class: 'repo-mock-pins' }, cards.map(function (card, index) {
                return el('div', { class: index === 0 ? 'repo-mock-pin is-this' : 'repo-mock-pin' }, [
                    el('strong', {}, [card.name]), el('span', {}, [summary(card)]),
                ]);
            })),
        ]);
    }

    /* One carousel slide: the mock on the left, a caption on the right (the hand-made pop-ups' layout). */
    function slide(mock, title, caption, active) {
        return el('div', { class: active ? 'item active' : 'item' }, [el('div', { class: 'row' }, [
            el('div', { class: 'col-md-6 element-image-holder' }, [mock]),
            el('div', { class: 'col-md-6' }, [el('h4', {}, [title]), el('p', {}, [caption])]),
        ])]);
    }

    /* The pop-up, in the same Bootstrap structure as the hand-made ones. */
    function popup(repo, id, others) {
        var carouselId = id + '-carousel';
        var skills = [repo.language].concat(repo.topics.slice(0, 3)).filter(Boolean);
        return el('div', { class: 'modal fade', id: id + '-info', tabindex: '-1', role: 'dialog', 'aria-labelledby': id + '-title', 'aria-hidden': 'true' }, [
            el('div', { class: 'modal-dialog' }, [el('div', { class: 'modal-content' }, [
                el('div', { class: 'modal-header' }, [
                    el('h2', { class: 'modal-title', id: id + '-title' }, [repo.name]),
                    el('h6', { class: 'modal-client' }, [el('small', {}, ['Client: ']), 'Open source']),
                ]),
                el('div', { class: 'modal-sidebar well pull-right' }, [
                    el('h6', {}, [el('small', {}, ['Work: ']), 'Repository']),
                    el('h6', {}, [el('small', {}, ['Year: ']), (repo.created || '').slice(0, 4)]),
                    el('h6', {}, [el('small', {}, ['Skills:'])]),
                ].concat(skills.map(function (skill) { return el('h6', {}, [skill]); }))),
                el('div', { class: 'modal-body' }, [el('p', {}, [summary(repo)])]),
                el('div', { class: 'modal-images container' }, [
                    el('div', { class: 'row' }, [el('div', { class: 'col-xs-4 col-xs-offset-1' }, [el('h4', {}, ['Project Elements'])])]),
                    el('div', { class: 'row' }, [el('div', { class: 'col-md-12' }, [
                        el('div', { class: 'carousel slide media-carousel', id: carouselId, 'data-interval': '0' }, [
                            el('div', { class: 'carousel-inner' }, [
                                slide(mockPage(repo), 'The Repo', 'Straight from GitHub, as it stands today.', true),
                                slide(mockTerminal(repo), 'The README', 'The first lines of its README.', false),
                                slide(mockProfile(repo, others), 'On My Profile', 'One of my public repos at github.com/' + OWNER + '.', false),
                            ]),
                            el('a', { 'data-slide': 'prev', href: '#' + carouselId, class: 'left carousel-control' }, ['\u2039']),
                            el('a', { 'data-slide': 'next', href: '#' + carouselId, class: 'right carousel-control' }, ['\u203A']),
                        ]),
                    ])]),
                ]),
                el('div', { class: 'modal-footer' }, [
                    el('div', { class: 'btn-group pull-left' }, [
                        el('a', { class: 'btn btn-primary', href: repo.url, target: '_blank', rel: 'noopener' }, [
                            el('span', { class: 'glyphicon glyphicon-new-window' }), ' View on GitHub',
                        ]),
                    ]),
                    el('button', { type: 'button', class: 'btn btn-default', 'data-dismiss': 'modal' }, ['Close']),
                ]),
            ])]),
        ]);
    }

    /* Put a tile into the grid at its date: before the first hand-made or repo tile that is older,
       else after the last of them (the 2014 nine always stay at the end). */
    function placeTile(figure) {
        var tiles = Array.prototype.slice.call(document.querySelectorAll('[data-ink-tile]'));
        var older = tiles.filter(function (tile) { return (tile.dataset.date || '') < figure.dataset.date; })[0];
        if (older) older.parentNode.insertBefore(figure, older);
        else tiles[tiles.length - 1].after(figure);
    }

    var built = [];                                       // every repo with a tile on the page

    /* Build one repo's tile (hidden until Publish, like the hand-made ones) and pop-up. */
    function build(repo) {
        var id = repoId(repo.name);
        if (document.getElementById(id + '-info')) return;
        built.push(repo);
        var figure = el('figure', {
            class: 'col-xs-12 col-sm-6 col-lg-4', 'data-ink-tile': id, 'data-date': (repo.created || '').slice(0, 7),
            'data-shorthand': repo.name, hidden: '',
        }, [el('a', { href: '#' + id + '-info', 'data-toggle': 'modal' }, [thumbnail(repo)])]);
        figure.inkRepo = repo;                            // js/ink-grid.js keeps a copy in the store when it's picked
        placeTile(figure);
        var modal = popup(repo, id, built);
        document.body.appendChild(modal);
        if (!repo.readme && window.jQuery) {              // 3. a live repo: fetch its README on first open
            window.jQuery(modal).one('show.bs.modal', function () { loadReadme(repo, modal); });
        }
    }

    function loadReadme(repo, modal) {
        fetch('https://raw.githubusercontent.com/' + OWNER + '/' + encodeURIComponent(repo.name) + '/HEAD/README.md')
            .then(function (response) { return response.ok ? response.text() : ''; })
            .then(function (markdown) {
                repo.readme = readmeExcerpt(markdown);
                if (!repo.readme.length) return;
                modal.querySelector('.repo-mock-page').replaceWith(mockPage(repo));
                modal.querySelector('.repo-mock-terminal').replaceWith(mockTerminal(repo));
            })
            .catch(function () { /* keep the description-only slides */ });
    }

    /* 2. The live check: the cached answer if it's under an hour old, else one request. */
    function liveRepos() {
        var exclude = gridRepoNames(document.documentElement.innerHTML);   // the hand-made grid AND every repo already built
        try {
            var cached = JSON.parse(sessionStorage.getItem(CACHE_KEY));
            if (cached && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cleanRepos(cached.list, exclude));
        } catch (error) { /* no cache: ask GitHub */ }
        var controller = window.AbortController ? new AbortController() : null;
        var timer = setTimeout(function () { if (controller) controller.abort(); }, LIVE_TIMEOUT_MS);
        return fetch('https://api.github.com/users/' + OWNER + '/repos?per_page=100&type=owner',
            controller ? { signal: controller.signal } : {})
            .then(function (response) {                     // an error (rate limit, 403...) is never cached:
                if (!response.ok) throw new Error('GitHub ' + response.status);   // the snapshot stands (catch below)
                return response.json();
            })
            .then(function (list) {
                clearTimeout(timer);
                var repos = cleanRepos(list, exclude);
                try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list: repos.map(asApiShape) })); } catch (error) { /* fine */ }
                return repos;
            });
    }

    /* cleanRepos expects GitHub's field names; the cache keeps the cleaned repos in that shape. */
    function asApiShape(repo) {
        return {
            name: repo.name, description: repo.description, language: repo.language, topics: repo.topics,
            stargazers_count: repo.stars, created_at: repo.created, pushed_at: repo.pushed, html_url: repo.url,
        };
    }

    // 1.
    var snapshot = (window.GitHubSnapshot && window.GitHubSnapshot.repos) || [];
    var picked = window.InkStore ? Object.keys(window.InkStore.session.get().repos).map(function (name) {
        return window.InkStore.session.get().repos[name];
    }) : [];
    // Saved repos pass through cleanRepos like GitHub's own answer (saved data can be stale or
    // hand-edited): bad entries are dropped, links forced to github.com, fields made plain.
    // cleanRepos knows nothing of the README lines a saved repo may carry; they come back only as
    // a list of plain strings (the pop-up shows them: .repo-mock-readme in build() above).
    var savedRepos = cleanRepos(picked.map(asApiShape)).map(function (repo) {
        var readme = picked.filter(function (saved) { return saved.name === repo.name; })[0].readme;
        if (Array.isArray(readme) && readme.every(function (line) { return typeof line === 'string'; })) repo.readme = readme;
        return repo;
    });
    mergeRepos(snapshot, savedRepos).forEach(build);

    // 2.
    api.ready = Promise.resolve(built.slice());
    api.live = liveRepos().then(function (repos) {
        var before = built.length;
        mergeRepos(built.slice(), repos).slice(before).forEach(build);
        if (built.length > before) document.dispatchEvent(new CustomEvent('ink-repos-added'));
    }).catch(function () { /* offline, rate-limited, blocked, slow: the snapshot stands */ });

    window.InkRepos = api;
}());
