/* <ink-photo>: the 2014 headshot under a red X, and a "choose a file" window of Jared's photos.
 *
 * Spec: docs/superpowers/specs/2026-11-22-revisions-editor-design.md ("Headshot").
 * Markup (index.html intro), which is also what visitors without JS see:
 *     <ink-photo id="headshot">
 *         <img class="ink-original" src="img/headshot-square.png" alt="...">    layer 1: the 2014 photo
 *         <template>
 *             <button data-photo="professional" data-src="..." data-filename="jared-professional.jpg" data-default></button>
 *             ...one per "version of himself" Jared might use
 *         </template>
 *     </ink-photo>
 * The red X is drawn by css/ink-editor.css. Layer 2 is the picked photo (store choice.headshot),
 * else the data-default one.
 *
 * What it does:
 *   1. the photo is a button; activating it opens a modal <dialog> styled as a generic
 *      "choose a file" window: title bar, folder path, thumbnails with file names, Open / Cancel
 *   2. Open (or double-clicking a file) saves the pick, and the picked photo is taped over the
 *      old one like a print on a marked-up draft: askew, the 2014 photo and its X peeking out
 *      (renderPrint; also on load, for a pick saved earlier)
 *   3. publish(animate) -> the X and the print go and the photo crossfades to the picked one */
(function () {
    'use strict';

    var InkStore = window.InkStore;
    var play = window.InkEdit.play;                      // js/ink-edit.js: run an animation, resolve when done

    class InkPhotoElement extends HTMLElement {
        connectedCallback() {
            if (this.ready) return;
            this.ready = true;
            this.image = this.querySelector(':scope > img.ink-original');
            this.photos = Array.prototype.slice.call(this.querySelector(':scope > template').content.querySelectorAll('button[data-photo]'));
            this.drawX();
            this.renderPrint(false);                      // a pick saved on an earlier visit is taped on already

            // 1. The photo is the way in.
            this.tabIndex = 0;
            this.setAttribute('role', 'button');
            this.setAttribute('aria-haspopup', 'dialog');
            this.setAttribute('aria-label', 'Choose a different photo');
            this.addEventListener('click', this.open.bind(this));
            this.addEventListener('keydown', function (event) {
                if (event.target === this && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); this.open(); }
            }.bind(this));
        }

        /* The red X over the 2014 photo: two wavering pen strokes, corner to corner.
         *   1. a 100 x 100 SVG stretched over the photo (css/ink-editor.css .ink-photo-x)
         *   2. each stroke is a horizontal wobble (js/ink-squiggle.js) 142 long (the diagonal),
         *      centred, then rotated onto one diagonal: +45deg and -45deg (a hair off, by hand)
         *   3. the stroke keeps its pen width however the SVG is scaled (non-scaling-stroke) */
        drawX() {
            var SVG = 'http://www.w3.org/2000/svg', Squiggle = window.InkSquiggle;
            var svg = document.createElementNS(SVG, 'svg');
            svg.setAttribute('class', 'ink-photo-x');
            svg.setAttribute('viewBox', '0 0 100 100');
            svg.setAttribute('preserveAspectRatio', 'none');
            svg.setAttribute('aria-hidden', 'true');
            svg.setAttribute('focusable', 'false');
            [43, -41].forEach(function (angle, index) {
                var path = document.createElementNS(SVG, 'path');
                path.setAttribute('d', Squiggle.squigglePath(142, 10, Squiggle.hashSeed('headshot:' + index), 'wobble'));
                path.setAttribute('transform', 'translate(50 50) rotate(' + angle + ') translate(-71 -5)');
                path.setAttribute('vector-effect', 'non-scaling-stroke');
                svg.appendChild(path);
            });
            this.appendChild(svg);
        }

        /* 2. The picked photo as a print taped over the 2014 one (css/ink-editor.css places it askew,
           the tape is its ::before/::after). Nothing until the visitor has picked: before that the
           X and the "new picture" note say there is something to do. animate: drop it on (a pick
           just made), not on load. */
        renderPrint(animate) {
            if (!InkStore.session.get().choice[this.id]) return;
            var photo = this.current();
            if (!this.print) {
                this.print = document.createElement('span');
                this.print.className = 'ink-photo-print';
                this.print.setAttribute('aria-hidden', 'true');   // decoration; the label below says what was picked
                this.print.appendChild(document.createElement('img'));
                this.appendChild(this.print);
            }
            var image = this.print.firstChild;
            image.src = photo.dataset.src;
            image.alt = '';
            this.classList.add('ink-photo-taped');            // css/ink-editor.css: the note's job is done, it goes
            this.setAttribute('aria-label', 'Choose a different photo (picked: ' + photo.dataset.filename + ')');
            if (animate) this.dropPrint();
        }

        /* The print landing on the page: it fades in from a little above, as if set down. Also
           js/ink-reveal.js mark(), when a pick saved earlier is revealed. Resolves when it lands. */
        dropPrint() {
            return play(this.print, [{ opacity: 0, transform: 'scale(1.15)' }, { opacity: 1, transform: 'none' }], 260,
                !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        }

        /* Layer 2: the picked photo's entry if it still exists, else Jared's default. */
        current() {
            var picked = InkStore.session.get().choice[this.id];
            var match = this.photos.filter(function (photo) { return photo.dataset.photo === picked; })[0];
            return match || this.photos.filter(function (photo) { return photo.hasAttribute('data-default'); })[0] || this.photos[0];
        }

        /* The window, built on first use and kept for later opens: the shared OS frame
           (js/ink-os.js frame(), on <body>, so a click inside never re-triggers the photo button)
           filled with a folder path, the photo thumbnails, and a file-name + Open / Cancel footer. */
        buildDialog() {
            var self = this;
            var frame = window.InkOS.frame('Choose a photo', { closeLabel: 'Cancel' });
            var dialog = frame.root;
            dialog.classList.add('ink-picker');
            frame.body.innerHTML =                     // static chrome only; every name below goes in via textContent
                '<div class="ink-picker-path">Pictures &rsaquo; Jared</div>' +
                '<div class="ink-picker-files" role="group" aria-label="Photos"></div>';
            frame.footer.innerHTML =
                '<span class="ink-picker-name"></span>' +
                '<button type="button" class="ink-picker-open ink-window-default">Open</button>' +
                '<button type="button" class="ink-picker-cancel">Cancel</button>';
            var files = dialog.querySelector('.ink-picker-files');
            this.fileButtons = this.photos.map(function (photo) {
                var file = document.createElement('button');
                file.type = 'button';
                file.className = 'ink-picker-file';
                file.dataset.photo = photo.dataset.photo;
                var thumb = document.createElement('img');
                thumb.src = photo.dataset.src;
                thumb.alt = '';
                var name = document.createElement('span');
                name.textContent = photo.dataset.filename;
                file.append(thumb, name);
                file.addEventListener('click', function () { self.select(photo.dataset.photo); });
                file.addEventListener('dblclick', function () { self.select(photo.dataset.photo); self.confirm(); });
                files.appendChild(file);
                return file;
            });
            dialog.querySelector('.ink-picker-open').addEventListener('click', this.confirm.bind(this));
            dialog.querySelector('.ink-picker-cancel').addEventListener('click', function () { dialog.close(); });
            dialog.addEventListener('close', function () { self.focus(); });   // focus back to the photo
            this.dialog = dialog;
        }

        /* Highlight one file and show its name in the footer, like a real file picker. */
        select(key) {
            this.selected = key;
            var self = this;
            this.fileButtons.forEach(function (file) { file.setAttribute('aria-pressed', String(file.dataset.photo === key)); });
            var photo = this.photos.filter(function (entry) { return entry.dataset.photo === key; })[0];
            this.dialog.querySelector('.ink-picker-name').textContent = photo ? photo.dataset.filename : '';
            this.fileButtons.filter(function (file) { return file.dataset.photo === self.selected; })[0].focus();
        }

        open() {
            if (this.published) return;
            if (!this.dialog) this.buildDialog();
            this.dialog.showModal();                     // modal: focus is trapped inside, Escape closes
            this.select(this.current().dataset.photo);
        }

        /* 2. Save the pick and tape it on. */
        confirm() {
            var id = this.id, key = this.selected;
            InkStore.session.update(function (state) { return InkStore.withChoice(state, id, key); });
            this.dialog.close();
            this.renderPrint(true);
        }

        /* 3. Swap in the picked photo. */
        publish(animate) {
            if (this.published) return Promise.resolve();
            this.published = true;
            var self = this, photo = this.current();
            this.removeAttribute('role');
            this.removeAttribute('tabindex');
            this.removeAttribute('aria-label');
            var fading = this.print ? [this.image, this.print] : [this.image];      // the print goes with the old photo
            return Promise.all(fading.map(function (layer) { return play(layer, [{ opacity: 1 }, { opacity: 0 }], 200, animate); })).then(function () {
                if (self.print) self.print.remove();
                // The finished photo, drawn by the renderer the 2026 page is built with (js/ink-final.js).
                var finished = window.InkFinal.toNodes(window.InkFinal.finalPhoto({ src: photo.dataset.src }))[0];
                self.image.replaceWith(finished);
                self.image = finished;
                self.classList.add('ink-photo-published');    // css/ink-editor.css drops the red X
                return play(self.image, [{ opacity: 0 }, { opacity: 1 }], 250, animate);
            });
        }
    }

    customElements.define('ink-photo', InkPhotoElement);
}());
