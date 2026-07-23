import { ComponentRef, debounced, Directive, effect, EmbeddedViewRef, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { LoaderListComponent } from '../loaders/loader-list/loader-list.component';
import { LoaderCardsComponent } from '../loaders/loader-cards/loader-cards.component';
import { LoaderPieComponent } from '../loaders/loader-pie/loader-pie.component';

export type LoaderKind = 'list' | 'cards' | 'pie';

@Directive({
    selector: '[appLoader]',
})
export class LoaderDirective {

    private readonly templ = inject<TemplateRef<any>>(TemplateRef);
    private readonly vc    = inject(ViewContainerRef);

    /** Whether the spinning animation is shown on the component. */
    readonly appLoader = input(false);

    /** Loader kinds. */
    readonly loaderKind = input<LoaderKind>('list');

    /** Whether to show the loader: delayed when loader is activated, immediate when it's to be hidden. */
    private readonly show = debounced(this.appLoader, b => b ? new Promise<void>(resolve => setTimeout(resolve, 500)) : Promise.resolve());

    private loaderComp?: ComponentRef<LoaderListComponent>;
    private templView?: EmbeddedViewRef<any>;

    constructor() {
        effect(() => {
            // Loader is shown
            if (this.show.value()) {
                // Remove the inserted template, if any
                this.templView?.destroy();
                this.templView = undefined;

                // Insert a loader component instead
                if (!this.loaderComp) {
                    let comp = LoaderListComponent;
                    switch (this.loaderKind()) {
                        case 'cards':
                            comp = LoaderCardsComponent;
                            break;
                        case 'pie':
                            comp = LoaderPieComponent;
                            break;
                    }
                    this.loaderComp = this.vc.createComponent(comp);
                }

            } else {
                // If the loader is to be hidden, remove the loader component (if any)
                this.loaderComp?.destroy();
                this.loaderComp = undefined;

                // Instantiate a template view
                this.templView ||= this.vc.createEmbeddedView(this.templ);
            }
        });
    }
}
