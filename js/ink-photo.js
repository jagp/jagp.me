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
 *   2. Open (or double-clicking a file) saves the pick; nothing on the page changes until Compile
 *   3. compile(animate) -> the X goes and the photo crossfades to the picked one */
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

        /* Layer 2: the picked photo's entry if it still exists, else Jared's default. */
        current() {
            var picked = InkStore.session.get().choice[this.id];
            var match = this.photos.filter(function (photo) { return photo.dataset.photo === picked; })[0];
            return match || this.photos.filter(function (photo) { return photo.hasAttribute('data-default'); })[0] || this.photos[0];
        }

        /* The window, built on first use and kept for later opens. It lives outside <ink-photo>
           (on <body>) so a click inside it never re-triggers the photo button. */
        buildDialog() {
            var self = this;
            var dialog = document.createElement('dialog');
            dialog.className = 'ink-picker';
            dialog.setAttribute('aria-labelledby', 'ink-picker-title');
            dialog.innerHTML =                            // static chrome only; every name below goes in via textContent
                '<div class="ink-picker-bar"><span id="ink-picker-title">Choose a photo</span>' +
                '<button type="button" class="ink-picker-close" aria-label="Cancel">&times;</button></div>' +
                '<div class="ink-picker-path">Pictures &rsaquo; Jared</div>' +
                '<div class="ink-picker-files" role="group" aria-label="Photos"></div>' +
                '<div class="ink-picker-foot"><span class="ink-picker-name"></span>' +
                '<button type="button" class="ink-picker-open">Open</button>' +
                '<button type="button" class="ink-picker-cancel">Cancel</button></div>';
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
            dialog.querySelector('.ink-picker-close').addEventListener('click', function () { dialog.close(); });
            dialog.addEventListener('close', function () { self.focus(); });   // focus back to the photo
            document.body.appendChild(dialog);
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
            if (this.compiled) return;
            if (!this.dialog) this.buildDialog();
            this.dialog.showModal();                     // modal: focus is trapped inside, Escape closes
            this.select(this.current().dataset.photo);
        }

        /* 2. Save the pick. The photo on the page stays as it is until Compile. */
        confirm() {
            var id = this.id, key = this.selected;
            InkStore.session.update(function (state) { return InkStore.withChoice(state, id, key); });
            this.dialog.close();
        }

        /* 3. Swap in the picked photo. */
        compile(animate) {
            if (this.compiled) return Promise.resolve();
            this.compiled = true;
            var self = this, photo = this.current();
            this.removeAttribute('role');
            this.removeAttribute('tabindex');
            this.removeAttribute('aria-label');
            return play(this.image, [{ opacity: 1 }, { opacity: 0 }], 200, animate).then(function () {
                self.image.src = photo.dataset.src;
                self.image.alt = 'Jared Parmenter';
                self.classList.add('ink-photo-compiled');    // css/ink-editor.css drops the red X
                return play(self.image, [{ opacity: 0 }, { opacity: 1 }], 250, animate);
            });
        }
    }

    customElements.define('ink-photo', InkPhotoElement);
}());
