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
        map.refill([root, child, grandkid]);
    });

    describe('commentCount', () => {

        it('counts the comments recursively', () => expect(map.commentCount).toBe(3));

        it('returns 0 for an empty map', () => expect(new CommentParentMap().commentCount).toBe(0));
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
    });
});
