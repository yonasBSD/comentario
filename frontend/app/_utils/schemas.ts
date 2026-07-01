import { email, maxLength, minLength, pattern, required, SchemaPath } from '@angular/forms/signals';

/**
 * Declarations for custom signal form validations and validations schemas.
 */
export class Schemas {

    /** An email, optionally required. */
    static email(path: SchemaPath<string>, isRequired = true) {
        if (isRequired) {
            required(path);
        }
        email(path);
        minLength(path, 6);
        maxLength(path, 254);
    };

    /** A simple, not required password. */
    static password(path: SchemaPath<string>) {
        const maxLen = 63;
        maxLength(path, maxLen, {message: $localize`Password must be no longer than ${maxLen} characters.`});
    };

    /** A required password. */
    static requiredPassword(path: SchemaPath<string>) {
        this.password(path);
        required(path, {message: $localize`Please enter a password.`});
    };

    /** A strong password, optionally required. */
    static strongPassword(path: SchemaPath<string>, isRequired = true) {
        if (isRequired) {
            this.requiredPassword(path);
        } else {
            this.password(path);
        }
        const minLen = 8;
        minLength(path, minLen,                                   {message: $localize`Password must be at least ${minLen} characters long.`});
        pattern  (path, /[A-Z]/,                                  {message: $localize`Password must contain an uppercase letter (A-Z).`});
        pattern  (path, /[a-z]/,                                  {message: $localize`Password must contain a lowercase letter (a-z).`});
        pattern  (path, /[-\d!"#$%&'()*+,./:;<=>?@[\\\]^_`{|}~]/, {message: $localize`Password must contain a digit or a special symbol.`});
    };

    /** A full name of the user, required. */
    static fullName(path: SchemaPath<string>) {
        required(path);
        minLength(path, 2);
        maxLength(path, 63);
    }
}
