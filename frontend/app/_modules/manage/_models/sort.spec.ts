import { Sort } from './sort';

describe('Sort', () => {

    let sort: Sort<string>;

    const expectSpec = (prop: string, desc: boolean) => {
        expect(sort).toBeTruthy();
        expect(sort.spec().property).toBe(prop);
        expect(sort.spec().descending).toBe(desc);
    };

    it('creates an instance with defaults', () => {
        sort = new Sort(['ABC', 'XYZ'], 'XYZ', false);
        expect(sort).toBeTruthy();
        expectSpec('XYZ', false);
    });

    describe('apply', () => {

        beforeEach(() => sort = new Sort(['ABC', 'XYZ'], 'XYZ', false));

        it('toggles sort direction if called with the same property', () => {
            sort.apply('XYZ');
            expectSpec('XYZ', true);
        });

        it('resets sort direction and property if called with the different property', () => {
            sort.apply('ABC');
            expectSpec('ABC', false);
        });

        it('keeps default sort if called with null', () => {
            sort.apply(null);
            expectSpec('XYZ', false);
        });

        it('keeps default sort if called with undefined', () => {
            sort.apply(undefined);
            expectSpec('XYZ', false);
        });
    });
});
