import { Component, DebugNode, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { LoaderDirective, LoaderKind } from './loader.directive';

@Component({
    template: `
        <ng-template [appLoader]="loading()" [loaderKind]="kind()">
            <div class="content">CONTENT</div>
        </ng-template>
    `,
    imports: [LoaderDirective],
})
class TestComponent {
    readonly loading = input(false);
    readonly kind = input<LoaderKind>('list');
}

describe('LoaderDirective', () => {

    let fixture: ComponentFixture<TestComponent>;
    let dn: DebugNode[];

    const content = (): HTMLElement | null => fixture.nativeElement.querySelector('.content');
    const loader = (kind: LoaderKind): HTMLElement | null => fixture.nativeElement.querySelector(`app-loader-${kind}`);

    // Expects only the template content to be shown
    const expectContent = () => {
        expect(content()).toBeTruthy();
        expect(loader('list')).toBeNull();
        expect(loader('cards')).toBeNull();
        expect(loader('pie')).toBeNull();
    };

    // Expects only the loader of the given kind to be shown
    const expectLoader = (kind: LoaderKind) => {
        expect(content()).toBeNull();
        expect(loader(kind)).toBeTruthy();
    };

    // Activates the loader and waits for the show delay to elapse
    const activateLoader = async () => {
        fixture.componentRef.setInput('loading', true);
        fixture.detectChanges();
        await vi.advanceTimersByTimeAsync(500);
        fixture.detectChanges();
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [LoaderDirective, TestComponent],
        })
            .compileComponents();
        fixture = TestBed.createComponent(TestComponent);
        fixture.detectChanges();

        // All nodes with an attached directive (the template renders as a comment node, hence queryAllNodes)
        dn = fixture.debugElement.queryAllNodes(By.directive(LoaderDirective));
    });

    it('binds to element', () => {
        expect(dn.length).toBe(1);
    });

    it('initially shows the template content', () => {
        expectContent();
    });

    it('shows the loader after a delay', async () => {
        vi.useFakeTimers();

        // Activate the loader: the content is still shown during the delay
        fixture.componentRef.setInput('loading', true);
        fixture.detectChanges();
        expectContent();

        // The loader replaces the content after the delay
        await vi.advanceTimersByTimeAsync(500);
        fixture.detectChanges();
        expectLoader('list');
    });

    it('restores the content immediately when deactivated', async () => {
        vi.useFakeTimers();
        await activateLoader();
        expectLoader('list');

        // Deactivate the loader: the content is back without any delay
        fixture.componentRef.setInput('loading', false);
        fixture.detectChanges();
        await vi.advanceTimersByTimeAsync(0);
        fixture.detectChanges();
        expectContent();
    });

    it('doesn\'t show the loader when deactivated within the delay', async () => {
        vi.useFakeTimers();

        // Activate the loader, then deactivate it before the delay has elapsed
        fixture.componentRef.setInput('loading', true);
        fixture.detectChanges();
        await vi.advanceTimersByTimeAsync(400);
        fixture.componentRef.setInput('loading', false);
        fixture.detectChanges();

        // The loader never shows up
        await vi.advanceTimersByTimeAsync(1000);
        fixture.detectChanges();
        expectContent();
    });

    it('shows loader of kind "cards"', async () => {
        vi.useFakeTimers();
        fixture.componentRef.setInput('kind', 'cards');
        await activateLoader();
        expectLoader('cards');
    });

    it('shows loader of kind "pie"', async () => {
        vi.useFakeTimers();
        fixture.componentRef.setInput('kind', 'pie');
        await activateLoader();
        expectLoader('pie');
    });
});
