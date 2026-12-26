/* The revisions: every change Jared makes to his 2014 page, as data.
 *
 * Spec: docs/superpowers/specs/2026-11-28-single-source-design.md ("The data").
 * tools/build-pages.js compiles this file, with the template src/page.html, into both pages:
 *   2014to2026.html  the marked-up draft (Collaborative Revision)
 *   index.html       the finished site (Refreshed for 2026)
 * Edit here, then run `npm run build`; test/pages-fresh.test.js fails until you do.
 *
 * Entry kinds (one per id; the id is the part's id on the revisions page):
 *   edit    { style: 'word'|'line', original: HTML, revised: text, readonly?, bold? }
 *           bold: the 2014 page set these words in bold (the intro's roles)
 *   stet    { text }                     a 2014 phrase marked "keep"
 *   choice  { original: HTML, note: text, intent?: [text], options: [{ key, label, saved, paragraphs: [text], default? }] }
 *           intent: Jared's notes on what the section needs, handwritten in the margin until the
 *           visitor picks a draft; never a draft itself (the drafts window shows only options)
 *   photo   { original: { src, alt }, options: [{ key, src, filename, default? }], note: text }
 *   grid    { title: text, list: [tile id] }   the work-to-add list (Jared's order)
 *   tiles   { grid: id }                 where the grid's tiles go (the 15 below)
 *   social  { items: [kept { html } | struck/added { network, name, reason, glyph: HTML, label? }] }
 *   insert  { summary: text, body: HTML }   a section the 2014 page never had
 * "original" and HTML fields are Jared's own markup; every other string is plain text and is
 * escaped when the pages are built. drafted: 'claude' marks copy Claude wrote for Jared to
 * rewrite; every build prints the list. Keep this file pure ASCII (the pages declare no charset). */
'use strict';

module.exports = {
    revisions: {
        "role-1": {                      // only "front-end" is struck: "a ... developer" stays, bold, in src/page.html (Jared, 2026-12-21)
            kind: "edit",
            style: "word",
            original: "front-end",
            revised: "full-stack"
        },
        "role-2": {
            kind: "edit",
            style: "word",
            original: "writer",
            revised: "an AI consultant",
            bold: true
        },
        "role-3": {
            kind: "edit",
            style: "word",
            original: "digital media specialist",
            revised: "open-source toolmaker",
            bold: true
        },
        "line-2": {
            kind: "edit",
            style: "line",
            original: "minimal, responsive designs which put content first",
            revised: "engineering systems which allow people to transform their own lives"
        },
        "line-3-verb": {
            kind: "edit",
            style: "word",
            original: "love",
            revised: "enjoy"
        },
        "line-3-end": {
            kind: "edit",
            style: "line",
            original: "bringing technology to life",
            revised: "turning messy processes into systems people can run",
            drafted: "claude"
        },
        "past-verb": {
            kind: "edit",
            style: "word",
            original: "created",
            revised: "compiled",
            readonly: true
        },
        "past-noun": {
            kind: "edit",
            style: "word",
            original: "content",
            revised: "sources",
            readonly: true
        },
        "presently-sub": {
            kind: "edit",
            style: "line",
            original: "I'm polishing my web design and development skills.",
            revised: "I'm building tools and teaching teams to use them."
        },
        "future-head": {                 // Jared, 2026-12-21: the heading and the subtitle below it read as one line of thought
            kind: "edit",
            style: "line",
            original: "In the future",
            revised: "I'm excited to see what the future holds"
        },
        "future-sub": {
            kind: "edit",
            style: "line",
            original: "I'd love to work with you.",
            revised: "especially since it's right around the corner!"
        },
        "future-social": {               // struck, nothing written in (Jared, 2026-12-21); the space is struck too, so the 2026 line reads "reach out, or"
            kind: "edit",
            style: "line",
            original: " on social media",
            revised: ""
        },
        "stet-puzzles": {                // "keep" spans both, centred below them (Jared, 2026-12-21)
            kind: "stet",
            text: "puzzles, problem solving"
        },
        bio: {
            kind: "choice",
            original: "<p>From bringing academic events to life through design, to massaging back-end interfaces, to retrofitting older websites with responsive architecture, and even blogging for hire, my path has meandered quite a bit across the web.</p>\n<p>My mission is to design creative solutions to complex problems, leveraging a wealth of experience across digital media to exceed my client's expectations.</p>",
            note: "add in DG here",
            // Jared, 2026-12-21: what this section needs, in the margin; the drafts stay written copy
            intent: [
                "Ancient history!!!",
                "This needs to be about more recent transitions"
            ],
            options: [
                {
                    key: "open-source",
                    label: "Open source",
                    saved: "2026-11-21T23:42",
                    paragraphs: [
                        "From 2015 to 2023 I built and led the development team at Doctor Genius, and the framework behind 500+ client sites.",
                        "Since then I've worked independently: websites for small businesses, AI training for their owners, and more than a dozen open-source Claude Code plugins. Raw sources in, rebuilt in new contexts."
                    ],
                    default: true
                },
                {
                    key: "recruiter",
                    label: "Recruiter",
                    saved: "2026-11-19T09:15",
                    paragraphs: [
                        "Lead developer, 8 years at Doctor Genius: I persuaded leadership to fund a proper development department, then led it, cutting time-to-live for 500+ client sites with Lighthouse audits, real CI/CD and post-live QA.",
                        "Today I build full stack and ship open-source developer tools."
                    ]
                },
                {
                    key: "consulting",
                    label: "Consulting",
                    saved: "2026-11-14T16:03",
                    paragraphs: [
                        "I help small businesses get a website that works, then put AI to work behind it.",
                        "Eight years of building client sites at scale taught me where the time goes. Now I turn messy processes into systems the owner can actually run."
                    ]
                }
            ]
        },
        now: {
            kind: "choice",
            original: "<p>My most recent projects are developing an upbeat, attention-grabbing website for <a href=\"#work\">Mi Mexico Lindo Grill</a>, and overhauling this personal website.</p>\n<p>After a career in social media, web management, and digital content production from 2010-2014, I'm now taking the time to <b>grow some new synapses</b>.</p>\n<p>It was a big decision, full of enormous challenges, and exciting opportunities.  But, I love learning, and I'm embracing a life of forward momentum!</p>\n<p>With that in mind, I'm putting myself through <a href=\"https://www.codeschool.com/users/580700\" target=\"new\">Code School</a>,\nexperiencing the <a href=\"http://mislav.uniqpath.com/poignant-guide/book/\" target=\"new\">Poignant side of Ruby</a>,\nhacking together new designs at <a href=\"https://hackdesign.org/\" target=\"new\">Hack Design</a>,\nand exploring typography and design principles at <a href=\"http://skillshare.com\" target=\"new\">Skillshare</a>.</p>\n<p>I'm currently looking for full-time employment, as of November 2014.  Are you interested in hiring a passionate, bright, energetic, professional <b>Junior Front-End Developer</b>?</p>",
            note: "update all of this for now",
            // Jared, 2026-12-21: what this section needs, one line per point, in the margin
            intent: [
                "NEW TOOLS",
                "AI",
                "Maybe something about writing and coding convergence?",
                "Consultations -> CTA right hand (?)"
            ],
            options: [
                {
                    key: "clients",
                    label: "Clients",
                    saved: "2026-11-22T16:20",
                    paragraphs: [
                        "My most recent projects are teaching a logistics company's leadership to put Claude to work on their paperwork, email and shipping simulations, and pitching a new website to a family-run specialty grocer.",
                        "After a career in web development, search engine optimization, and digital presence for small businesses from 2010-2026, I'm now taking the time to grow some new synapses.",
                        "Are you interested in hiring someone who will build the system, then teach your team to run it?"
                    ],
                    default: true
                },
                {
                    key: "hiring",
                    label: "Hiring",
                    saved: "2026-11-20T10:05",
                    paragraphs: [
                        "From 2015 to 2023 I was lead developer at Doctor Genius: I persuaded leadership to fund a real development department, managed a team of four, and built the framework that launched 500+ client websites.",
                        "Since then I've worked independently, building internal tools, writing open-source Claude Code plugins, and training small teams to work alongside AI.",
                        "Are you interested in hiring a full-stack engineer who can also lead, teach, and write the documentation?"
                    ]
                },
                {
                    key: "builders",
                    label: "Builders",
                    saved: "2026-11-17T21:48",
                    paragraphs: [
                        "Lately I build for Claude Code: more than a dozen open-source plugins, among them a gitflow regulator, a clickable terminal dashboard and a session logger, published through my own marketplace.",
                        "I build each tool for my own workflow first, then share it in case it's useful to you too.",
                        "Are you interested in trading notes, filing an issue, or building something together?"
                    ]
                }
            ]
        },
        headshot: {
            kind: "photo",
            original: {
                src: "img/headshot-square.png",
                alt: "My Headshot"
            },
            options: [
                {
                    key: "2026",
                    src: "img/headshot-2026.jpg",
                    filename: "jared-2026.jpg",
                    default: true
                },
                {
                    key: "adventurer",
                    src: "img/headshot-adventurer.png",
                    filename: "kol-adventurer.png"
                },
                {
                    key: "2014",
                    src: "img/headshot-square.png",
                    filename: "jared-2014.png"
                }
            ],
            note: "<-- Needs current headshot"
        },
        "work-list": {
            kind: "grid",
            title: "work to add",
            list: [                      // Jared, 2026-12-21: this site, omnilog and truename taken off
                "curriculum-suite",
                "interface-layer",
                "gitflow-regulator",
                "dgfw",
                "pfa"
            ]
        },
        "work-tiles": {
            kind: "tiles",
            grid: "work-list"
        },
        social: {
            kind: "social",
            items: [
                {
                    state: "struck",
                    network: "twitter",
                    name: "Twitter",
                    reason: "Closed 2017 when I broke free from the politics rage machine",
                    glyph: "<span class=\"icon-twitter-bird\" aria-hidden=\"true\"></span>"
                },
                {
                    state: "kept",
                    html: "<a href=\"https://github.com/jagp\" target=\"new\" class=\"social-link\"><span class=\"icon-github-1\"></span><span class=\"sr-only\">GitHub</span></a>"
                },
                {
                    state: "kept",
                    html: "<a href=\"https://www.linkedin.com/profile/view?id=73410531\" target=\"new\" class=\"social-link\"><span class=\"icon-linkedin\"></span><span class=\"sr-only\">LinkedIn</span></a>"
                },
                {
                    state: "kept",
                    html: "<a href=\"mailto:jared.parmenter@gmail.com\" target=\"_blank\" class=\"social-link\" onClick=\"javascript:window.open('mailto:jared.parmenter@gmail.com', 'mail');event.preventDefault()\" ><span class=\"icon-mail-alt\"></span><span class=\"sr-only\">Email</span></a>"
                },
                {
                    state: "added",
                    network: "facebook",
                    name: "Facebook",
                    reason: "Closed 2014, Facebook is bad for you",
                    glyph: "<svg class=\"social-svg\" viewBox=\"0 0 32 32\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"26\" height=\"26\" rx=\"7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"/><text x=\"16\" y=\"22\" text-anchor=\"middle\" font-family=\"Arial, sans-serif\" font-weight=\"700\" font-size=\"16\" fill=\"currentColor\">f</text></svg>",
                    label: "facebook"
                },
                {
                    state: "added",
                    network: "tumblr",
                    name: "Tumblr",
                    reason: "RIP Tumblr 8'(",
                    glyph: "<svg class=\"social-svg\" viewBox=\"0 0 32 32\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"26\" height=\"26\" rx=\"7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"/><text x=\"16\" y=\"22\" text-anchor=\"middle\" font-family=\"Arial, sans-serif\" font-weight=\"700\" font-size=\"16\" fill=\"currentColor\">t</text></svg>",
                    label: "tumblr"
                },
                {
                    state: "added",
                    network: "klout",
                    name: "Klout",
                    reason: "revenue <- social rank was the worst",
                    glyph: "<svg class=\"social-svg\" viewBox=\"0 0 32 32\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"26\" height=\"26\" rx=\"7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"/><text x=\"16\" y=\"22\" text-anchor=\"middle\" font-family=\"Arial, sans-serif\" font-weight=\"700\" font-size=\"16\" fill=\"currentColor\">K</text></svg>",
                    label: "klout"
                },
                {
                    state: "added",
                    network: "instagram",
                    name: "Instagram",
                    reason: "yawn zzzz",
                    glyph: "<svg class=\"social-svg\" viewBox=\"0 0 32 32\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"3\" y=\"3\" width=\"26\" height=\"26\" rx=\"7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"/><circle cx=\"16\" cy=\"16\" r=\"5.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\"/><circle cx=\"22.5\" cy=\"9.5\" r=\"1.6\" fill=\"currentColor\"/></svg>",
                    label: "instagram"
                }
            ]
        },
        "since-2014": {
            kind: "insert",
            summary: "Since 2014",
            drafted: "claude",
            body: "<p>In 2015 I joined Doctor Genius as a developer and stayed eight years, the last of them as lead developer: I built the framework behind 500+ client websites, and the department that ran them.</p>\n<p>Since 2023 I have worked independently: websites and internal tools for small businesses, training teams to work alongside AI, and more than a dozen open-source plugins for Claude Code.</p>"
        }
    },
    tiles: [
        {
            id: "jagp-revisions",
            date: "2026-11",
            shorthand: "this site",
            modal: "jagp-revisions-info",
            thumb: "img/work-jagp-revisions-thumb.png",
            alt: "This Website, Revised"
        },
        {
            id: "curriculum-suite",
            date: "2026-11",
            shorthand: "curriculum suite",
            modal: "curriculum-suite-info",
            thumb: "img/work-curriculum-suite-thumb.png",
            alt: "Curriculum Suite"
        },
        {
            id: "interface-layer",
            date: "2026-10",
            shorthand: "interface layer",
            modal: "interface-layer-info",
            thumb: "img/work-interface-layer-thumb.png",
            alt: "Interface Layer"
        },
        {
            id: "xray-mod",
            date: "2026-10",
            shorthand: "x-ray",
            modal: "xray-mod-info",
            thumb: "img/work-xray-mod-thumb.png",
            alt: "X-Ray"
        },
        {
            id: "omnilog",
            date: "2026-10",
            shorthand: "omnilog",
            modal: "omnilog-info",
            thumb: "img/work-omnilog-thumb.png",
            alt: "Omnilog"
        },
        {
            id: "truename",
            date: "2026-10",
            shorthand: "truename",
            modal: "truename-info",
            thumb: "img/work-truename-thumb.png",
            alt: "Truename"
        },
        {
            id: "auto-split-fix",
            date: "2026-08",
            shorthand: "auto-split fix",
            modal: "auto-split-fix-info",
            thumb: "img/work-auto-split-fix-thumb.png",
            alt: "Claude Auto-Split Fix"
        },
        {
            id: "itunes-ratings",
            date: "2026-08",
            shorthand: "iTunes ratings",
            modal: "itunes-ratings-info",
            thumb: "img/work-itunes-ratings-thumb.png",
            alt: "iTunes Ratings Exporter"
        },
        {
            id: "tui-dashboard",
            date: "2026-07",
            shorthand: "TUI dashboard",
            modal: "tui-dashboard-info",
            thumb: "img/work-tui-dashboard-thumb.png",
            alt: "Claude TUI Dashboard"
        },
        {
            id: "gitflow-regulator",
            date: "2026-07",
            shorthand: "gitflow-regulator",
            modal: "gitflow-regulator-info",
            thumb: "img/work-gitflow-regulator-thumb.png",
            alt: "GitFlow Regulator"
        },
        {
            id: "fear-of-abandonment",
            date: "2026-07",
            shorthand: "fear-of-abandonment",
            modal: "fear-of-abandonment-info",
            thumb: "img/work-fear-of-abandonment-thumb.png",
            alt: "Fear of Abandonment"
        },
        {
            id: "pt-framework",
            date: "2026-06",
            shorthand: "PT site",
            modal: "pt-framework-info",
            thumb: "img/work-pt-framework-thumb.png",
            alt: "Practice Website Framework"
        },
        {
            id: "unscroll",
            date: "2026-05",
            shorthand: "unscroll",
            modal: "unscroll-info",
            thumb: "img/work-unscroll-thumb.png",
            alt: "Unscroll"
        },
        {
            id: "dgfw",
            date: "2023-12",
            shorthand: "DGFW",
            modal: "dgfw-info",
            thumb: "img/work-dgfw-thumb.png",
            alt: "DGFW"
        },
        {
            id: "pfa",
            date: "2019-04",
            shorthand: "PFA theme",
            modal: "pfa-info",
            thumb: "img/work-pfa-thumb.png",
            alt: "Pete for America Volunteer Theme"
        }
    ]
};
