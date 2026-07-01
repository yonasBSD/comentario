import { ComponentRef, Directive, effect, ElementRef, inject, inputBinding, signal, ViewContainerRef } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { ValidationErrorsComponent } from './validation-errors.component';

/**
 * Directive that, when added to an input having a [formField] assigned, will append a container with the list of
 * validation errors for that field.
 */
@Directive({
    selector: '[appValidationErrors]',
})
export class ValidationErrorsDirective {

    private readonly field = inject(FormField);
    private readonly vc = inject(ViewContainerRef);

    private errComp?: ComponentRef<ValidationErrorsComponent>;

    /**
     * Optional parent element to append the errors container to. Needed when used together with the
     * PasswordInputDirective, which wraps the input element in an input group.
     */
    readonly appendTo = signal<ElementRef | undefined>(undefined);

    constructor() {
        effect(() => {
            // Only show when touched, and there's any error
            const f = this.field.field()();
            if (f.touched() && f.invalid() && f.errors().length) {
                // Create a ValidationErrorsComponent instance if it's not there
                if (!this.errComp) {
                    this.errComp = this.vc.createComponent(
                        ValidationErrorsComponent,
                        {
                            bindings: [
                                inputBinding('errors',   f.errors),
                                inputBinding('isSelect', () => this.vc.element.nativeElement instanceof HTMLSelectElement),
                            ],
                        });
                    // Move the container to the correct parent, if necessary
                    this.appendTo()?.nativeElement?.append(this.errComp.location.nativeElement);
                }

            // No errors to display: destroy the ValidationErrorsComponent if it's there
            } else if (this.errComp) {
                this.errComp.destroy();
                this.errComp = undefined;
            }
        });
    }
}
