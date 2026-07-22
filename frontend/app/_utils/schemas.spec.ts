import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, SchemaPath, ValidationError } from '@angular/forms/signals';
import { Schemas } from './schemas';

describe('Schemas', () => {

    /** Build a single-field form applying the given schema to a string value, and return the field's validation errors. */
    const errorsFor = (applySchema: (p: SchemaPath<string>) => void, value: string): ValidationError.WithFieldTree[] => {
        const model = signal(value);
        const f = TestBed.runInInjectionContext(() => form(model, applySchema));
        return f().errors();
    };

    /** Return the sorted list of distinct error kinds produced for the given value. */
    const kindsFor = (applySchema: (p: SchemaPath<string>) => void, value: string): string[] =>
        [...new Set(errorsFor(applySchema, value).map(e => e.kind))].sort();

    /** Return the list of error messages produced for the given value. */
    const messagesFor = (applySchema: (p: SchemaPath<string>) => void, value: string): (string | undefined)[] =>
        errorsFor(applySchema, value).map(e => e.message);

    describe('email', () => {

        [
            {name: 'empty, required',     value: '',                               want: ['required']},
            {name: 'blanks, required',    value: '   ',                            want: ['email', 'minLength']},
            {name: 'not an email',        value: 'notanemail',                     want: ['email']},
            {name: 'too short but valid', value: 'a@b.c',                          want: ['minLength']},
            {name: 'valid',               value: 'test@example.com',               want: []},
            // A value over the length cap also fails Angular's email regex, which bounds the total length to 254
            {name: 'too long',            value: `${'a'.repeat(250)}@example.com`, want: ['email', 'maxLength']},
        ]
            .forEach(t => it(`given ${t.name}, yields ${JSON.stringify(t.want)}`, () =>
                expect(kindsFor(p => Schemas.email(p), t.value)).toEqual(t.want)));

        it('does not require a value when isRequired is false', () =>
            expect(kindsFor(p => Schemas.email(p, false), '')).toEqual([]));

        it('still validates the format when isRequired is false', () =>
            expect(kindsFor(p => Schemas.email(p, false), 'notanemail')).toEqual(['email']));
    });

    describe('password', () => {

        it('requires a value with a custom message', () => {
            expect(kindsFor(p => Schemas.password(p), '')).toEqual(['required']);
            expect(messagesFor(p => Schemas.password(p), '')).toEqual(['Please enter a password.']);
        });

        it('does not require a value when isRequired is false', () =>
            expect(kindsFor(p => Schemas.password(p, false), '')).toEqual([]));

        it('accepts a value of the maximum length (63)', () =>
            expect(kindsFor(p => Schemas.password(p), 'x'.repeat(63))).toEqual([]));

        it('rejects a value longer than 63 characters', () => {
            expect(kindsFor(p => Schemas.password(p), 'x'.repeat(64))).toEqual(['maxLength']);
            expect(messagesFor(p => Schemas.password(p), 'x'.repeat(64)))
                .toEqual(['Password must be no longer than 63 characters.']);
        });
    });

    describe('strongPassword', () => {

        it('requires a value', () =>
            expect(kindsFor(p => Schemas.strongPassword(p), '')).toEqual(['required']));

        it('does not require a value when isRequired is false', () =>
            expect(kindsFor(p => Schemas.strongPassword(p, false), '')).toEqual([]));

        it('accepts a valid strong password', () =>
            expect(kindsFor(p => Schemas.strongPassword(p), 'Abcdefg1')).toEqual([]));

        it('accepts a special symbol in place of a digit', () =>
            expect(kindsFor(p => Schemas.strongPassword(p), 'Abcdefg!')).toEqual([]));

        it('rejects a password shorter than 8 characters', () =>
            expect(messagesFor(p => Schemas.strongPassword(p), 'Abc1'))
                .toContain('Password must be at least 8 characters long.'));

        it('rejects a password without an uppercase letter', () =>
            expect(messagesFor(p => Schemas.strongPassword(p), 'abcdefg1'))
                .toContain('Password must contain an uppercase letter (A-Z).'));

        it('rejects a password without a lowercase letter', () =>
            expect(messagesFor(p => Schemas.strongPassword(p), 'ABCDEFG1'))
                .toContain('Password must contain a lowercase letter (a-z).'));

        it('rejects a password without a digit or special symbol', () =>
            expect(messagesFor(p => Schemas.strongPassword(p), 'Abcdefgh'))
                .toContain('Password must contain a digit or a special symbol.'));

        it('reports every failing rule at once', () =>
            expect(messagesFor(p => Schemas.strongPassword(p), 'aaaa')).toEqual(expect.arrayContaining([
                'Password must be at least 8 characters long.',
                'Password must contain an uppercase letter (A-Z).',
                'Password must contain a digit or a special symbol.',
            ])));
    });

    describe('fullName', () => {

        [
            {name: 'empty',              value: '',             want: ['required']},
            {name: 'single character',   value: 'A',            want: ['minLength']},
            {name: 'two characters',     value: 'Ab',           want: []},
            {name: 'maximum length',     value: 'x'.repeat(63), want: []},
            {name: 'too long',           value: 'x'.repeat(64), want: ['maxLength']},
        ]
            .forEach(t => it(`given ${t.name}, yields ${JSON.stringify(t.want)}`, () =>
                expect(kindsFor(p => Schemas.fullName(p), t.value)).toEqual(t.want)));
    });

    describe('host', () => {

        [
            {name: 'empty',                    value: '',                   want: []},
            {name: 'simple domain',            value: 'example.com',        want: []},
            {name: 'single label',             value: 'localhost',          want: []},
            {name: 'sub-domain',               value: 'a.b.example.com',    want: []},
            {name: 'domain with port',         value: 'example.com:8080',   want: []},
            {name: 'uppercase letters',        value: 'Example.com',        want: ['pattern']},
            {name: 'underscore',               value: 'foo_bar.com',        want: ['pattern']},
            {name: 'trailing dot',             value: 'example.com.',       want: ['pattern']},
            {name: 'six-digit port',           value: 'example.com:123456', want: ['pattern']},
        ]
            .forEach(t => it(`given ${t.name}, yields ${JSON.stringify(t.want)}`, () =>
                expect(kindsFor(p => Schemas.host(p), t.value)).toEqual(t.want)));

        it('reports only maxLength (not pattern) for an over-long value', () =>
            expect(kindsFor(p => Schemas.host(p), `${'a'.repeat(260)}.com`)).toEqual(['maxLength']));
    });

    describe('url', () => {

        describe('forceHttps = false', () => {
            [
                {name: 'empty',        value: '',                want: []},
                {name: 'http URL',     value: 'http://foo.bar',  want: []},
                {name: 'https URL',    value: 'https://foo.bar', want: []},
                {name: 'ftp URL',      value: 'ftp://foo.bar',   want: ['pattern']},
                {name: 'no scheme',    value: 'foo.bar',         want: ['pattern']},
            ]
                .forEach(t => it(`given ${t.name}, yields ${JSON.stringify(t.want)}`, () =>
                    expect(kindsFor(p => Schemas.url(p, false), t.value)).toEqual(t.want)));
        });

        describe('forceHttps = true', () => {
            [
                {name: 'https URL',    value: 'https://foo.bar', want: []},
                {name: 'http URL',     value: 'http://foo.bar',  want: ['pattern']},
                {name: 'scheme only',  value: 'https://',        want: ['pattern']},
            ]
                .forEach(t => it(`given ${t.name}, yields ${JSON.stringify(t.want)}`, () =>
                    expect(kindsFor(p => Schemas.url(p, true), t.value)).toEqual(t.want)));
        });
    });

    describe('pagePath', () => {

        [
            {name: 'empty',              value: '',                     want: ['required']},
            {name: 'no leading slash',   value: 'foo',                  want: ['pattern']},
            {name: 'valid path',         value: '/foo/bar',             want: []},
            {name: 'root path',          value: '/',                    want: []},
            {name: 'too long',           value: `/${'a'.repeat(2075)}`, want: ['maxLength']},
        ]
            .forEach(t => it(`given ${t.name}, yields ${JSON.stringify(t.want)}`, () =>
                expect(kindsFor(p => Schemas.pagePath(p), t.value)).toEqual(t.want)));

        it('does not require a value when isRequired is false', () =>
            expect(kindsFor(p => Schemas.pagePath(p, false), '')).toEqual([]));
    });
});
