import { Component, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NgbTooltip, NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { CopyTextDirective } from './copy-text.directive';

@Component({
    template: `
        <button id="btn1" type="button" appCopyText="example1">x</button>
        <button id="btn2" type="button" appCopyText="example2" ngbTooltip="">y</button>
    `,
    imports: [NgbTooltipModule, CopyTextDirective],
})
class TestComponent {
    value = false;
}

describe('CopyTextDirective', () => {

    let fixture: ComponentFixture<TestComponent>;
    let de: DebugElement[];
    let btn1: HTMLButtonElement;
    let btn2: HTMLButtonElement;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [CopyTextDirective, TestComponent],
        })
            .compileComponents();
        fixture = TestBed.createComponent(TestComponent);
        fixture.detectChanges();

        // All elements with an attached directive
        de = fixture.debugElement.queryAll(By.directive(CopyTextDirective));

        // Fetch the native element
        btn1 = de[0].nativeElement as HTMLButtonElement;
        btn2 = de[1].nativeElement as HTMLButtonElement;

        // jsdom doesn't seem to properly imitate navigator.clipboard, so make a mock writeText()
        Object.assign(navigator, {clipboard: {writeText: vi.fn()}});
    });

    it('binds to elements', () => {
        expect(de.length).toBe(2);
    });

    it('updates title when no tooltip is available', () => {
        expect(btn1.getAttribute('title')).toBe('Click to copy');
        expect(btn2.getAttribute('title')).toBeNull();
    });

    it('updates tooltip when available', () => {
        const tt: NgbTooltip = fixture.debugElement.query(By.directive(NgbTooltip)).injector.get(NgbTooltip);
        expect(tt.ngbTooltip).toBe('Click to copy');
        expect(tt.autoClose).toBe(false);
        expect(tt.animation).toBe(false);
    });

    it('copies text when clicked', () => {
        vi.spyOn(navigator.clipboard, 'writeText').mockReturnValue(Promise.resolve());
        btn1.click();
        expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith('example1');
    });

    it('copies text and updates tooltip when clicked', async () => {
        // Prepare
        const tt: NgbTooltip = fixture.debugElement.query(By.directive(NgbTooltip)).injector.get(NgbTooltip);
        vi.spyOn(navigator.clipboard, 'writeText').mockReturnValue(Promise.resolve());
        vi.spyOn(tt, 'open');
        vi.spyOn(tt, 'close');
        const tooltipSpy = vi.spyOn(tt, 'ngbTooltip', 'set');

        // Test
        btn2.click();

        // Verify
        expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(1);

        // Verify
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith('example2');
        expect(tt.open).toHaveBeenCalledTimes(1);
        expect(tt.close).toHaveBeenCalledTimes(1);
        expect(vi.mocked(tooltipSpy).mock.calls.length).toBe(2);
        expect(vi.mocked(tooltipSpy).mock.calls[0]).toEqual(['Copied!']);
        expect(vi.mocked(tooltipSpy).mock.calls[1]).toEqual(['Click to copy']);
    });
});
