import { CommentParentMap } from './comment-card';
import { Comment } from './models';

describe('CommentParentMap', () => {

    /** Make up a comment with the given ID and parent ID. */
    const comment = (id: string, parentId?: string): Comment => ({
        id,
        parentId,
        pageId:      'page',
        markdown:    `Comment ${id}`,
        html:        `<p>Comment ${id}</p>`,
        score:       0,
        isSticky:    false,
        isApproved:  true,
        isPending:   false,
        isDeleted:   false,
        createdTime: '2024-01-01T00:00:00Z',
        direction:   0,
    });

    const root     = comment('root');
    const child    = comment('child', 'root');
    const grandkid = comment('grandkid', 'child');

    let map: CommentParentMap;

    beforeEach(() => {
        map = new CommentParentMap();

        // Refill with copies: the map stores the very instances it's given, so the tests would otherwise mutate the
        // comments shared by all of them
        map.refill([{...root}, {...child}, {...grandkid}]);
    });

    describe('commentCount', () => {

        it('counts the comments recursively', () => expect(map.commentCount).toBe(3));

        it('returns 0 for an empty map', () => expect(new CommentParentMap().commentCount).toBe(0));

        // Orphans are still stored in the map, they just never get rendered
        it('ignores a comment whose parent isn\'t in the map', () => {
            map.put(comment('orphan', 'ghost'));
            expect(map.commentCount).toBe(3);
        });
    });

    describe('put', () => {

        it('adds a root comment', () => {
            map.put(comment('newbie'));
            expect(map.commentCount).toBe(4);
            expect(map.findById('newbie')).toBeDefined();
        });

        it('adds a reply to a comment without children yet', () => {
            map.put(comment('newbie', 'grandkid'));
            expect(map.commentCount).toBe(4);
            expect(map.findById('newbie')).toBeDefined();
        });

        it('replaces a comment already stored under the same ID', () => {
            map.put({...comment('child', 'root'), html: '<p>Updated</p>'});
            expect(map.commentCount).toBe(3);
            expect(map.findById('child')?.html).toBe('<p>Updated</p>');

            // The replies of the replaced comment survive
            expect(map.findById('grandkid')).toBeDefined();
        });

        it('retains the card of the comment it replaces', () => {
            const card = {} as never;
            map.findById('child')!.card = card;
            map.put(comment('child', 'root'));
            expect(map.findById('child')?.card).toBe(card);
        });

        it('adds to an empty map', () => {
            const m = new CommentParentMap();
            m.put(root);
            expect(m.commentCount).toBe(1);
        });

        it('appends to the existing siblings', () => {
            map.put(comment('newbie', 'root'));
            expect(map.getListFor('root', false).map(c => c.id)).toEqual(['child', 'newbie']);
        });
    });

    describe('getListFor', () => {

        it('returns the root list for an undefined or null parent ID', () => {
            expect(map.getListFor(undefined, false).map(c => c.id)).toEqual(['root']);
            expect(map.getListFor(null,      false).map(c => c.id)).toEqual(['root']);
        });

        it('returns the child list for a known parent ID', () => {
            expect(map.getListFor('root', false).map(c => c.id)).toEqual(['child']);
        });

        it('returns a detached list for an unknown parent ID when updating isn\'t allowed', () => {
            map.getListFor('nonexistent', false).push(comment('newbie', 'nonexistent'));

            // The map was left alone, so the comment went nowhere
            expect(map.getListFor('nonexistent', false)).toHaveLength(0);
            expect(map.findById('newbie')).toBeUndefined();
        });

        it('stores an empty list for an unknown parent ID when updating is allowed', () => {
            map.getListFor('nonexistent', true).push(comment('newbie', 'nonexistent'));

            // The list is part of the map now, so the comment landed in it
            expect(map.getListFor('nonexistent', false).map(c => c.id)).toEqual(['newbie']);
            expect(map.findById('newbie')).toBeDefined();
        });

        it('initialises an empty map when updating is allowed', () => {
            const m = new CommentParentMap();
            m.getListFor(undefined, true).push(root);
            expect(m.commentCount).toBe(1);
        });

        it('returns an empty list for an empty map when updating isn\'t allowed', () => {
            expect(new CommentParentMap().getListFor(undefined, false)).toHaveLength(0);
        });
    });

    describe('findById', () => {

        it('finds a root comment', () => expect(map.findById('root')?.id).toBe('root'));

        it('finds a nested comment', () => expect(map.findById('grandkid')?.id).toBe('grandkid'));

        it('finds an orphaned comment', () => {
            map.put(comment('orphan', 'ghost'));
            expect(map.findById('orphan')?.id).toBe('orphan');
        });

        it('returns undefined for an unknown ID', () => expect(map.findById('nonexistent')).toBeUndefined());

        it('returns undefined for an empty map', () => expect(new CommentParentMap().findById('root')).toBeUndefined());
    });

    describe('refill', () => {

        it('groups the comments by their parent', () => {
            expect(map.getListFor(undefined, false).map(c => c.id)).toEqual(['root']);
            expect(map.getListFor('root',    false).map(c => c.id)).toEqual(['child']);
            expect(map.getListFor('child',   false).map(c => c.id)).toEqual(['grandkid']);
        });

        it('keeps the original order of the comments sharing a parent', () => {
            map.refill([root, comment('b', 'root'), comment('a', 'root')]);
            expect(map.getListFor('root', false).map(c => c.id)).toEqual(['b', 'a']);
        });

        it('discards the previous content', () => {
            map.refill([comment('other')]);
            expect(map.commentCount)     .toBe(1);
            expect(map.findById('root')) .toBeUndefined();
            expect(map.findById('child')).toBeUndefined();
        });

        it('empties the map when given undefined', () => {
            map.refill(undefined);
            expect(map.commentCount)    .toBe(0);
            expect(map.findById('root')).toBeUndefined();
        });

        it('empties the map when given an empty list', () => {
            map.refill([]);
            expect(map.commentCount).toBe(0);
        });
    });

    describe('replaceComment', () => {

        it('overrides the given properties, retaining the rest', () => {
            const c = map.replaceComment('child', 'root', {html: '<p>Updated</p>'});
            expect(c?.id)      .toBe('child');
            expect(c?.html)    .toBe('<p>Updated</p>');
            expect(c?.markdown).toBe('Comment child');

            // The returned clone is the one stored in the map
            expect(map.findById('child')).toBe(c);
        });

        it('stores a new instance in place of the original', () => {
            const orig = map.findById('child');
            expect(map.replaceComment('child', 'root', {})).not.toBe(orig);
        });

        it('retains the replies of the replaced comment', () => {
            map.replaceComment('child', 'root', {html: '<p>Updated</p>'});
            expect(map.commentCount)         .toBe(3);
            expect(map.findById('grandkid')) .toBeDefined();
        });

        it('carries the card over to the clone', () => {
            const card = {} as never;
            map.findById('child')!.card = card;
            expect(map.replaceComment('child', 'root', {html: ''})?.card).toBe(card);
        });

        it('returns undefined, leaving the map alone, when the comment isn\'t found', () => {
            expect(map.replaceComment('nonexistent', 'root', {html: '<p>Updated</p>'})).toBeUndefined();
            expect(map.commentCount).toBe(3);
        });

        it('returns undefined for a comment stored under another parent', () => {
            expect(map.replaceComment('child', 'grandkid', {html: '<p>Updated</p>'})).toBeUndefined();
            expect(map.findById('child')?.html).toBe('<p>Comment child</p>');
        });

        it('returns undefined for an empty map', () => {
            expect(new CommentParentMap().replaceComment('root', undefined, {html: ''})).toBeUndefined();
        });
    });

    describe('remove', () => {

        it('removes the comment together with its children', () => {
            map.remove(child);
            expect(map.commentCount).toBe(1);
            expect(map.findById('child'))   .toBeUndefined();
            expect(map.findById('grandkid')).toBeUndefined();
        });

        it('removes a root comment', () => {
            map.remove(root);
            expect(map.commentCount).toBe(0);
            expect(map.findById('root')).toBeUndefined();
        });

        // A live update replaces the stored comment with an updated clone, so the instance the caller holds can well be
        // an outdated one by the time the comment is getting removed
        it('removes a comment replaced with a clone in the meantime', () => {
            map.replaceComment('child', 'root', {html: '<p>Updated</p>'});
            map.remove(child);
            expect(map.commentCount).toBe(1);
            expect(map.findById('child'))   .toBeUndefined();
            expect(map.findById('grandkid')).toBeUndefined();
        });

        it('ignores a comment that isn\'t in the map', () => {
            map.remove(comment('whatever', 'root'));
            expect(map.commentCount).toBe(3);
        });

        it('ignores a comment whose parent isn\'t in the map', () => {
            map.remove(comment('whatever', 'nonexistent'));
            expect(map.commentCount).toBe(3);
        });

        it('ignores an empty map', () => {
            const m = new CommentParentMap();
            m.remove(root);
            expect(m.commentCount).toBe(0);
        });

        it('leaves the siblings of the removed comment in place', () => {
            map.put(comment('newbie', 'root'));
            map.remove(child);
            expect(map.getListFor('root', false).map(c => c.id)).toEqual(['newbie']);
        });
    });
});
