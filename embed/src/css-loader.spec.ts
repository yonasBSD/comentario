import { CssLoader } from './css-loader';

describe('CssLoader', () => {

    /** Loaders created by the current test, released again after it's done. */
    let loaders: CssLoader[];

    /** Create a new loader working on the test document. */
    const newLoader = (): CssLoader => {
        const l = new CssLoader(document);
        loaders.push(l);
        return l;
    };

    /** Return all link elements currently present in the document head. */
    const links = (): HTMLLinkElement[] => Array.from(document.head.querySelectorAll('link'));

    /** Return the hrefs of all link elements currently present in the document head. */
    const hrefs = (): string[] => links().map(l => l.getAttribute('href')!);

    /** Signal to every link in the document head that it has finished loading (jsdom doesn't fetch stylesheets). */
    const fireLoad = () => links().forEach(l => l.dispatchEvent(new Event('load')));

    /** Apply the given stylesheets with the given loader, resolving their loading right away. */
    const apply = (loader: CssLoader, urls: string[]): Promise<void> => {
        const p = loader.apply(urls);
        fireLoad();
        return p;
    };

    beforeEach(() => {
        loaders = [];
        document.head.innerHTML = '';
    });

    // Release everything again, so that no stylesheet leaks into the next test via the shared registry
    afterEach(() => loaders.forEach(l => l.releaseAll()));

    it('inserts the stylesheets in the given order', async () => {
        await apply(newLoader(), ['a.css', 'b.css']);
        expect(hrefs()).toEqual(['a.css', 'b.css']);
        expect(links()[0].getAttribute('rel')).toBe('stylesheet');
    });

    it('deduplicates the given URLs', async () => {
        await apply(newLoader(), ['a.css', 'b.css', 'a.css']);
        expect(hrefs()).toEqual(['a.css', 'b.css']);
    });

    it('removes the stylesheets that are gone on a subsequent apply', async () => {
        const loader = newLoader();
        await apply(loader, ['a.css', 'old-override.css']);
        await apply(loader, ['a.css', 'new-override.css']);
        expect(hrefs()).toEqual(['a.css', 'new-override.css']);
    });

    it('leaves a retained stylesheet in place instead of reinserting it', async () => {
        const loader = newLoader();
        await apply(loader, ['a.css', 'old-override.css']);
        const before = links()[0];

        await apply(loader, ['a.css', 'new-override.css']);
        expect(links()[0]).toBe(before);
    });

    it('removes all the stylesheets when applying an empty list', async () => {
        const loader = newLoader();
        await apply(loader, ['a.css', 'b.css']);
        await apply(loader, []);
        expect(hrefs()).toEqual([]);
    });

    it('reuses a stylesheet already present on the page, and never removes it', async () => {
        document.head.innerHTML = '<link href="page.css" rel="stylesheet">';

        const loader = newLoader();
        await loader.apply(['page.css']);
        expect(hrefs()).toEqual(['page.css']);

        loader.releaseAll();
        expect(hrefs()).toEqual(['page.css']);
    });

    it('shares a stylesheet between loaders, removing it only once the last one releases it', async () => {
        const a = newLoader();
        const b = newLoader();
        await apply(a, ['shared.css']);

        // The second loader reuses the very same link element
        const link = links()[0];
        await apply(b, ['shared.css']);
        expect(links()).toEqual([link]);

        // Releasing one of the two leaves the stylesheet in place
        a.releaseAll();
        expect(links()).toEqual([link]);

        // Releasing the other one removes it
        b.releaseAll();
        expect(hrefs()).toEqual([]);
    });

    it('releases all held stylesheets on releaseAll()', async () => {
        const loader = newLoader();
        await apply(loader, ['a.css', 'b.css']);

        loader.releaseAll();
        expect(hrefs()).toEqual([]);

        // A second call is a no-op
        loader.releaseAll();
        expect(hrefs()).toEqual([]);
    });

    it('rejects when a stylesheet fails to load', async () => {
        const loader = newLoader();
        const p = loader.apply(['broken.css']);
        links().forEach(l => l.dispatchEvent(new Event('error')));
        await expect(p).rejects.toBeDefined();
    });
});
