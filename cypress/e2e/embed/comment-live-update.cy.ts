import { COOKIES, DomainConfigKey, DOMAINS, TEST_PATHS, USERS } from '../../support/cy-utils';

context('Live comment update', () => {

    const domainId = DOMAINS.localhost.id;
    const pagePath = TEST_PATHS.comments;

    beforeEach(cy.backendReset);

    it('updates comments for anonymous user', () => {
        cy.testSiteVisit(pagePath);
        cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
        cy.commentTree('html', 'author', 'score', 'sticky')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                `);

        // Add a comment via API and expect a new comment to arrive
        cy.testSiteLoginViaApi(USERS.ace);
        cy.commentAddViaApi(domainId, pagePath, null, 'New comment');
        cy.testSiteVerifyNumComments(2);
        cy.commentTree('html', 'author', 'score', 'sticky')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                - author: Captain Ace
                  html: <p>New comment</p>
                  score: 0
                  sticky: false
                `);

        // Now add a child comment
        cy.testSiteLoginViaApi(USERS.king);
        cy.commentAddViaApi(domainId, pagePath, '0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'Another comment');
        cy.testSiteVerifyNumComments(3);
        cy.commentTree('html', 'author', 'score', 'sticky')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                  children:
                  - author: Engineer King
                    html: <p>Another comment</p>
                    score: 0
                    sticky: false
                - author: Captain Ace
                  html: <p>New comment</p>
                  score: 0
                  sticky: false
                `);
    });

    it('updates comments for authenticated user', () => {
        cy.testSiteLoginViaApi(USERS.ace, pagePath);
        cy.testSiteVerifyLayout({numComments: 1});
        cy.commentTree('html', 'author', 'score', 'sticky', 'pending')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                  pending: false
                `);

        // Add a child comment
        cy.testSiteLoginViaApi(USERS.king);
        cy.commentAddViaApi(domainId, pagePath, '0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'Foo comment');
        cy.testSiteVerifyNumComments(2);
        cy.commentTree('html', 'author', 'score', 'sticky', 'pending')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                  pending: false
                  children:
                  - author: Engineer King
                    html: <p>Foo comment</p>
                    score: 0
                    sticky: false
                    pending: false
                `);

        // Add an anonymous comment
        cy.clearCookie(COOKIES.embedCommenterSession);
        cy.commentAddViaApi(domainId, pagePath, null, 'Bar comment').its('body.comment.id').as('anonCommentId');
        cy.testSiteVerifyNumComments(3);
        cy.commentTree('html', 'author', 'score', 'sticky', 'pending')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                  score: 0
                  sticky: true
                  pending: false
                  children:
                  - author: Engineer King
                    html: <p>Foo comment</p>
                    score: 0
                    sticky: false
                    pending: false
                - author: Anonymous
                  html: <p>Bar comment</p>
                  score: 0
                  sticky: false
                  pending: true
                `);

        // Delete the first comment
        cy.testSiteLoginViaApi(USERS.king);
        cy.commentDeleteViaApi('0b5e258b-ecc6-4a9c-9f31-f775d88a258b');
        cy.testSiteVerifyNumComments(3);
        cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky', 'pending')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago, deleted by moderator just now
                  html: (deleted) # Text is gone
                  score: null     # No score anymore
                  sticky: false   # Not sticky anymore
                  pending: false
                  children:
                  - author: Engineer King
                    subtitle: just now
                    html: <p>Foo comment</p>
                    score: 0
                    sticky: false
                    pending: false
                - author: Anonymous
                  subtitle: just now
                  html: <p>Bar comment</p>
                  score: 0
                  sticky: false
                  pending: true
                `);

        // Approve the last added comment
        cy.get<string>('@anonCommentId').then(id => cy.commentModerateViaApi(id, true));
        cy.testSiteVerifyNumComments(3);
        cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky', 'pending')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago, deleted by moderator just now
                  html: (deleted) 
                  score: null
                  sticky: false
                  pending: false
                  children:
                  - author: Engineer King
                    subtitle: just now
                    html: <p>Foo comment</p>
                    score: 0
                    sticky: false
                    pending: false
                - author: Anonymous
                  subtitle: just now
                  html: <p>Bar comment</p>
                  score: 0
                  sticky: false
                  pending: false  # Not pending anymore
                `);

        // Vote for the last comment
        cy.get<string>('@anonCommentId').then(id => cy.commentVoteViaApi(id, -1));
        cy.testSiteVerifyNumComments(3);
        cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky', 'pending')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago, deleted by moderator just now
                  html: (deleted)
                  score: null
                  sticky: false
                  pending: false
                  children:
                  - author: Engineer King
                    subtitle: just now
                    html: <p>Foo comment</p>
                    score: 0
                    sticky: false
                    pending: false
                - author: Anonymous
                  subtitle: just now
                  html: <p>Bar comment</p>
                  score: -1  # Score is updated
                  sticky: false
                  pending: false
                `);

        // Sticky the last comment
        cy.get<string>('@anonCommentId').then(id => cy.commentStickyViaApi(id, true));
        cy.testSiteVerifyNumComments(3);
        cy.commentTree('html', 'author', 'subtitle', 'score', 'sticky', 'pending')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago, deleted by moderator just now
                  html: (deleted)
                  score: null
                  sticky: false
                  pending: false
                  children:
                  - author: Engineer King
                    subtitle: just now
                    html: <p>Foo comment</p>
                    score: 0
                    sticky: false
                    pending: false
                - author: Anonymous
                  subtitle: just now
                  html: <p>Bar comment</p>
                  score: -1
                  sticky: true # It's sticky now
                  pending: false
                `);
    });

    it('doesn\'t update comments when disabled', () => {
        // Navigate to the page that has live update disabled
        cy.testSiteLoginViaApi(USERS.ace, TEST_PATHS.attr.noLiveUpdate);
        cy.testSiteVerifyLayout({hasSortButtons: false, numComments: 0});
        cy.commentTree().should('be.empty');

        // Submit a comment via API
        cy.commentAddViaApi(domainId, TEST_PATHS.attr.noLiveUpdate, null, 'Phew!');

        // Wait 2 seconds and there's still no comment
        cy.wait(2000);
        cy.testSiteVerifyNumComments(0);
        cy.commentTree().should('be.empty');

        // Reload and the comment is there
        cy.reload();
        cy.testSiteVerifyLayout({numComments: 1});
        cy.commentTree('html', 'author', 'subtitle')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Captain Ace
                  subtitle: just now
                  html: <p>Phew!</p>
                `);
    });

    it('shows deleted comment as a placeholder even when deleted comments are hidden', () => {
        // Turn off showing deleted comments
        cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.showDeletedComments]: false});

        // Open the page as an anonymous user
        cy.testSiteVisit(pagePath);
        cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

        // Add a reply to the root comment via API
        cy.testSiteLoginViaApi(USERS.king);
        cy.commentAddViaApi(domainId, pagePath, '0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'Foo comment');
        cy.testSiteVerifyNumComments(2);

        // Delete the root comment via API: the widget replaces it with a placeholder, rather than removing it, to
        // minimise content jumping. Its reply also stays put, and the comment count remains unchanged
        cy.commentDeleteViaApi('0b5e258b-ecc6-4a9c-9f31-f775d88a258b');
        cy.commentTree('html', 'author', 'subtitle', 'deleted')
            .should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  subtitle: 3 hours ago, deleted by moderator just now
                  html: (deleted)
                  deleted: true
                  children:
                  - author: Engineer King
                    subtitle: just now
                    html: <p>Foo comment</p>
                    deleted: false
                `);
        cy.testSiteVerifyNumComments(2);

        // Upon reload the deleted comment is gone for good, and so is its orphaned reply
        cy.testSiteVisit(pagePath);
        cy.commentTree().should('be.empty');
        cy.testSiteVerifyNumComments(0);
    });

    it('ignores a new comment orphaned by a hidden deleted parent', () => {
        // Turn off showing deleted comments
        cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.showDeletedComments]: false});

        // Open the page as an anonymous user
        cy.testSiteVisit(pagePath);
        cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

        // Delete the root comment via API: the widget turns it into a placeholder
        cy.testSiteLoginViaApi(USERS.king);
        cy.commentDeleteViaApi('0b5e258b-ecc6-4a9c-9f31-f775d88a258b');
        cy.commentTree('html', 'deleted')
            .should('yamlMatch',
                // language=yaml
                `
                - html: (deleted)
                  deleted: true
                `);

        // Add a reply to the now-deleted comment via API. The widget must ignore it: the backend hides comments under a
        // hidden deleted parent, so rendering the reply would show a comment that a reload makes disappear
        cy.commentAddViaApi(domainId, pagePath, '0b5e258b-ecc6-4a9c-9f31-f775d88a258b', 'Orphan comment');

        // Give the update the time to arrive and get discarded, then verify nothing has changed
        cy.wait(1000);
        cy.commentTree('html', 'deleted')
            .should('yamlMatch',
                // language=yaml
                `
                - html: (deleted)
                  deleted: true
                `);
        cy.testSiteVerifyNumComments(1);

        // Upon reload both the deleted comment and its orphaned reply are gone
        cy.testSiteVisit(pagePath);
        cy.commentTree().should('be.empty');
        cy.testSiteVerifyNumComments(0);
    });
});
