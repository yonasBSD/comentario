import { Wrap } from './element-wrap';

/**
 * Stylesheet inserted into the document by CssLoader, shared by all loaders using the same URL.
 */
interface LoadedStylesheet {

    /**
     * Link element inserted into the document, or undefined if the stylesheet was already present on the page: those
     * belong to the page and must never be removed by us.
     */
    link?: Wrap<HTMLLinkElement>;

    /** Promise resolving as soon as the stylesheet has been loaded. */
    promise: Promise<void>;

    /** Number of loaders currently holding the stylesheet. */
    refCount: number;
}

/**
 * Loader that inserts stylesheets into the document, and removes them again once nobody needs them anymore.
 *
 * Stylesheets are shared between all loader instances, so that multiple Comentario widgets on a page only load each
 * stylesheet once, and it only disappears from the document when the last of them lets it go.
 */
export class CssLoader {

    /** Stylesheets currently loaded into the document, by URL. */
    private static readonly loaded = new Map<string, LoadedStylesheet>();

    /** URLs currently held by this loader, in the order they were applied. */
    private urls: string[] = [];

    constructor(
        /** Document to insert the stylesheets into. */
        private readonly doc: Document,
    ) {}

    /**
     * Make the given stylesheets, and only them, the ones held by this loader: any stylesheet held before and not
     * mentioned anymore is released. Return a promise resolving as soon as all of them are available.
     * @param urls URLs of the stylesheets to apply, in the order they are to be inserted in.
     */
    apply(urls: string[]): Promise<void> {
        // Deduplicate the URLs, preserving their order
        const wanted = [...new Set(urls)];

        // Acquire the new stylesheets *before* releasing the old ones, so that those still in use never leave the
        // document, and no restyling flicker occurs
        const promises = wanted.map(url => this.acquire(url));

        // Release the previously held stylesheets
        this.urls.forEach(url => CssLoader.release(url));
        this.urls = wanted;

        // Resolve as soon as every stylesheet is available
        return Promise.all(promises).then(() => undefined);
    }

    /**
     * Release all stylesheets held by this loader, removing from the document those nobody else is using anymore.
     */
    releaseAll() {
        this.urls.forEach(url => CssLoader.release(url));
        this.urls = [];
    }

    /**
     * Acquire the stylesheet with the given URL, loading it into the document if necessary, and return a promise
     * resolving as soon as it's available.
     * @param url URL of the stylesheet to acquire.
     */
    private acquire(url: string): Promise<void> {
        // If the stylesheet is already loaded (possibly by another Comentario instance on the page), just hold onto it
        let ss = CssLoader.loaded.get(url);
        if (ss) {
            ss.refCount++;

        // If the page itself provides a matching link, consider the stylesheet loaded, but never take ownership of it
        } else if (this.doc.querySelector(`link[href="${url}"]`)) {
            CssLoader.loaded.set(url, ss = {promise: Promise.resolve(), refCount: 1});

        } else {
            // Otherwise, add a new link element to the document head
            let link: Wrap<HTMLLinkElement>;
            const promise = new Promise<void>((resolve, reject) => {
                link = Wrap.new('link')
                    .attr({href: url, rel: 'stylesheet', type: 'text/css'})
                    .on('load', () => resolve())
                    .on('error', (_, e) => reject(e))
                    .appendTo(new Wrap(this.doc.head));
            });
            CssLoader.loaded.set(url, ss = {link: link!, promise, refCount: 1});
        }
        return ss.promise;
    }

    /**
     * Release the stylesheet with the given URL, removing it from the document if it was the last holder.
     * @param url URL of the stylesheet to release.
     */
    private static release(url: string) {
        const ss = CssLoader.loaded.get(url);
        if (ss && --ss.refCount < 1) {
            // Nobody needs the stylesheet anymore. Drop the link element, but only if it was us who added it
            ss.link?.remove();
            CssLoader.loaded.delete(url);
        }
    }
}
