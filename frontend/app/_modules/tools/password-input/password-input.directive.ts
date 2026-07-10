import { Directive, inject, inputBinding, ViewContainerRef } from '@angular/core';
import { PasswordInputWrapperComponent } from './password-input-wrapper/password-input-wrapper.component';
import { ValidationErrorsDirective } from '../validation-errors/validation-errors.directive';

@Directive({
    selector: 'input[appPasswordInput]',
})
export class PasswordInputDirective {

    private readonly vc = inject(ViewContainerRef);

    /** Optional validation errors directive, when used together with this one. */
    private readonly errorsDirective = inject(ValidationErrorsDirective, {optional: true});

    /** Password input wrapper. */
    private readonly wrapper = this.vc.createComponent(
        PasswordInputWrapperComponent,
        {bindings: [inputBinding('input', () => this.vc.element)]});

    constructor() {
        // Move the input (the host element of this directive) inside the wrapper, making it its first child
        this.wrapper.location.nativeElement.prepend(this.vc.element.nativeElement);

        // If there's a ValidationErrorsDirective, make sure it adds the error container as the last child to the
        // wrapper
        this.errorsDirective?.appendErrorsTo.set(this.wrapper.location);
    }
}
