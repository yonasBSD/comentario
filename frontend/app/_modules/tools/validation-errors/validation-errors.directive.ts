import { ComponentRef, Directive, effect, ElementRef, inject, input, inputBinding, model, ViewContainerRef } from '@angular/core';
import { Field, FormField } from '@angular/forms/signals';
import { ValidationErrorsComponent } from './validation-errors.component';

/**
 * Directive that, when added to an input having a [formField] assigned, will append a container with the list of
 * validation errors for that field.
 */
@Directive({
    selector: '[appValidationErrors]',
})
export class ValidationErrorsDirective {

    private readonly field = inject(FormField, {optional: true});
    private readonly vc = inject(ViewContainerRef);

    private errComp?: ComponentRef<ValidationErrorsComponent>;

    /** Optional field to take the validity status from in case no FormField is bound on the control. */
    readonly appValidationErrors = input<Field<any> | ''>();

    /**
     * Optional parent element to append the errors container to. Needed when used on an input element inside an input
     * group, because the errors should be added AFTER any controls attached to the input.
     */
    readonly appendErrorsTo = model<HTMLElement | ElementRef<HTMLElement> | undefined>(undefined);

    constructor() {
        effect(() => {
            // Fetch the reference field
            const field = this.field?.field() ?? this.appValidationErrors();
            if (!field) {
                throw Error('You must bind a form field either via [FormField] or via [appValidationErrors]');
            }

            // Only show when touched, and there's any error
            const f = field();
            if (f.touched() && f.invalid() && f.errors().length) {
                // Create a ValidationErrorsComponent instance if it's not there
                if (!this.errComp) {
                    this.errComp = this.vc.createComponent(
                        ValidationErrorsComponent,
                        {
                            bindings: [
                                inputBinding('errors', f.errors),
                                inputBinding('requiredMessage', () => this.requiredMessage),
                            ],
                        });

                    // Move the container to the correct parent, if necessary
                    let parent = this.appendErrorsTo();
                    if (parent instanceof ElementRef) {
                        parent = parent.nativeElement;
                    }
                    (parent as HTMLElement)?.append(this.errComp.location.nativeElement);
                }

            // No errors to display: destroy the ValidationErrorsComponent if it's there
            } else if (this.errComp) {
                this.errComp.destroy();
                this.errComp = undefined;
            }
        });
    }

    /** Message to show when no value is provided. */
    get requiredMessage(): string {
        // Choose a message based on the type of the element
        const el = this.vc.element.nativeElement;

        // A <select>
        if (el instanceof HTMLSelectElement) {
            return $localize`Please select a value.`;
        }

        // An <input type="file">
        if (el instanceof HTMLInputElement && el.type === 'file') {
            return $localize`Please select a file.`;
        }

        // Anything else
        return $localize`Please enter a value.`;
    }
}
