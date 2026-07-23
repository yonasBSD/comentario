import { Component, DebugElement, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { form, FormField, FormRoot, required } from '@angular/forms/signals';
import { PasswordInputDirective } from './password-input.directive';
import { ValidationErrorsDirective } from '../validation-errors/validation-errors.directive';

@Component({
    template: '<input appPasswordInput>',
    imports: [PasswordInputDirective],
})
class TestComponent {}

@Component({
    template: `
        <form [formRoot]="testForm">
            <input [formField]="testForm.password" appPasswordInput appValidationErrors>
        </form>
    `,
    imports: [PasswordInputDirective, ValidationErrorsDirective, FormField, FormRoot],
})
class TestErrorsComponent {

    readonly model = signal({password: ''});

    readonly testForm = form(this.model, path => required(path.password));
}

describe('PasswordInputDirective', () => {

    describe('without validation errors', () => {

        let fixture: ComponentFixture<TestComponent>;
        let de: DebugElement[];
        let input: HTMLInputElement;

        beforeEach(async () => {
            await TestBed.configureTestingModule({
                imports: [PasswordInputDirective, TestComponent],
            })
                .compileComponents();
            fixture = TestBed.createComponent(TestComponent);
            fixture.detectChanges();

            // All elements with an attached directive
            de = fixture.debugElement.queryAll(By.directive(PasswordInputDirective));

            // Fetch the native element
            input = de[0].nativeElement as HTMLInputElement;
        });

        it('binds to element', () => {
            expect(de.length).toBe(1);
            expect(input).toBeTruthy();
        });

        it('wraps the input in a password-input wrapper', () => {
            // The input's parent is the wrapper component element
            const wrapper = input.parentElement!;
            expect(wrapper.tagName.toLowerCase()).toBe('app-password-input-wrapper');
            expect(Array.from(wrapper.classList)).toEqual(['input-group', 'has-validation']);
        });

        it('moves the input to be the first child of the wrapper', () => {
            const wrapper = input.parentElement!;
            expect(wrapper.firstElementChild).toBe(input);
        });

        it('adds a toggle button inside the wrapper', () => {
            const wrapper = input.parentElement!;
            const button = wrapper.querySelector('button')!;
            expect(button).toBeTruthy();
            expect(button.type).toBe('button');
        });

        it('initially renders the input as a password field', () => {
            expect(input.type).toBe('password');
        });

        it('toggles the input between password and text on button click', () => {
            const button = input.parentElement!.querySelector('button')!;

            // Show the password
            button.click();
            fixture.detectChanges();
            expect(input.type).toBe('text');

            // Hide it again
            button.click();
            fixture.detectChanges();
            expect(input.type).toBe('password');
        });
    });

    describe('with validation errors', () => {

        let fixture: ComponentFixture<TestErrorsComponent>;
        let component: TestErrorsComponent;
        let input: HTMLInputElement;

        beforeEach(async () => {
            await TestBed.configureTestingModule({
                imports: [PasswordInputDirective, ValidationErrorsDirective, TestErrorsComponent],
            })
                .compileComponents();
            fixture = TestBed.createComponent(TestErrorsComponent);
            component = fixture.componentInstance;
            fixture.detectChanges();

            input = fixture.debugElement.query(By.directive(PasswordInputDirective)).nativeElement as HTMLInputElement;
        });

        it('appends the errors container inside the wrapper as its last child', () => {
            // No errors while the field is untouched
            const wrapper = input.parentElement!;
            expect(wrapper.querySelector('app-validation-errors')).toBeNull();

            // Mark the (invalid, empty) field touched: the errors container appears
            component.testForm.password().markAsTouched();
            fixture.detectChanges();

            const errors = wrapper.querySelector('app-validation-errors');
            expect(errors).toBeTruthy();

            // It's appended to the wrapper (not left as a sibling of the wrapper) and is its last child
            expect(errors!.parentElement).toBe(wrapper);
            expect(wrapper.lastElementChild).toBe(errors);
        });
    });
});
