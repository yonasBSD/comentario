import { Wrap } from './element-wrap';
import { UIToolkit } from './ui-toolkit';

describe('UIToolkit', () => {

    describe('setupSpoilers', () => {

        /** Translation function stub. */
        const t = (id: string) => `[${id}]`;

        /** Element the spoilers are set up in. */
        let parent: Wrap<HTMLDivElement>;

        /** Markup a spoiler block is rendered as by the backend Markdown renderer. */
        const spoilerHtml = (content: string) =>
            `<div class="comentario-spoiler"><div class="comentario-spoiler-body">${content}</div></div>`;

        /** Return the i'th spoiler container in the parent element. */
        const spoiler = (i = 0): HTMLDivElement =>
            parent.element.querySelectorAll<HTMLDivElement>('div.comentario-spoiler')[i];

        /** Return the body of the i'th spoiler in the parent element. */
        const body = (i = 0): HTMLDivElement =>
            spoiler(i).querySelector<HTMLDivElement>('div.comentario-spoiler-body')!;

        /** Return the toggle button of the i'th spoiler in the parent element. */
        const toggle = (i = 0): HTMLButtonElement => spoiler(i).querySelector('button')!;

        /** Set the parent's content, then process the spoilers in it. */
        const setup = (html: string) => {
            parent = Wrap.new('div').html(html);
            UIToolkit.setupSpoilers(t, parent);
        };

        /** Simulate the end of the CSS animation currently running on the i'th spoiler's body. */
        const animationEnd = (i = 0) => body(i).dispatchEvent(new Event('animationend'));

        it('turns a spoiler into a collapsed togglable block', () => {
            setup(spoilerHtml('<p>Boo!</p>'));

            // The spoiler and its body are marked as processed with IDs
            expect(spoiler().id).toMatch(/^comentario-spoiler-/);
            expect(body().id).toBe(`${spoiler().id}-body`);

            // The body is initially neither expanded nor animated, and retains the original content
            expect(body().className).toBe('comentario-spoiler-body');
            expect(body().querySelector('p')!.textContent).toBe('Boo!');

            // The toggle button is the spoiler's first child and carries the localised label
            expect(spoiler().firstElementChild).toBe(toggle());
            expect(toggle().textContent).toBe('[hiddenText]');
            expect(toggle().getAttribute('type')).toBe('button');
            expect([...toggle().classList])
                .toEqual(['comentario-btn', 'comentario-btn-outline', 'comentario-btn-sm', 'comentario-spoiler-toggle']);

            // The button is wired up to the body via ARIA attributes
            expect(toggle().getAttribute('aria-expanded')).toBe('false');
            expect(toggle().getAttribute('aria-controls')).toBe(body().id);

            // The button begins with a caret icon
            const icon = toggle().firstElementChild!;
            expect(icon.tagName).toBe('svg');
            expect(icon.classList.contains('comentario-spoiler-icon')).toBe(true);
        });

        it('expands the body on toggling', () => {
            setup(spoilerHtml('<p>Boo!</p>'));
            toggle().click();

            // The body is expanded and fading in
            expect(body().classList.contains('comentario-expanded')).toBe(true);
            expect(body().classList.contains('comentario-fade-in')).toBe(true);
            expect(body().classList.contains('comentario-fade-out')).toBe(false);
            expect(toggle().getAttribute('aria-expanded')).toBe('true');

            // The end of the fade-in animation leaves the body expanded
            animationEnd();
            expect(body().classList.contains('comentario-expanded')).toBe(true);
        });

        it('collapses the body once the fade-out animation has finished', () => {
            setup(spoilerHtml('<p>Boo!</p>'));
            toggle().click();
            animationEnd();
            toggle().click();

            // The body is fading out, but still expanded until the animation is over
            expect(body().classList.contains('comentario-fade-in')).toBe(false);
            expect(body().classList.contains('comentario-fade-out')).toBe(true);
            expect(body().classList.contains('comentario-expanded')).toBe(true);
            expect(toggle().getAttribute('aria-expanded')).toBe('false');

            // The end of the fade-out animation collapses the body
            animationEnd();
            expect(body().classList.contains('comentario-expanded')).toBe(false);

            // The spoiler can be expanded again
            toggle().click();
            expect(body().classList.contains('comentario-expanded')).toBe(true);
            expect(body().classList.contains('comentario-fade-in')).toBe(true);
            expect(body().classList.contains('comentario-fade-out')).toBe(false);
            expect(toggle().getAttribute('aria-expanded')).toBe('true');
        });

        it('processes every spoiler independently', () => {
            setup(spoilerHtml('A') + '<p>Text</p>' + spoilerHtml('B'));

            // Both spoilers get a button and a unique ID
            expect(parent.element.querySelectorAll('button')).toHaveLength(2);
            expect(spoiler(0).id).not.toBe(spoiler(1).id);
            expect(toggle(0).getAttribute('aria-controls')).toBe(body(0).id);
            expect(toggle(1).getAttribute('aria-controls')).toBe(body(1).id);

            // Toggling the second spoiler leaves the first one alone
            toggle(1).click();
            expect(body(0).classList.contains('comentario-expanded')).toBe(false);
            expect(body(1).classList.contains('comentario-expanded')).toBe(true);
        });

        it('skips an already processed spoiler', () => {
            setup(spoilerHtml('<p>Boo!</p>'));
            const id = spoiler().id;

            // A repeated run doesn't add a second button, nor does it re-ID the spoiler
            UIToolkit.setupSpoilers(t, parent);
            expect(spoiler().querySelectorAll('button')).toHaveLength(1);
            expect(spoiler().id).toBe(id);
        });

        it('adds no button to a spoiler without a body', () => {
            setup('<div class="comentario-spoiler"><p>Boo!</p></div>');
            expect(spoiler().id).toMatch(/^comentario-spoiler-/);
            expect(spoiler().querySelectorAll('button')).toHaveLength(0);
        });

        it('ignores an element without spoilers', () => {
            setup('<p>No spoilers here</p>');
            expect(parent.element.querySelectorAll('button')).toHaveLength(0);
        });

        it('ignores a wrapper without an element', () => {
            expect(() => UIToolkit.setupSpoilers(t, new Wrap<HTMLDivElement>())).not.toThrow();
        });
    });
});
