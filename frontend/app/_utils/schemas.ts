/**
 * Declarations for custom signal form validations and validations schemas.
 */
import { maxLength, minLength, pattern, required, SchemaPath } from '@angular/forms/signals';

/** A simple, not required password. */
export const password = (path: SchemaPath<string>) => {
    const maxLen = 63;
    maxLength(path, maxLen, {message: $localize`Password must be no longer than ${maxLen} characters.`});
};

/** A required password. */
export const requiredPassword = (path: SchemaPath<string>) => {
    password(path);
    required(path, {message: $localize`Please enter a password.`});
};

/** A strong password, required or options. */
export const strongPassword = (path: SchemaPath<string>, isRequired = true) => {
    if (isRequired) {
        requiredPassword(path);
    } else {
        password(path);
    }
    const minLen = 8;
    minLength(path, minLen,                                   {message: $localize`Password must be at least ${minLen} characters long.`});
    pattern  (path, /[A-Z]/,                                  {message: $localize`Password must contain an uppercase letter (A-Z).`});
    pattern  (path, /[a-z]/,                                  {message: $localize`Password must contain a lowercase letter (a-z).`});
    pattern  (path, /[-\d!"#$%&'()*+,./:;<=>?@[\\\]^_`{|}~]/, {message: $localize`Password must contain a digit or a special symbol.`});
};
