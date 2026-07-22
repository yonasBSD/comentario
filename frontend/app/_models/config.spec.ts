import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import {
    ConfigKeyDomainDefaultsPrefix,
    DomainConfigItemKey,
    DynamicConfig,
    InstanceConfigItemKey,
} from './config';

describe('DynamicConfig', () => {

    it('is created without items', () => {
        const cfg = new DynamicConfig();
        expect(cfg.byKey).toEqual({});
        expect(cfg.bySection).toEqual({});
    });

    it('sorts and maps items', () => {
        const cfg = new DynamicConfig([
            {key: 'foo', value: '10', section: 'one'},
            {key: 'bar', value: '20', section: 'one'},
            {key: 'baz', value: '30', section: 'three'},
            {key: 'bax', value: '33', section: 'three'},
            {key: 'bay', value: '35', section: 'three'},
            {key: 'buz', value: '40', section: 'two'},
            {key: 'far', value: '50', section: 'one'},
        ]);

        // Verify items by key
        expect(cfg.byKey).toEqual({
            bar: expect.objectContaining({key: 'bar', value: '20', section: 'one'}),
            bax: expect.objectContaining({key: 'bax', value: '33', section: 'three'}),
            bay: expect.objectContaining({key: 'bay', value: '35', section: 'three'}),
            baz: expect.objectContaining({key: 'baz', value: '30', section: 'three'}),
            buz: expect.objectContaining({key: 'buz', value: '40', section: 'two'}),
            far: expect.objectContaining({key: 'far', value: '50', section: 'one'}),
            foo: expect.objectContaining({key: 'foo', value: '10', section: 'one'}),
        });

        // Verify section order, and orders within sections
        expect(Object.keys(cfg.bySection)).toEqual(['one', 'three', 'two']);
        expect(cfg.bySection.one  .map(i => i.key)).toEqual(['bar', 'far', 'foo']);
        expect(cfg.bySection.three.map(i => i.key)).toEqual(['bax', 'bay', 'baz']);
        expect(cfg.bySection.two  .map(i => i.key)).toEqual(['buz']);

        // Verify items by section
        expect(cfg.bySection).toEqual({
            one: [
                expect.objectContaining({key: 'bar', value: '20', section: 'one'}),
                expect.objectContaining({key: 'far', value: '50', section: 'one'}),
                expect.objectContaining({key: 'foo', value: '10', section: 'one'}),
            ],
            three: [
                expect.objectContaining({key: 'bax', value: '33', section: 'three'}),
                expect.objectContaining({key: 'bay', value: '35', section: 'three'}),
                expect.objectContaining({key: 'baz', value: '30', section: 'three'}),
            ],
            two: [
                expect.objectContaining({key: 'buz', value: '40', section: 'two'}),
            ],
        });
    });

    it('returns item by key', () => {
        const i1 = {key: DomainConfigItemKey.commentDeletionAuthor, value: 'x'};
        const i2 = {key: InstanceConfigItemKey.authSignupEnabled,   value: 'y'};
        const cfg = new DynamicConfig([i1, i2]);
        expect(cfg.get(DomainConfigItemKey.commentDeletionAuthor))  .toEqual(expect.objectContaining(i1));
        expect(cfg.get(InstanceConfigItemKey.authSignupEnabled))    .toEqual(expect.objectContaining(i2));
        expect(cfg.get(InstanceConfigItemKey.authSignupConfirmUser)).toBeUndefined();
    });

    it('returns undefined from get() when there are no items', () => {
        expect(new DynamicConfig().get(DomainConfigItemKey.commentDeletionAuthor)).toBeUndefined();
    });

    describe('items', () => {

        it('is empty for a config without items', () => {
            expect(new DynamicConfig().items).toEqual([]);
        });

        it('returns all items ordered by section, then key', () => {
            const cfg = new DynamicConfig([
                {key: 'foo', value: '10', section: 'one'},
                {key: 'bar', value: '20', section: 'one'},
                {key: 'baz', value: '30', section: 'three'},
            ]);
            expect(cfg.items.map(i => i.key)).toEqual(['bar', 'foo', 'baz']);
        });
    });

    describe('sections', () => {

        it('is empty for a config without items', () => {
            expect(new DynamicConfig().sections).toEqual([]);
        });

        it('returns section keys in order', () => {
            const cfg = new DynamicConfig([
                {key: 'foo', value: '10', section: 'one'},
                {key: 'baz', value: '30', section: 'three'},
                {key: 'buz', value: '40', section: 'two'},
            ]);
            expect(cfg.sections).toEqual(['one', 'three', 'two']);
        });

        it('groups items lacking a section under the empty key', () => {
            const cfg = new DynamicConfig([{key: 'foo', value: '10'}]);
            expect(cfg.sections).toEqual(['']);
            expect(cfg.bySection[''].map(i => i.key)).toEqual(['foo']);
        });
    });

    describe('clone', () => {

        it('produces an equal but independent copy', () => {
            const cfg   = new DynamicConfig([{key: 'foo', value: '10', section: 'one', datatype: 'int'}]);
            const clone = cfg.clone();

            // Same content
            expect(clone.items.map(i => i.key)).toEqual(['foo']);
            expect(clone.get('foo' as never).value).toBe('10');

            // Independent instances
            expect(clone).not.toBe(cfg);
            expect(clone.get('foo' as never)).not.toBe(cfg.get('foo' as never));

            // Mutating the clone does not affect the original
            clone.get('foo' as never).value = '99';
            expect(cfg.get('foo' as never).value).toBe('10');
        });

        it('clones an empty config', () => {
            expect(new DynamicConfig().clone().items).toEqual([]);
        });
    });

    describe('toDomainDefaults', () => {

        it('keeps only prefixed items, strips the prefix, and uses the value as default', () => {
            const cfg = new DynamicConfig([
                {key: InstanceConfigItemKey.authSignupEnabled,              value: 'true', datatype: 'bool'},
                {key: InstanceConfigItemKey.domainDefaultsEnableRss,        value: 'true', datatype: 'bool'},
                {key: InstanceConfigItemKey.domainDefaultsMaxCommentLength, value: '4096', datatype: 'int'},
            ]);

            const dd = cfg.toDomainDefaults();

            // Only the domain-default items survive, with the prefix removed
            expect(dd.items.map(i => i.key).sort()).toEqual(
                [DomainConfigItemKey.enableRss, DomainConfigItemKey.maxCommentLength].sort());

            // The instance value becomes the default value of the domain-default item
            const rss = dd.get(DomainConfigItemKey.enableRss);
            expect(rss.value)       .toBe('true');
            expect(rss.defaultValue).toBe('true');

            const maxLen = dd.get(DomainConfigItemKey.maxCommentLength);
            expect(maxLen.defaultValue).toBe('4096');
        });

        it('returns an empty config when there are no domain-default items', () => {
            const cfg = new DynamicConfig([{key: InstanceConfigItemKey.authSignupEnabled, value: 'true'}]);
            expect(cfg.toDomainDefaults().items).toEqual([]);
        });

        it('recognises the exported prefix', () => {
            const key = ConfigKeyDomainDefaultsPrefix + 'some.custom.key';
            const cfg = new DynamicConfig([{key, value: 'v'}]);
            expect(cfg.toDomainDefaults().items.map(i => i.key)).toEqual(['some.custom.key']);
        });
    });

    describe('toModel', () => {

        it('is empty for a config without items', () => {
            expect(new DynamicConfig().toModel()).toEqual({});
        });

        it('maps each item key to its typed value', () => {
            const cfg = new DynamicConfig([
                {key: 'b', value: 'true', datatype: 'bool',   section: 's'},
                {key: 'i', value: '42',   datatype: 'int',    section: 's'},
                {key: 's', value: 'text', datatype: 'string', section: 's'},
            ]);
            expect(cfg.toModel()).toEqual({b: true, i: 42, s: 'text'});
        });
    });

    describe('updateFromModel', () => {

        it('updates values of items present in the model', () => {
            const cfg = new DynamicConfig([
                {key: 'b', value: 'false', datatype: 'bool', section: 's'},
                {key: 'i', value: '1',     datatype: 'int',  section: 's'},
            ]);
            cfg.updateFromModel({b: true, i: 99});
            expect(cfg.get('b' as never).value).toBe('true');
            expect(cfg.get('i' as never).value).toBe('99');
        });

        it('ignores model keys not present in the config', () => {
            const cfg = new DynamicConfig([{key: 'i', value: '1', datatype: 'int', section: 's'}]);
            cfg.updateFromModel({i: 5, unknown: 100});
            expect(cfg.get('i' as never).value).toBe('5');
            expect(cfg.get('unknown' as never)).toBeUndefined();
        });

        it('leaves items untouched when they are absent from the model', () => {
            const cfg = new DynamicConfig([
                {key: 'i', value: '1', datatype: 'int', section: 's'},
                {key: 'j', value: '2', datatype: 'int', section: 's'},
            ]);
            cfg.updateFromModel({i: 5});
            expect(cfg.get('i' as never).value).toBe('5');
            expect(cfg.get('j' as never).value).toBe('2');
        });

        it('round-trips through toModel()', () => {
            const cfg = new DynamicConfig([
                {key: 'b', value: 'false', datatype: 'bool', section: 's'},
                {key: 'i', value: '1',     datatype: 'int',  section: 's'},
            ]);
            const model = cfg.toModel();
            model.b = true;
            model.i = 7;
            cfg.updateFromModel(model);
            expect(cfg.toModel()).toEqual({b: true, i: 7});
        });
    });

    describe('buildSchema', () => {

        /** Build a signal form for the given config within an injection context. */
        const makeForm = (cfg: DynamicConfig) =>
            TestBed.runInInjectionContext(() =>
                form(signal(cfg.toModel()), cfg.buildSchema()));

        it('applies required/min/max validators to int items only', () => {
            const cfg = new DynamicConfig([
                {key: 'num', value: '5', datatype: 'int', min: 2, max: 10, section: 's'},
                {key: 'str', value: 'x', datatype: 'string', section: 's'},
            ]);
            const f = makeForm(cfg);

            // The int field carries the constraints
            expect(f['num']().required()).toBe(true);
            expect(f['num']().min!()).toBe(2);
            expect(f['num']().max!()).toBe(10);

            // The string field is unconstrained
            expect(f['str']().required()).toBe(false);
        });

        it('defaults min to 0 and max to a large value when unspecified', () => {
            const cfg = new DynamicConfig([{key: 'num', value: '5', datatype: 'int', section: 's'}]);
            const f = makeForm(cfg);
            expect(f['num']().min!()).toBe(0);
            expect(f['num']().max!()).toBe(2 ** 32);
        });

        it('marks a below-minimum value as invalid', () => {
            const cfg = new DynamicConfig([{key: 'num', value: '5', datatype: 'int', min: 3, max: 10, section: 's'}]);
            const f = makeForm(cfg);
            expect(f['num']().valid()).toBe(true);

            f['num']().value.set(1);
            expect(f['num']().valid()).toBe(false);
            expect(f['num']().errors().length).toBeGreaterThan(0);
        });

        it('marks an above-maximum value as invalid', () => {
            const cfg = new DynamicConfig([{key: 'num', value: '5', datatype: 'int', min: 0, max: 10, section: 's'}]);
            const f = makeForm(cfg);

            f['num']().value.set(1000);
            expect(f['num']().valid()).toBe(false);
        });

        it('supports dotted keys as model properties', () => {
            const cfg = new DynamicConfig([
                {key: InstanceConfigItemKey.authLoginLocalMaxAttempts, value: '10', datatype: 'int', min: 1, max: 100, section: 's'},
            ]);
            const f = makeForm(cfg);
            expect(f[InstanceConfigItemKey.authLoginLocalMaxAttempts]().required()).toBe(true);
            expect(f[InstanceConfigItemKey.authLoginLocalMaxAttempts]().min!()).toBe(1);
        });
    });
});

