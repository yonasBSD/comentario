import { Component, computed, input } from '@angular/core';
import { EmailValidationError, Field, MaxLengthValidationError, MinLengthValidationError, RequiredValidationError, ValidationError } from '@angular/forms/signals';

@Component({
    selector: 'app-validation-errors',
    templateUrl: './validation-errors.component.html',
    imports: [],
})
export class ValidationErrorsComponent {

    /** Form field to display validation errors for. */
    readonly formField = input.required<Field<any>>();

    /** Errors to show (if any). */
    readonly errorMessages = computed(() => {
        const f = this.formField()();
        // Only show when touched, and there's any error
        return f.touched() && f.invalid() ?
            // Map errors to messages, then deduplicate
            [...new Set(f.errors().map(e => this.getMessage(e)))] :
            undefined;
    });

    /**
     * Return a localised message for the given error.
     */
    getMessage(e: ValidationError.WithFieldTree): string {
        // Use the provided message whenever it's available
        if (e.message) {
            return e.message;
        }

        // Otherwise, use the error kind to derive one
        switch (true) {
            case e instanceof EmailValidationError:
                return $localize`Please enter a valid email.`;

            case e instanceof MaxLengthValidationError:
                return $localize`Value must not be longer than ${e.maxLength} characters.`;

            case e instanceof MinLengthValidationError:
                return $localize`Value must not be shorter than ${e.minLength} characters.`;

            case e instanceof RequiredValidationError:
                return $localize`Please enter a value.`;

            // Error unknown: use a generic message
            default:
                console.error('No error message found for', e);
                return $localize`Please enter a valid value.`;
        }
    }
}
