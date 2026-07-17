import { Component, computed, input } from '@angular/core';
import { EmailValidationError, MaxLengthValidationError, MaxValidationError, MinLengthValidationError, MinValidationError, RequiredValidationError, ValidationError } from '@angular/forms/signals';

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

    /** Message to show when a required value is missing. */
    readonly requiredMessage = input.required<string>();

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

            case e instanceof MaxValidationError:
                return $localize`Value must not be greater than ${e.max}.`;

            case e instanceof MinValidationError:
                return $localize`Value must not be less than ${e.min}.`;

            case e instanceof MaxLengthValidationError:
                return $localize`Value must not be longer than ${e.maxLength} characters.`;

            case e instanceof MinLengthValidationError:
                return $localize`Value must not be shorter than ${e.minLength} characters.`;

            case e instanceof RequiredValidationError:
                return this.requiredMessage();

            // Error unknown: use a generic message
            default:
                console.error('No error message found for', e);
                return $localize`Please enter a valid value.`;
        }
    }
}
