/* <ink-social>: the social row, with Jared's closed accounts and a red + to add links
 * (spec batch 3, section 13).
 *
 * Markup (index.html, the black #contact banner), which is also what visitors without JS see:
 *     <ink-social id="social">
 *         <div class="btn-group btn-group-justified social-row">
 *             <del class="social-link ink-strike ink-strike-box" data-network="twitter"
 *                  data-disabled-reason="...">...</del>              Jared's edit: Twitter struck out
 *             <a class="social-link" href="https://github.com/jagp">...</a>   still live
 *             <ins class="social-link ink-insert-icon" data-network="facebook"
 *                  data-disabled-reason="...">...</ins>               Jared's edit: closed accounts to add
 *             <button class="ink-plus ink-social-plus ink-note">+</button>    the visitor's way in
 *         </div>
 *     </ink-social>
 * The visitor's links (store `social`, js/ink-store.js) are drawn in red ink before the +.
 *
 * What it does:
 *   1. the + opens an "Add a link" window (js/ink-os.js frame): a grid of network icons, a URL
 *      field, and a "Display disabled" checkbox with a "Reason:" box beside it
 *   2. Add checks the URL (http/https only, via js/ink-store.js validSocialUrl; none needed when
 *      shown disabled), saves, and draws the new icon in red ink with a remove "x"
 *   3. publish(animate) -> every icon becomes a plain one: struck and pending-disabled ones turn
 *      into greyed icons whose reason shows on hover / focus; the visitor's live links become links
 * Under Node (test/ink-social.test.js) only the icon library and iconSvg are exported. */
(function () {
    'use strict';

    /* The icon library: a letter mark in a rounded square (Instagram and the generic link draw
       their own shapes). Visitors pick from these; Jared's four closed accounts use them too. */
    var SOCIAL_LIBRARY = [
        { id: 'mastodon', label: 'Mastodon', mark: 'M' },
        { id: 'bluesky', label: 'Bluesky', mark: 'B' },
        { id: 'threads', label: 'Threads', mark: '@' },
        { id: 'youtube', label: 'YouTube', mark: 'play' },
        { id: 'tiktok', label: 'TikTok', mark: '\u266A' },
        { id: 'twitch', label: 'Twitch', mark: 'Tw' },
        { id: 'discord', label: 'Discord', mark: 'D' },
        { id: 'reddit', label: 'Reddit', mark: 'r' },
        { id: 'medium', label: 'Medium', mark: 'Me' },
        { id: 'substack', label: 'Substack', mark: 'S' },
        { id: 'dribbble', label: 'Dribbble', mark: 'Dr' },
        { id: 'behance', label: 'Behance', mark: 'Be' },
        { id: 'facebook', label: 'Facebook', mark: 'f' },
        { id: 'tumblr', label: 'Tumblr', mark: 't' },
        { id: 'klout', label: 'Klout', mark: 'K' },
        { id: 'instagram', label: 'Instagram', mark: 'camera' },
        { id: 'link', label: 'Other link', mark: 'link' },
    ];

    function libraryIcon(id) {
        return SOCIAL_LIBRARY.filter(function (icon) { return icon.id === id; })[0] ||
            SOCIAL_LIBRARY.filter(function (icon) { return icon.id === 'link'; })[0];
    }

    /* An icon's SVG markup (library data only, never visitor text): a 32 x 32 rounded square in
       currentColor with the network's mark inside. */
    function iconSvg(id) {
        var mark = libraryIcon(id).mark;
        var inside =
            mark === 'camera' ? '<circle cx="16" cy="16" r="5.5" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="22.5" cy="9.5" r="1.6" fill="currentColor"/>' :
            mark === 'play' ? '<path d="M13 10.5v11l9-5.5z" fill="currentColor"/>' :
            mark === 'link' ? '<path d="M12 20l8-8M14 12h6v6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' :
            '<text x="16" y="' + (mark.length > 1 ? 20.5 : 22) + '" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="' +
                (mark.length > 1 ? 12 : 16) + '" fill="currentColor">' + mark + '</text>';
        return '<svg class="social-svg" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
            '<rect x="3" y="3" width="26" height="26" rx="7" fill="none" stroke="currentColor" stroke-width="2.5"/>' + inside + '</svg>';
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = { SOCIAL_LIBRARY: SOCIAL_LIBRARY, iconSvg: iconSvg };   // Node: pure pieces only
        return;
    }

    var InkStore = window.InkStore;
    var play = window.InkEdit.play;                       // js/ink-edit.js: run an animation, resolve when done

    function el(tag, className, text) {
        var element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    /* A screen-reader label inside an icon (the icon itself is aria-hidden). */
    function label(text) { return el('span', 'sr-only', text); }

    /* A finished, disabled icon: greyed, focusable so keyboards can reach its reason, which shows
       on hover / focus (css/ink-editor.css [data-disabled-reason]). */
    function disabledIcon(iconMarkup, name, reason) {
        var icon = el('span', 'social-link is-disabled');
        icon.tabIndex = 0;
        icon.dataset.disabledReason = reason;
        icon.setAttribute('aria-disabled', 'true');           // announced as unavailable, though it can take focus
        icon.innerHTML = iconMarkup;                      // library SVG or the 2014 font glyph: never visitor text
        icon.appendChild(label(name + ' (' + reason + ')'));
        return icon;
    }

    class InkSocialElement extends HTMLElement {
        connectedCallback() {
            if (this.ready) return;
            this.ready = true;
            this.row = this.querySelector('.social-row');
            this.plus = this.querySelector('.ink-social-plus');
            this.plus.setAttribute('aria-haspopup', 'dialog');
            this.plus.addEventListener('click', this.openPicker.bind(this));
            this.renderPending();
        }

        links() { return InkStore.session.get().social; }

        /* 2. The visitor's links, in red ink before the +, each with a remove "x". */
        renderPending() {
            var self = this;
            Array.prototype.forEach.call(this.row.querySelectorAll('.is-visitor'), function (item) { item.remove(); });
            this.links().forEach(function (link, index) {
                var icon = libraryIcon(link.icon);
                var item = el('ins', 'social-link ink-insert-icon is-visitor');
                if (link.disabled) item.dataset.disabledReason = link.reason || 'Disabled';
                item.innerHTML = iconSvg(icon.id);
                var written = el('span', 'ink-icon-label', icon.label.toLowerCase());   // in the draft, the word shows, not the icon (css/ink-editor.css)
                written.setAttribute('aria-hidden', 'true');
                item.appendChild(written);
                item.appendChild(label(icon.label + (link.disabled ? ' (disabled)' : ': ' + link.url)));
                var remove = el('button', 'ink-list-remove ink-note', '\u00D7');
                remove.type = 'button';
                remove.setAttribute('aria-label', 'Remove ' + icon.label);
                remove.addEventListener('click', function () {
                    var next = self.links().slice();
                    next.splice(index, 1);
                    InkStore.session.update(function (state) { return InkStore.withSocial(state, next); });
                    self.renderPending();
                    self.plus.focus();
                });
                item.appendChild(remove);
                self.row.insertBefore(item, self.plus);
            });
        }

        /* 1. The "Add a link" window, built on first use. */
        buildPicker() {
            var self = this;
            var frame = window.InkOS.frame('Add a link', { closeLabel: 'Cancel' });
            this.picker = frame.root;
            this.picker.classList.add('ink-social-picker');
            var form = el('form', 'ink-social-form');
            form.noValidate = true;

            var icons = el('div', 'ink-social-icons');
            icons.setAttribute('role', 'radiogroup');
            icons.setAttribute('aria-label', 'Network');
            this.iconButtons = SOCIAL_LIBRARY.map(function (icon) {
                var button = el('button', 'ink-social-icon');
                button.type = 'button';
                button.setAttribute('role', 'radio');
                button.dataset.icon = icon.id;
                button.innerHTML = iconSvg(icon.id);
                button.appendChild(el('span', '', icon.label));
                button.addEventListener('click', function () { self.chooseIcon(icon.id); });
                icons.appendChild(button);
                return button;
            });

            var urlLabel = el('label', 'ink-social-field');
            urlLabel.appendChild(el('span', '', 'URL'));
            this.urlInput = el('input');
            this.urlInput.type = 'url';
            this.urlInput.placeholder = 'https://';
            urlLabel.appendChild(this.urlInput);

            var disabledRow = el('div', 'ink-social-disabled');
            var checkLabel = el('label');
            this.disabledBox = el('input');
            this.disabledBox.type = 'checkbox';
            checkLabel.append(this.disabledBox, document.createTextNode(' Display disabled'));
            this.reasonInput = el('input');
            this.reasonInput.type = 'text';
            this.reasonInput.placeholder = 'Reason:';
            this.reasonInput.maxLength = InkStore.REASON_LIMIT;
            this.reasonInput.disabled = true;               // its space is always kept; usable once checked
            this.reasonInput.setAttribute('aria-label', 'Reason');
            this.disabledBox.addEventListener('change', function () { self.reasonInput.disabled = !self.disabledBox.checked; });
            disabledRow.append(checkLabel, this.reasonInput);

            this.error = el('p', 'ink-social-error');
            this.error.setAttribute('aria-live', 'polite');
            form.append(icons, urlLabel, disabledRow, this.error);
            frame.body.appendChild(form);

            var add = el('button', 'ink-window-default', 'Add');
            add.type = 'submit';
            add.setAttribute('form', 'ink-social-form');
            form.id = 'ink-social-form';
            var cancel = el('button', '', 'Cancel');
            cancel.type = 'button';
            cancel.addEventListener('click', function () { self.picker.close(); });
            frame.footer.append(add, cancel);
            form.addEventListener('submit', function (event) { event.preventDefault(); self.addLink(); });
            this.picker.addEventListener('close', function () { if (!self.published) self.plus.focus(); });
        }

        chooseIcon(id) {
            this.icon = id;
            this.iconButtons.forEach(function (button) { button.setAttribute('aria-checked', String(button.dataset.icon === id)); });
        }

        openPicker() {
            if (this.published) return;
            if (!this.picker) this.buildPicker();
            this.chooseIcon('link');
            this.urlInput.value = '';
            this.disabledBox.checked = false;
            this.reasonInput.value = '';
            this.reasonInput.disabled = true;
            this.error.textContent = '';
            this.picker.showModal();
            this.iconButtons.filter(function (button) { return button.getAttribute('aria-checked') === 'true'; })[0].focus();
        }

        /* 2. Check, save, draw. A disabled link needs no URL, but one that's given must be valid. */
        addLink() {
            var disabled = this.disabledBox.checked;
            var typed = this.urlInput.value.trim();
            var url = typed ? InkStore.validSocialUrl(typed) : '';
            if (url === null || (!disabled && !url)) {
                this.error.textContent = 'Enter a link starting with https:// or http://';
                this.urlInput.focus();
                return;
            }
            var link = { icon: this.icon, url: url, disabled: disabled, reason: disabled ? this.reasonInput.value.trim() : '' };
            var next = this.links().concat(link);
            InkStore.session.update(function (state) { return InkStore.withSocial(state, next); });
            this.renderPending();
            this.picker.close();
        }

        /* 3. Every icon becomes its finished self. */
        publish(animate) {
            if (this.published) return Promise.resolve();
            this.published = true;
            if (this.picker && this.picker.open) this.picker.close();
            var row = this.row;
            var changing = Array.prototype.slice.call(row.querySelectorAll('del.social-link, ins.social-link'));
            // Match each visitor icon to its saved link NOW, by position, before any is replaced
            // (replacing them one by one would shift the positions of the rest).
            var visitorItems = Array.prototype.slice.call(row.querySelectorAll('.is-visitor'));
            var savedLinks = InkStore.session.get().social;
            return Promise.all(changing.map(function (item) {
                return play(item, [{ opacity: 1 }, { opacity: 0 }], 200, animate);
            })).then(function () {
                var finished = changing.map(function (item) {
                    var visitorIndex = visitorItems.indexOf(item);
                    var link = visitorIndex === -1 ? null : savedLinks[visitorIndex];
                    var glyph = item.querySelector('svg, [class^="icon-"]');
                    var name = (item.querySelector('.sr-only') || {}).textContent || '';
                    var replacement;
                    if (link && !link.disabled) {                        // a visitor's live link
                        replacement = el('a', 'social-link');
                        replacement.href = link.url;
                        replacement.target = '_blank';
                        replacement.rel = 'noopener nofollow';
                        replacement.innerHTML = iconSvg(link.icon);
                        replacement.appendChild(label(libraryIcon(link.icon).label));
                    } else {
                        var reason = link ? (link.reason || 'Disabled') : item.dataset.disabledReason;
                        replacement = disabledIcon(glyph ? glyph.outerHTML : iconSvg('link'), name.replace(/ \(.*$/, ''), reason);
                    }
                    item.replaceWith(replacement);
                    return replacement;
                });
                return Promise.all(finished.map(function (item) {
                    return play(item, [{ opacity: 0 }, { opacity: 1 }], 250, animate);
                }));
            });
        }
    }

    customElements.define('ink-social', InkSocialElement);
}());
