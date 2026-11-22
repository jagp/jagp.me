/* <ink-grid>: the "work to add" list over the work grid, and the red + marks that add to it.
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("The work grid").
 * Markup (index.html #work), which is also what visitors without JS see:
 *     <ink-grid id="work-list">
 *         <p class="ink-list-title ink-note">work to add</p>
 *         <ol class="ink-list ink-note"><li data-project="dgfw">DGFW</li>...</ol>     Jared's list (layer 2)
 *         <div class="ink-plus-row ink-note"> three <button class="ink-plus">+</button> </div>
 *     </ink-grid>
 *     ...and in the grid below, each new tile (layer 3), hidden until Publish:
 *     <figure data-ink-tile="dgfw" data-shorthand="DGFW" hidden>...</figure>
 * A typed phrase can't become a real tile, so this edit layer is a list of project ids, edited
 * by picking (store list["work-list"]); without a saved list, Jared's markup list is the edit.
 *
 * What it does:
 *   1. renders the list, each item with a strike button that takes it off
 *   2. any + opens one menu of the projects not on the list; picking one adds it to the end
 *   3. publish(animate) -> the listed projects' tiles appear, always in the grid's own
 *      (newest first) order, whatever order the list was built in; the list and marks go
 * Every tile and its modal already exist in the page: Publish only un-hides them. */
(function () {
    'use strict';

    /* The listed tiles, newest first (by data-date, "YYYY-MM"), whatever order the list was built
       in. Tiles from the same month keep their page order (a stable sort). Ids that aren't in
       the grid (a saved list from an older version of the page) simply drop out. */
    function orderTiles(listIds, tiles) {
        return tiles
            .filter(function (tile) { return listIds.indexOf(tile.id) !== -1; })
            .map(function (tile, index) { return { id: tile.id, date: tile.date, index: index }; })
            .sort(function (a, b) { return a.date === b.date ? a.index - b.index : a.date < b.date ? 1 : -1; })
            .map(function (tile) { return tile.id; });
    }

    /* Where the work-to-add list goes at a given width (batch 3 spec, section 5). Jared wants it
     * BESIDE the grid on everything but a phone, so when the real margin is too narrow the grid
     * gives up width for it:
     *   1. the list column is L = 20% of the viewport, kept between 200 and 300px
     *   2. phones (under 576px) put the list below the grid instead
     *   3. otherwise the list's right edge sits 12px in from the viewport edge, in the margin
     *      right of Bootstrap's container (M = half the space the container leaves). Its left edge
     *      is listLeft, measured from the container's left edge
     *   4. the grid must end 20px before the list: gridPad is how much extra right padding the
     *      container needs for that (0 means the list fits in the true margin: mode 'margin';
     *      more means the grid is squeezed: mode 'squeeze')
     *   5. columns: as many 280px-wide tiles as the grid's width holds, from 1 to 3
     * Inputs: viewport and container widths in px (Bootstrap's container includes 15px padding
     * on each side, so its content is container - 30). */
    var LIST_GAP = 20, EDGE = 12, MIN_TILE = 280, PHONE = 576;
    function listPlacement(sizes) {
        var viewport = sizes.viewport, container = sizes.container;
        var listWidth = Math.min(300, Math.max(200, viewport * 0.2));                               // 1.
        var columns = function (gridWidth) { return Math.min(3, Math.max(1, Math.floor(gridWidth / MIN_TILE))); };
        if (viewport < PHONE) {                                                                       // 2.
            return { mode: 'below', listWidth: listWidth, listLeft: 0, gridPad: 0, gridWidth: container - 30, columns: columns(container - 30) };
        }
        var margin = (viewport - container) / 2;
        var listLeft = container + margin - EDGE - listWidth;                                         // 3.
        var gridPad = Math.max(0, (container - 15) - (listLeft - LIST_GAP));                          // 4.
        var gridWidth = container - 30 - gridPad;
        return {
            mode: gridPad === 0 ? 'margin' : 'squeeze', listWidth: listWidth, listLeft: listLeft,
            gridPad: gridPad, gridWidth: gridWidth, columns: columns(gridWidth),                        // 5.
        };
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { orderTiles: orderTiles, listPlacement: listPlacement };   // Node (test/ink-grid.test.js): the pure pieces only
        return;
    }

    var InkStore = window.InkStore;
    var play = window.InkEdit.play;                       // js/ink-edit.js: run an animation, resolve when done
    var STAGGER_MS = 35;                                  // tiles appear one after another, top to bottom

    class InkGridElement extends HTMLElement {
        connectedCallback() {
            if (this.ready) return;
            this.ready = true;
            this.collectTiles();
            // Repos found by js/ink-repos.js's live check arrive after the grid starts.
            document.addEventListener('ink-repos-added', this.collectTiles.bind(this));
            this.listElement = this.querySelector('.ink-list');
            this.jaredList = Array.prototype.map.call(this.listElement.querySelectorAll('li[data-project]'), function (item) {
                return item.dataset.project;
            });
            this.buildMenu();
            Array.prototype.forEach.call(this.querySelectorAll('.ink-plus'), function (plus) {
                plus.setAttribute('aria-haspopup', 'dialog');
                plus.setAttribute('aria-expanded', 'false');
                plus.addEventListener('click', this.openMenu.bind(this, plus));
            }, this);
            this.setUpPlacement();
            this.renderList();
        }

        /* --- Where the list sits (listPlacement above) and the pen arrows to it -----------------
         *   1. the title and the list move into one box, a direct child of the grid's container,
         *      so CSS can put it in the margin column (css/ink-editor.css [data-ink-list])
         *   2. place(): measure, ask listPlacement, publish the answer as data attributes and CSS
         *      variables on the section; on phones, move the box below the grid's rows
         *   3. arrows: one pen stroke (js/ink-squiggle.js wobble) from each visible + to the
         *      list's left edge, in one SVG over the container. None on phones, where they'd
         *      have to cross every tile
         *   4. redone whenever the section resizes or the list changes length */
        setUpPlacement() {
            this.section = this.closest('section');
            this.container = this.closest('.container');
            this.listBox = document.createElement('div');                                        // 1.
            this.listBox.className = 'ink-list-box';
            this.listBox.append(this.querySelector('.ink-list-title'), this.listElement);
            this.container.insertBefore(this.listBox, this.container.firstChild);
            this.arrows = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            this.arrows.setAttribute('class', 'ink-arrows ink-note');
            this.arrows.setAttribute('aria-hidden', 'true');
            this.container.appendChild(this.arrows);
            var self = this, pending = false;
            this.placeSoon = function () {                                                       // 4. at most once a frame
                if (pending) return;
                pending = true;
                requestAnimationFrame(function () { pending = false; self.place(); });
            };
            if (window.ResizeObserver) new ResizeObserver(this.placeSoon).observe(this.section);
            window.addEventListener('resize', this.placeSoon);
        }

        place() {                                                                                 // 2.
            if (this.published) return;
            var placement = listPlacement({ viewport: document.documentElement.clientWidth, container: this.container.offsetWidth });
            this.section.dataset.inkList = placement.mode;
            this.section.dataset.inkCols = placement.columns;
            this.section.style.setProperty('--ink-list-w', placement.listWidth + 'px');
            this.section.style.setProperty('--ink-list-left', placement.listLeft + 'px');
            this.section.style.setProperty('--ink-grid-pad', placement.gridPad + 'px');
            var firstRow = this.container.querySelector(':scope > .row');   // the list's heading lines up with the grid's top (batch 4)
            this.section.style.setProperty('--ink-list-top', (firstRow ? firstRow.offsetTop : 0) + 'px');
            var rows = this.container.querySelectorAll(':scope > .row');
            if (placement.mode === 'below') rows[rows.length - 1].after(this.listBox);
            else if (this.container.firstChild !== this.listBox) this.container.insertBefore(this.listBox, this.container.firstChild);
            this.drawArrows(placement.mode !== 'below');
        }

        drawArrows(show) {                                                                        // 3.
            var Squiggle = window.InkSquiggle, svg = this.arrows, SVG = 'http://www.w3.org/2000/svg';
            svg.replaceChildren();
            if (!show) {                                    // list below: no arrows, and no leftover desktop-sized
                svg.removeAttribute('width');               // box (it would widen the page after a rotate to portrait)
                svg.removeAttribute('height');
                return;
            }
            var origin = this.container.getBoundingClientRect();
            var title = this.listBox.querySelector('.ink-list-title').getBoundingClientRect();
            svg.setAttribute('width', origin.width);
            svg.setAttribute('height', origin.height);
            // One pen line, like }-->: it runs from each visible + to the next, then sweeps up and
            // over to the "work to add" heading, with one arrowhead there.
            var marks = Array.prototype.filter.call(this.querySelectorAll('.ink-plus'), function (plus) { return plus.offsetParent; })
                .map(function (plus) { return plus.getBoundingClientRect(); });     // hidden marks (fewer columns) are skipped
            if (!marks.length) return;
            var random = Squiggle.rng(Squiggle.hashSeed('work-arrow'));
            var at = function (x, y) { return Math.round(x - origin.left) + ' ' + Math.round(y - origin.top); };
            var middle = function (rect) { return rect.top + rect.height / 2; };
            var d = 'M' + at(marks[0].right + 4, middle(marks[0]));
            for (var index = 1; index < marks.length; index++) {                                  // + to +, a gently bowed line
                var fromX = marks[index - 1].right + 4, toX = marks[index].left - 4, y = middle(marks[index]);
                d += ' L' + at(fromX, middle(marks[index - 1])) + ' Q' + at((fromX + toX) / 2, y + (random() - 0.5) * 8) + ' ' + at(toX, y);
                d += ' M' + at(marks[index].right + 4, y);                                        // lift the pen over the mark
            }
            var last = marks[marks.length - 1];
            var startX = last.right + 4, startY = middle(last);
            var endX = title.left - 8, endY = title.top + title.height / 2;
            var bendX = endX - Math.max(24, (endX - startX) * 0.3), bendY = startY;               // run flat, then sweep up to the heading
            d += ' Q' + at(bendX, bendY) + ' ' + at(endX, endY);
            var shaft = document.createElementNS(SVG, 'path');
            shaft.setAttribute('d', d);
            shaft.setAttribute('class', 'ink-arrow-shaft');
            var angle = Math.atan2(endY - bendY, endX - bendX);                                    // the head points along the curve's last stretch
            var tip = function (turn) { return at(endX - 12 * Math.cos(angle + turn), endY - 12 * Math.sin(angle + turn)); };
            var head = document.createElementNS(SVG, 'path');
            head.setAttribute('d', 'M' + tip(0.45) + ' L' + at(endX, endY) + ' L' + tip(-0.45));
            svg.append(shaft, head);
        }

        /* Every work tile in the section, in page order: Jared's hand-made ones and the GitHub repo
           tiles js/ink-repos.js placed among them by date. */
        collectTiles() {
            this.tiles = Array.prototype.slice.call(this.closest('section').querySelectorAll('[data-ink-tile]'));
            this.markupOrder = this.tiles.map(function (tile) { return tile.dataset.inkTile; });
        }

        /* Layer 2: the saved list (minus ids no longer in the grid), else Jared's. */
        currentList() {
            var saved = InkStore.session.get().list[this.id];
            var markupOrder = this.markupOrder;
            if (!saved) return this.jaredList.slice();
            return saved.filter(function (id) { return markupOrder.indexOf(id) !== -1; });
        }

        shorthand(id) {
            return this.tiles[this.markupOrder.indexOf(id)].dataset.shorthand;
        }

        save(list) {
            var id = this.id;
            var tiles = this.tiles, markupOrder = this.markupOrder;
            InkStore.session.update(function (state) {
                var next = InkStore.withList(state, id, list);
                list.forEach(function (tileId) {                 // a picked GitHub repo: keep its data, so its tile
                    var repo = tiles[markupOrder.indexOf(tileId)].inkRepo;   // can be rebuilt when GitHub is unreachable
                    if (repo) next = InkStore.withRepo(next, repo);
                });
                return next;
            });
            this.renderList();
        }

        /* 1. The list, rebuilt from layer 2 each time it changes. Names go in as textContent. */
        renderList() {
            var self = this;
            var items = this.currentList().map(function (id) {
                var item = document.createElement('li');
                item.dataset.project = id;
                var name = document.createElement('span');
                name.textContent = self.shorthand(id);
                var strike = document.createElement('button');
                strike.type = 'button';
                strike.className = 'ink-list-remove';
                strike.textContent = '\u00D7';                // a multiplication-sign "x"
                strike.setAttribute('aria-label', 'Remove ' + self.shorthand(id));
                strike.addEventListener('click', function () {
                    self.save(self.currentList().filter(function (other) { return other !== id; }));
                    var next = self.listElement.querySelector('.ink-list-remove');
                    (next || self.querySelector('.ink-plus')).focus();   // keep keyboard focus in the list
                });
                item.append(name, strike);
                return item;
            });
            this.listElement.replaceChildren.apply(this.listElement, items);
            if (this.placeSoon) this.placeSoon();             // the list's height changed: redraw the arrows
        }

        /* 2. The picker: one "Add work" window (js/ink-os.js frame, modal) shared by all three +s.
         *   - lists EVERY work item, newest first: Jared's hand-made projects and the GitHub repos
         *     (js/ink-repos.js), each with its name and a one-line description (the first line of
         *     its pop-up)
         *   - items already on the list stay in it, greyed with a check and "on the list", so the
         *     visitor sees the whole catalogue; they're aria-disabled (still focusable, so a screen
         *     reader hears why) and do nothing when picked
         *   - picking an available item adds it to the end of the list and closes the window;
         *     closing in any way returns focus to the + that opened it */
        buildMenu() {
            var self = this;
            var frame = window.InkOS.frame('Add work', { closeLabel: 'Cancel' });
            this.menu = frame.root;
            this.menu.classList.add('ink-work-picker');
            this.menuList = document.createElement('div');
            this.menuList.className = 'ink-work-items';
            this.menuList.setAttribute('role', 'group');
            this.menuList.setAttribute('aria-label', 'Work');
            frame.body.appendChild(this.menuList);
            var cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.textContent = 'Cancel';
            cancel.addEventListener('click', function () { self.menu.close(); });
            frame.footer.appendChild(cancel);
            this.menu.addEventListener('close', function () {
                if (!self.opener) return;
                self.opener.setAttribute('aria-expanded', 'false');
                if (!self.published) self.opener.focus();
            });
        }

        /* The first line of a tile's pop-up: its one-line description in the picker. */
        description(id) {
            var link = this.tiles[this.markupOrder.indexOf(id)].querySelector('a[href^="#"]');
            var first = link && document.querySelector(link.getAttribute('href') + ' .modal-body p');
            return first ? first.textContent.replace(/\s+/g, ' ').trim() : '';
        }

        openMenu(plus) {
            if (this.published) return;
            var self = this, list = this.currentList();
            var newestFirst = orderTiles(this.markupOrder, this.tiles.map(function (tile) {
                return { id: tile.dataset.inkTile, date: tile.dataset.date || '' };
            }));
            this.menuList.replaceChildren.apply(this.menuList, newestFirst.map(function (id) {
                var listed = list.indexOf(id) !== -1;
                var entry = document.createElement('button');
                entry.type = 'button';
                entry.className = listed ? 'ink-work-item is-listed' : 'ink-work-item';
                var name = document.createElement('strong');
                name.textContent = self.shorthand(id);
                var about = document.createElement('span');
                about.textContent = self.description(id);
                entry.append(name, about);
                if (listed) {
                    entry.setAttribute('aria-disabled', 'true');
                    var tag = document.createElement('em');
                    tag.textContent = '\u2713 on the list';
                    entry.appendChild(tag);
                } else {
                    entry.addEventListener('click', function () {
                        self.save(self.currentList().concat(id));   // added to the end of the list
                        self.menu.close();
                    });
                }
                return entry;
            }));
            this.opener = plus;
            plus.setAttribute('aria-expanded', 'true');
            this.menu.showModal();
            var first = this.menuList.querySelector('.ink-work-item:not(.is-listed)') || this.menuList.querySelector('button');
            if (first) first.focus();
        }

        closeMenu() {
            if (this.menu.open) this.menu.close();
        }

        /* 3. Show the listed projects' tiles, newest first, one after another. */
        publish(animate) {
            if (this.published) return Promise.resolve();
            this.published = true;
            this.closeMenu();
            // The list is gone once published (body.ink-published hides the ink), so the grid takes
            // its full width back: Bootstrap's own columns again.
            delete this.section.dataset.inkList;
            delete this.section.dataset.inkCols;
            var tiles = this.tiles, markupOrder = this.markupOrder;
            var shown = orderTiles(this.currentList(), tiles.map(function (tile) {
                return { id: tile.dataset.inkTile, date: tile.dataset.date || '' };
            }));
            return Promise.all(shown.map(function (id, index) {
                var tile = tiles[markupOrder.indexOf(id)];
                tile.hidden = false;
                if (animate) tile.style.opacity = '0';        // invisible until its turn in the stagger
                return new Promise(function (resolve) { setTimeout(resolve, animate ? index * STAGGER_MS : 0); })
                    .then(function () { return play(tile, [{ opacity: 0, transform: 'translateY(.75rem)' }, { opacity: 1, transform: 'none' }], 300, animate); })
                    .then(function () { tile.style.opacity = ''; });
            }));
        }
    }

    customElements.define('ink-grid', InkGridElement);
}());
