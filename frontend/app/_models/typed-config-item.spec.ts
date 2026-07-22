import { TypedConfigItem } from './typed-config-item';

describe('TypedConfigItem', () => {

    it('is created', () => {
        expect(new TypedConfigItem({key: 'foo', value: 'bar'})).toBeTruthy();
    });

    it('copies over the source properties', () => {
        const item = new TypedConfigItem({
            key:          'foo.bar',
            value:        '42',
            datatype:     'int',
            updatedTime:  '2026-07-22T00:00:00Z',
            userUpdated:  'user-id',
            defaultValue: '13',
            section:      'sec',
            min:          1,
            max:          100,
        });
        expect(item.key)         .toBe('foo.bar');
        expect(item.value)       .toBe('42');
        expect(item.datatype)    .toBe('int');
        expect(item.updatedTime) .toBe('2026-07-22T00:00:00Z');
        expect(item.userUpdated) .toBe('user-id');
        expect(item.defaultValue).toBe('13');
        expect(item.section)     .toBe('sec');
        expect(item.min)         .toBe(1);
        expect(item.max)         .toBe(100);
    });

    describe('controlName', () => {

        it('replaces all dots with underscores', () => {
            expect(new TypedConfigItem({key: 'a.b.c', value: ''}).controlName).toBe('a_b_c');
        });

        it('leaves dotless keys unchanged', () => {
            expect(new TypedConfigItem({key: 'foobar', value: ''}).controlName).toBe('foobar');
        });
    });

    describe('val getter', () => {

        [
            {datatype: 'bool',    value: 'true',  want: true},
            {datatype: 'bool',    value: 'false', want: false},
            {datatype: 'bool',    value: '',      want: false},
            {datatype: 'bool',    value: 'yes',   want: false},
            {datatype: 'int',     value: '42',    want: 42},
            {datatype: 'int',     value: '-7',    want: -7},
            {datatype: 'int',     value: '',      want: 0},
            {datatype: 'string',  value: 'hello', want: 'hello'},
            {datatype: 'string',  value: '',      want: ''},
            {datatype: undefined, value: 'x',     want: 'x'},
        ]
            .forEach(t =>
                it(`converts value '${t.value}' of datatype '${t.datatype}' to ${JSON.stringify(t.want)}`, () => {
                    const item = new TypedConfigItem({key: 'k', value: t.value, datatype: t.datatype as never});
                    expect(item.val).toBe(t.want);
                }));
    });

    describe('val setter', () => {

        [
            {datatype: 'bool',    set: true,  want: 'true'},
            {datatype: 'bool',    set: false, want: 'false'},
            {datatype: 'bool',    set: 0,     want: 'false'},
            {datatype: 'bool',    set: 1,     want: 'true'},
            {datatype: 'int',     set: 42,    want: '42'},
            {datatype: 'int',     set: 0,     want: '0'},
            {datatype: 'string',  set: 'foo', want: 'foo'},
            {datatype: undefined, set: 'bar', want: 'bar'},
        ]
            .forEach(t =>
                it(`stores value ${JSON.stringify(t.set)} of datatype '${t.datatype}' as '${t.want}'`, () => {
                    const item = new TypedConfigItem({key: 'k', value: '', datatype: t.datatype as never});
                    item.val = t.set as never;
                    expect(item.value).toBe(t.want);
                }));

        it('round-trips through the getter', () => {
            const item = new TypedConfigItem({key: 'k', value: '', datatype: 'int'});
            item.val = 123;
            expect(item.val).toBe(123);
        });
    });

    describe('defaultVal getter', () => {

        it('converts the default value using the datatype', () => {
            expect(new TypedConfigItem({key: 'k', value: '', datatype: 'bool',   defaultValue: 'true'}).defaultVal).toBe(true);
            expect(new TypedConfigItem({key: 'k', value: '', datatype: 'int',    defaultValue: '9'})   .defaultVal).toBe(9);
            expect(new TypedConfigItem({key: 'k', value: '', datatype: 'string', defaultValue: 'd'})   .defaultVal).toBe('d');
        });

        it('returns empty string for a missing string default', () => {
            expect(new TypedConfigItem({key: 'k', value: '', datatype: 'string'}).defaultVal).toBe('');
        });

        it('returns false for a missing bool default', () => {
            expect(new TypedConfigItem({key: 'k', value: '', datatype: 'bool'}).defaultVal).toBe(false);
        });
    });
});
