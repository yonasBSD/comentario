import { Component, computed, input } from '@angular/core';
import { EmailValidationError, MaxLengthValidationError, MinLengthValidationError, RequiredValidationError, ValidationError } from '@angular/forms/signals';

@Component({
    selector: 'app-validation-errors',
    template: '@for (m of messages(); track m) {<div>{{ m }}</div>}',
    host: {
        class: 'invalid-feedback',
    },
})
export class ValidationErrorsComponent {

    /** Validation errors to display. */
    readonly errors = input.required<ValidationError.WithFieldTree[]>();

    /** Whether the underlying control is a select (as opposed to an input). */
    readonly isSelect = input(false);

    /** Error messages to show, deduplicated. */
    readonly messages = computed(() => [...new Set(this.errors().map(e => this.getMessage(e)))]);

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
                return this.isSelect() ? $localize`Please select a value.` : $localize`Please enter a value.`;

            // Error unknown: use a generic message
            default:
                console.error('No error message found for', e);
                return $localize`Please enter a valid value.`;
        }
    }
}
