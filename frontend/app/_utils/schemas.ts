import { email, maxLength, minLength, pattern, required, SchemaPath } from '@angular/forms/signals';

/**
 * Declarations for custom signal form validations and validations schemas.
 */
export class Schemas {

    /** An email. */
    static email(path: SchemaPath<string>, isRequired = true) {
        if (isRequired) {
            required(path);
        }
        email(path);
        minLength(path, 6);
        maxLength(path, 254);
    };

    /** A simple password. */
    static password(path: SchemaPath<string>, isRequired = true) {
        const maxLen = 63;
        if (isRequired) {
            required(path, {message: $localize`Please enter a password.`});
        }
        maxLength(path, maxLen, {message: $localize`Password must be no longer than ${maxLen} characters.`});
    };

    /** A strong password. */
    static strongPassword(path: SchemaPath<string>, isRequired = true) {
        const minLen = 8;
        this.password(path, isRequired);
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

    /** A hostname with an optional port. */
    static host(path: SchemaPath<string>) {
        const maxLen = 259;
        maxLength(path, maxLen);
        pattern(
            path,
            /^([a-z\d]|[a-z\d][-a-z\d]{0,61}[a-z\d])(\.([a-z\d]|[a-z\d][-a-z\d]{0,61}[a-z\d]))*(:\d{1,5})?$/,
            {
                when: ({value}) => value().length <= maxLen,
                message: $localize`Please enter a valid domain host.`,
            });
    }

    /** A URL, optionally enforcing HTTPS. */
    static url(path: SchemaPath<string>, forceHttps: boolean) {
        if (forceHttps) {
            pattern(path, /^https:\/\/.{1,2076}$/, {message: $localize`Please enter a valid, secure URL.`});
        } else {
            pattern(path, /^https?:\/\/.{1,2076}$/, {message: $localize`Please enter a valid URL.`});
        }
    }

    /** A page path on a domain. */
    static pagePath(path: SchemaPath<string>, isRequired = true) {
        if (isRequired) {
            required(path);
        }
        pattern(path, /^\//, {message: $localize`Page path must begin with a "/".`});
        maxLength(path, 2075);
    }
}
