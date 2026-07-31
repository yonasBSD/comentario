import { Wrap } from './element-wrap';

describe('Wrap', () => {

    /** Wrapper around a fresh div element. */
    const div = () => Wrap.new('div');

    /** Wrapper without an underlying element. */
    const empty = () => new Wrap<HTMLDivElement>();

    describe('new', () => {

        it('creates a wrapper around a new element', () => {
            const w = Wrap.new('a');
            expect(w.ok).toBe(true);
            expect(w.element).toBeInstanceOf(HTMLAnchorElement);
            expect(w.element.tagName).toBe('A');
        });

        it('creates a detached element', () => {
            expect(Wrap.new('div').element.parentNode).toBeNull();
        });
    });

    describe('newSvg', () => {

        it('creates a wrapper around a new SVG element', () => {
            const el = Wrap.newSvg().element;
            expect(el.tagName).toBe('svg');
            expect(el.namespaceURI).toBe('http://www.w3.org/2000/svg');
        });
    });

    describe('byId', () => {

        afterEach(() => document.body.innerHTML = '');

        it('finds an existing element by its prefixed ID', () => {
            const el = document.createElement('span');
            el.id = 'comentario-foo';
            document.body.appendChild(el);

            const w = Wrap.byId('foo');
            expect(w.ok).toBe(true);
            expect(w.element).toBe(el);
        });

        it('returns an empty wrapper for a nonexistent element', () => {
            expect(Wrap.byId('foo').ok).toBe(false);
        });

        it('does not find an element whose ID lacks the prefix', () => {
            const el = document.createElement('span');
            el.id = 'foo';
            document.body.appendChild(el);
            expect(Wrap.byId('foo').ok).toBe(false);
        });
    });

    describe('element', () => {

        it('returns the underlying element', () => {
            const el = document.createElement('p');
            expect(new Wrap(el).element).toBe(el);
        });

        it('throws when there is no underlying element', () => {
            expect(() => empty().element).toThrow('No underlying HTML element in the Wrap');
        });
    });

    describe('ok', () => {

        it('returns true when there is an underlying element', () => {
            expect(div().ok).toBe(true);
        });

        it('returns false when there is no underlying element', () => {
            expect(empty().ok).toBe(false);
        });

        it('returns false after the element has been removed', () => {
            expect(div().remove().ok).toBe(false);
        });
    });

    describe('hasChildren', () => {

        it('returns false for an empty element', () => {
            expect(div().hasChildren).toBe(false);
        });

        it('returns true for an element with a child element', () => {
            expect(div().append(div()).hasChildren).toBe(true);
        });

        it('returns true for an element with a text node', () => {
            expect(div().html('Text').hasChildren).toBe(true);
        });

        it('returns false when there is no underlying element', () => {
            expect(empty().hasChildren).toBe(false);
        });
    });

    describe('val', () => {

        it('returns the value of an input element', () => {
            expect(Wrap.new('input').value('Boo').val).toBe('Boo');
        });

        it('returns an empty string for a value-less input element', () => {
            expect(Wrap.new('input').val).toBe('');
        });

        it('returns undefined for an element having no value', () => {
            expect(div().val).toBeUndefined();
        });

        it('returns undefined when there is no underlying element', () => {
            expect(empty().val).toBeUndefined();
        });
    });

    describe('isChecked', () => {

        it('returns the checked state of a checkbox', () => {
            const w = Wrap.new('input').attr({type: 'checkbox'});
            expect(w.isChecked).toBe(false);
            expect(w.checked(true).isChecked).toBe(true);
        });

        it('returns false for an element having no checked property', () => {
            expect(div().isChecked).toBe(false);
        });

        it('returns false when there is no underlying element', () => {
            expect(empty().isChecked).toBe(false);
        });
    });

    describe('attr', () => {

        it('sets the given attributes', () => {
            const el = div().attr({'data-a': 'x', 'data-b': 'y'}).element;
            expect(el.getAttribute('data-a')).toBe('x');
            expect(el.getAttribute('data-b')).toBe('y');
        });

        it('stringifies boolean values', () => {
            const el = div().attr({'data-t': true, 'data-f': false}).element;
            expect(el.getAttribute('data-t')).toBe('true');
            expect(el.getAttribute('data-f')).toBe('false');
        });

        it('removes attributes with a null or undefined value', () => {
            const w = div().attr({'data-a': 'x', 'data-b': 'y'});
            w.attr({'data-a': null, 'data-b': undefined});
            expect(w.element.hasAttribute('data-a')).toBe(false);
            expect(w.element.hasAttribute('data-b')).toBe(false);
        });

        it('ignores a falsy value object', () => {
            const w = div().attr({'data-a': 'x'});
            expect(w.attr(false).attr(null).attr(undefined).element.getAttribute('data-a')).toBe('x');
        });

        it('returns the wrapper itself', () => {
            const w = div();
            expect(w.attr({a: 'b'})).toBe(w);
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(() => w.attr({a: 'b'})).not.toThrow();
            expect(w.attr({a: 'b'})).toBe(w);
        });
    });

    describe('id', () => {

        it('sets a prefixed ID', () => {
            expect(div().id('foo').element.id).toBe('comentario-foo');
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.id('foo')).toBe(w);
        });
    });

    describe('inner', () => {

        // NB: jsdom doesn't implement innerText, so it can only be verified as a plain property here

        it('sets the innerText of the element', () => {
            expect((div().inner('New').element as any).innerText).toBe('New');
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.inner('New')).toBe(w);
        });

        it('does nothing for a non-HTML element', () => {
            expect((Wrap.newSvg().inner('New').element as any).innerText).toBeUndefined();
        });
    });

    describe('value', () => {

        it('sets the value of an input element', () => {
            expect(Wrap.new('input').value('Boo').element.value).toBe('Boo');
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.value('Boo')).toBe(w);
        });
    });

    describe('html', () => {

        it('sets the inner HTML of the element', () => {
            const w = div().html('<b>Bold</b>');
            expect(w.element.querySelector('b')!.textContent).toBe('Bold');
        });

        it('replaces the previous content', () => {
            expect(div().html('<b>Bold</b>').html('Plain').element.innerHTML).toBe('Plain');
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.html('<b>Bold</b>')).toBe(w);
        });
    });

    describe('style', () => {

        it('sets the style attribute', () => {
            expect(div().style('color: red;').element.getAttribute('style')).toBe('color: red;');
        });
    });

    describe('prepend', () => {

        it('inserts the children before the existing content', () => {
            const parent = div().append(Wrap.new('i'));
            parent.prepend(Wrap.new('b'), Wrap.new('u'));
            expect([...parent.element.children].map(c => c.tagName)).toEqual(['B', 'U', 'I']);
        });

        it('skips empty wrappers', () => {
            const parent = div().prepend(empty(), Wrap.new('b'), empty());
            expect([...parent.element.children].map(c => c.tagName)).toEqual(['B']);
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.prepend(Wrap.new('b'))).toBe(w);
        });
    });

    describe('appendTo', () => {

        it('appends the element to the given parent', () => {
            const parent = div();
            const child = Wrap.new('b').appendTo(parent);
            expect(child.element.parentNode).toBe(parent.element);
        });

        it('appends the element as the last child', () => {
            const parent = div().append(Wrap.new('i'));
            Wrap.new('b').appendTo(parent);
            expect([...parent.element.children].map(c => c.tagName)).toEqual(['I', 'B']);
        });

        it('does nothing when the parent is empty', () => {
            const child = Wrap.new('b');
            expect(child.appendTo(empty()).element.parentNode).toBeNull();
        });

        it('does nothing when there is no underlying element', () => {
            const parent = div();
            empty().appendTo(parent);
            expect(parent.hasChildren).toBe(false);
        });
    });

    describe('append', () => {

        it('appends the children in the given order', () => {
            const parent = div().append(Wrap.new('b'), Wrap.new('u'));
            expect([...parent.element.children].map(c => c.tagName)).toEqual(['B', 'U']);
        });

        it('skips falsy and empty children', () => {
            const parent = div().append(false, null, undefined, empty(), Wrap.new('b'));
            expect([...parent.element.children].map(c => c.tagName)).toEqual(['B']);
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.append(Wrap.new('b'))).toBe(w);
        });
    });

    describe('remove', () => {

        it('detaches the element from its parent and clears the wrapper', () => {
            const parent = div();
            const child = Wrap.new('b').appendTo(parent);
            const el = child.element;

            child.remove();
            expect(child.ok).toBe(false);
            expect(el.parentNode).toBeNull();
            expect(parent.hasChildren).toBe(false);
        });

        it('clears the wrapper of a detached element', () => {
            expect(div().remove().ok).toBe(false);
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.remove()).toBe(w);
        });
    });

    describe('classes', () => {

        it('adds prefixed classes', () => {
            expect([...div().classes('a', 'b').element.classList]).toEqual(['comentario-a', 'comentario-b']);
        });

        it('ignores falsy classes', () => {
            expect([...div().classes(false, null, undefined, '', 'a').element.classList]).toEqual(['comentario-a']);
        });

        it('adds no duplicates', () => {
            expect([...div().classes('a').classes('a').element.classList]).toEqual(['comentario-a']);
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.classes('a')).toBe(w);
        });
    });

    describe('noClasses', () => {

        it('removes prefixed classes', () => {
            const w = div().classes('a', 'b', 'c').noClasses('a', 'c');
            expect([...w.element.classList]).toEqual(['comentario-b']);
        });

        it('ignores classes not present', () => {
            expect([...div().classes('a').noClasses('b').element.classList]).toEqual(['comentario-a']);
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.noClasses('a')).toBe(w);
        });
    });

    describe('setClasses', () => {

        it('adds the classes when add is true', () => {
            expect(div().setClasses(true, 'a').hasClass('a')).toBe(true);
        });

        it('removes the classes when add is false', () => {
            expect(div().classes('a').setClasses(false, 'a').hasClass('a')).toBe(false);
        });
    });

    describe('click', () => {

        it('binds a click handler receiving the wrapper and the event', () => {
            const handler = jest.fn();
            const w = div().click(handler);
            const e = new MouseEvent('click');
            w.element.dispatchEvent(e);
            expect(handler).toHaveBeenCalledWith(w, e);
        });

        it('binds a handler that fires on every click', () => {
            const handler = jest.fn();
            const w = div().click(handler);
            w.element.click();
            w.element.click();
            expect(handler).toHaveBeenCalledTimes(2);
        });

        it('ignores an undefined handler', () => {
            const w = div();
            expect(() => w.click().element.click()).not.toThrow();
        });
    });

    describe('keydown', () => {

        it('binds a keydown handler', () => {
            const handler = jest.fn();
            const w = div().keydown(handler);
            const e = new KeyboardEvent('keydown', {key: 'Escape'});
            w.element.dispatchEvent(e);
            expect(handler).toHaveBeenCalledWith(w, e);
        });
    });

    describe('animated', () => {

        it('binds a handler to both animation end and cancel events', () => {
            const handler = jest.fn();
            const w = div().animated(handler);

            w.element.dispatchEvent(new Event('animationend'));
            expect(handler).toHaveBeenCalledTimes(1);

            w.element.dispatchEvent(new Event('animationcancel'));
            expect(handler).toHaveBeenCalledTimes(2);
        });
    });

    describe('on', () => {

        it('binds a handler to the given event type', () => {
            const handler = jest.fn();
            const w = div().on('focus', handler);
            const e = new Event('focus');
            w.element.dispatchEvent(e);
            expect(handler).toHaveBeenCalledWith(w, e);
        });

        it('invokes the handler only once when once is true', () => {
            const handler = jest.fn();
            const w = div().on('click', handler, true);
            w.element.click();
            w.element.click();
            expect(handler).toHaveBeenCalledTimes(1);
        });

        it('ignores a non-function handler', () => {
            const w = div();
            expect(w.on('click', undefined)).toBe(w);
            expect(w.on('click', 'nope' as any)).toBe(w);
            expect(() => w.element.click()).not.toThrow();
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.on('click', jest.fn())).toBe(w);
        });
    });

    describe('checked', () => {

        it('sets the checked property', () => {
            const w = Wrap.new('input').attr({type: 'checkbox'});
            expect(w.checked(true).element.checked).toBe(true);
            expect(w.checked(false).element.checked).toBe(false);
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.checked(true)).toBe(w);
        });
    });

    describe('disabled', () => {

        it('adds the disabled attribute when true', () => {
            expect(Wrap.new('button').disabled(true).element.getAttribute('disabled')).toBe('');
        });

        it('removes the disabled attribute when falsy', () => {
            [false, null, undefined].forEach(b => {
                const el = Wrap.new('button').disabled(true).disabled(b).element;
                expect(el.hasAttribute('disabled')).toBe(false);
            });
        });
    });

    describe('focus', () => {

        it('focuses the element', () => {
            const w = Wrap.new('input').appendTo(new Wrap(document.body));
            try {
                expect(w.focus().element).toBe(document.activeElement);
            } finally {
                w.remove();
            }
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.focus()).toBe(w);
        });
    });

    describe('scrollTo', () => {

        /** Wrapper whose element reports the given vertical bounds and records scrollIntoView calls. */
        const positioned = (top: number, bottom: number) => {
            const w = div();
            w.element.getBoundingClientRect = () => ({top, bottom} as DOMRect);
            w.element.scrollIntoView = jest.fn();
            return w;
        };

        beforeEach(() => jest.useFakeTimers());
        afterEach(() => jest.useRealTimers());

        it('scrolls to an element out of view', () => {
            const w = positioned(-100, -50);
            w.scrollTo();

            // Nothing happens until the timer fires
            expect(w.element.scrollIntoView).not.toHaveBeenCalled();

            jest.runAllTimers();
            expect(w.element.scrollIntoView)
                .toHaveBeenCalledWith({block: 'nearest', inline: 'nearest', behavior: 'smooth'});
        });

        it('scrolls to an element sticking out below the viewport', () => {
            const w = positioned(window.innerHeight - 10, window.innerHeight + 10);
            w.scrollTo();
            jest.runAllTimers();
            expect(w.element.scrollIntoView).toHaveBeenCalled();
        });

        it('does not scroll to a fully visible element', () => {
            const w = positioned(0, window.innerHeight);
            w.scrollTo();
            jest.runAllTimers();
            expect(w.element.scrollIntoView).not.toHaveBeenCalled();
        });

        it('does not scroll to an element removed in the meantime', () => {
            const w = positioned(-100, -50);
            const el = w.element;
            w.scrollTo();
            w.remove();
            jest.runAllTimers();
            expect(el.scrollIntoView).not.toHaveBeenCalled();
        });

        it('does nothing when there is no underlying element', () => {
            const w = empty();
            expect(w.scrollTo()).toBe(w);
            expect(() => jest.runAllTimers()).not.toThrow();
        });
    });

    describe('else', () => {

        it('does not invoke the handler when there is an underlying element', () => {
            const handler = jest.fn();
            div().else(handler);
            expect(handler).not.toHaveBeenCalled();
        });

        it('invokes the handler when there is no underlying element', () => {
            const handler = jest.fn();
            const w = empty();
            expect(w.else(handler)).toBe(w);
            expect(handler).toHaveBeenCalledTimes(1);
        });
    });

    describe('getAttr', () => {

        it('returns the value of an existing attribute', () => {
            expect(div().attr({'data-a': 'x'}).getAttr('data-a')).toBe('x');
        });

        it('returns undefined for a nonexistent attribute', () => {
            expect(div().getAttr('data-a')).toBeUndefined();
        });

        it('returns undefined when there is no underlying element', () => {
            expect(empty().getAttr('data-a')).toBeUndefined();
        });
    });

    describe('hasClass', () => {

        it('returns true for a class present on the element', () => {
            expect(div().classes('a').hasClass('a')).toBe(true);
        });

        it('returns false for a class not present on the element', () => {
            expect(div().classes('a').hasClass('b')).toBe(false);
        });

        it('expects the class name without the prefix', () => {
            expect(div().classes('a').hasClass('comentario-a')).toBe(false);
        });

        it('returns false when there is no underlying element', () => {
            expect(empty().hasClass('a')).toBe(false);
        });
    });

    describe('spin', () => {

        it('disables the element and adds a spinner while the worker is running', async () => {
            const w = Wrap.new('button');
            const worker = jest.fn(async () => {
                expect(w.element.hasAttribute('disabled')).toBe(true);
                expect(w.hasClass('spinner')).toBe(true);
                return 42;
            });

            await expect(w.spin(worker)).resolves.toBe(42);
            expect(worker).toHaveBeenCalledTimes(1);
        });

        it('re-enables the element and removes the spinner on success', async () => {
            const w = Wrap.new('button');
            await w.spin(async () => undefined);
            expect(w.element.hasAttribute('disabled')).toBe(false);
            expect(w.hasClass('spinner')).toBe(false);
        });

        it('re-enables the element and removes the spinner on failure', async () => {
            const w = Wrap.new('button');
            await expect(w.spin(() => Promise.reject(new Error('Boo!')))).rejects.toThrow('Boo!');
            expect(w.element.hasAttribute('disabled')).toBe(false);
            expect(w.hasClass('spinner')).toBe(false);
        });

        it('runs the worker even when there is no underlying element', async () => {
            await expect(empty().spin(async () => 'x')).resolves.toBe('x');
        });
    });
});
