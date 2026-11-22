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

    /* Repo names the grid already shows: every github.com/jagp/<name> link in the page, plus the
       aliases above. (A link to the profile itself, github.com/jagp, isn't a repo.) */
    function gridRepoNames(html) {
        var names = Object.keys(GRID_ALIASES);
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

    window.InkRepos = api;
}());
