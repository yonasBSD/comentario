import { Directive, inject } from '@angular/core';
import { FormRoot, submit } from '@angular/forms/signals';

/**
 * Directive that submits the form bound via [formRoot]=... (required) when the user presses Ctrl+Enter.
 */
@Directive({
    selector: '[appSubmitForm]',
    host: {
        '(keydown.control.enter)': 'onSubmit($event)',
    }
})
export class SubmitFormDirective {

    private readonly formRoot = inject(FormRoot);

    onSubmit(event: Event) {
        event.preventDefault();
        submit(this.formRoot.fieldTree());
    }
}
