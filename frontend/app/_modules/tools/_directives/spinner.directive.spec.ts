import { Component, DebugElement, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SpinnerDirective, SpinnerSize } from './spinner.directive';

@Component({
    template: '<button [appSpinner]="spinner()" [spinnerSize]="size()" [spinnerText]="text()" [disable]="disable()">text</button>',
    imports: [SpinnerDirective],
})
class TestComponent {
    readonly spinner = input(false);
    readonly size = input<SpinnerSize>('sm');
    readonly text = input<string>();
    readonly disable = input(false);
}

describe('SpinnerDirective', () => {

    let fixture: ComponentFixture<TestComponent>;
    let de: DebugElement[];
    let button: HTMLButtonElement;

    const expectClasses = (classes: string[]) => {
        fixture.detectChanges();
        expect(Array.from(button.classList)).toEqual(classes);
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [SpinnerDirective, TestComponent],
        })
            .compileComponents();
        fixture = TestBed.createComponent(TestComponent);
        fixture.detectChanges();

        // All elements with an attached directive
        de = fixture.debugElement.queryAll(By.directive(SpinnerDirective));

        // Fetch the native element
        button = de[0].nativeElement as HTMLButtonElement;
    });

    it('has one element', () => {
        expect(de.length).toBe(1);
        expect(button).toBeTruthy();
    });

    it('is initially enabled and not spinning', () => {
        expect(button.disabled).toBe(false);
        expectClasses([]);
    });

    it('updates disabled', async () => {
        // Enable spinning: initially not disabled
        vi.useFakeTimers();
        fixture.componentRef.setInput('spinner', true);
        fixture.detectChanges();
        expect(button.disabled).toBe(false);

        // It gets disabled after a delay
        await vi.advanceTimersByTimeAsync(200);
        fixture.detectChanges();
        expect(button.disabled).toBe(true);

        // Disable spinning
        fixture.componentRef.setInput('spinner', false);
        fixture.detectChanges();
        await vi.advanceTimersByTimeAsync(0);
        fixture.detectChanges();
        expect(button.disabled).toBe(false);

        // Now set the disabled state explicitly
        fixture.componentRef.setInput('disable', true);
        fixture.detectChanges();
        expect(button.disabled).toBe(true);

        // Remove the explicit disabled state
        fixture.componentRef.setInput('disable', false);
        fixture.detectChanges();
        expect(button.disabled).toBe(false);
    });

    it('starts spinner with size "sm"', async () => {
        // Enable spinning
        vi.useFakeTimers();
        fixture.componentRef.setInput('spinner', true);
        fixture.detectChanges();

        // No spinner and not disabled
        expectClasses([]);
        expect(button.disabled).toBe(false);

        // Wait for the timer: the spinner is spinning, the element is disabled
        await vi.advanceTimersByTimeAsync(200);
        expectClasses(['is-spinning-sm']);
        expect(button.disabled).toBe(true);
    });

    it('starts spinner with size "lg"', async () => {
        // Enable spinning
        vi.useFakeTimers();
        fixture.componentRef.setInput('size',    'lg');
        fixture.componentRef.setInput('spinner', true);
        fixture.detectChanges();

        // No spinner and not disabled
        expectClasses([]);
        expect(button.disabled).toBe(false);

        // Wait for the timer: the spinner is spinning, the element is disabled
        await vi.advanceTimersByTimeAsync(200);
        expectClasses(['is-spinning-lg']);
        expect(button.disabled).toBe(true);
    });

    it('places spinner text into data attribute', () => {
        // No text attribute at all initially
        expect(button.getAttribute('data-spinner-text')).toBeNull();

        // Set the spinner text
        fixture.componentRef.setInput('text', 'Spinning');
        fixture.detectChanges();
        expect(button.getAttribute('data-spinner-text')).toBe('Spinning');

        // Update spinner text
        fixture.componentRef.setInput('text', '');
        fixture.detectChanges();
        expect(button.getAttribute('data-spinner-text')).toBe('');

        // Remove spinner text
        fixture.componentRef.setInput('text', undefined);
        fixture.detectChanges();
        expect(button.getAttribute('data-spinner-text')).toBeNull();
    });
});
