import { Wrap } from './element-wrap';
import { UIToolkit } from './ui-toolkit';

describe('UIToolkit', () => {

    describe('setupSpoilers', () => {

        /** Translation function stub. */
        const t = (id: string) => `[${id}]`;

        /** Element the spoilers are set up in. */
        let parent: Wrap<HTMLDivElement>;

        /** Return the toggle button of the i'th spoiler in the parent element. */
        const toggle = (i = 0): HTMLButtonElement =>
            parent.element.querySelectorAll('div.spoiler')[i].querySelector('button')!;

        /** Set the parent's content, then process the spoilers in it. */
        const setup = (html: string) => {
            parent = Wrap.new('div').html(html);
            UIToolkit.setupSpoilers(t, parent);
        };

        it('turns a spoiler into a collapsed togglable block', () => {
            setup('<div class="spoiler"><p>Boo!</p></div>');

            // The spoiler is marked as processed, but not revealed
            const spoiler = parent.element.querySelector('div.spoiler')!;
            expect(spoiler.classList.contains('comentario-spoiler')).toBe(true);
            expect(spoiler.classList.contains('comentario-spoiler-shown')).toBe(false);

            // The toggle button is the spoiler's first child and carries the localised label
            expect(spoiler.firstElementChild).toBe(toggle());
            expect(toggle().textContent).toBe('[hiddenText]');
            expect(toggle().getAttribute('aria-expanded')).toBe('false');

            // The original content is retained
            expect(spoiler.querySelector('p')!.textContent).toBe('Boo!');
        });

        it('reveals and hides the spoiler on toggling', () => {
            setup('<div class="spoiler"><p>Boo!</p></div>');
            const spoiler = parent.element.querySelector('div.spoiler')!;

            toggle().click();
            expect(spoiler.classList.contains('comentario-spoiler-shown')).toBe(true);
            expect(toggle().getAttribute('aria-expanded')).toBe('true');

            toggle().click();
            expect(spoiler.classList.contains('comentario-spoiler-shown')).toBe(false);
            expect(toggle().getAttribute('aria-expanded')).toBe('false');
        });

        it('processes every spoiler independently', () => {
            setup('<div class="spoiler">A</div><p>Text</p><div class="spoiler">B</div>');
            toggle(1).click();
            expect(parent.element.querySelectorAll('div.spoiler')[0].classList.contains('comentario-spoiler-shown')).toBe(false);
            expect(parent.element.querySelectorAll('div.spoiler')[1].classList.contains('comentario-spoiler-shown')).toBe(true);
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
