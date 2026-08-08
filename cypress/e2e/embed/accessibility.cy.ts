import { TEST_PATHS } from '../../support/cy-utils';
import { EmbedDialogPage, EmbedPage } from '../../support/page-objects/embed.page';

context('Accessibility', () => {

    before(cy.backendReset);

    //------------------------------------------------------------------------------------------------------------------
    // Semantic markup: comments render as a list of list items
    //------------------------------------------------------------------------------------------------------------------

    context('semantic markup', () => {

        it('renders comments as a list', () => {
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({numComments: 16, anonymous: true});

            // The comments container is a <ul>
            EmbedPage.comments().should('match', 'ul');

            // The comment count is the heading for the thread
            EmbedPage.threadToolbar().find('.comentario-comment-count').should('match', 'h2');

            // Each top-level comment card is a <li>
            EmbedPage.comments().find('> .comentario-card').should('have.length.gte', 1)
                .each(card => expect(card.is('li'), 'card is a list item').to.be.true);

            // Comment authors aren't headings, as replies can be nested deeper than six levels
            EmbedPage.comments().find('.comentario-name-wrap').should('have.length.gte', 1)
                .each(name => expect(name.is('div'), 'comment author wrapper is a div').to.be.true);

            // Child comments are nested in a <ul> as well
            EmbedPage.root().find('#comentario-ef81dbe5-22f6-4d90-958f-834e6f2cdc63')
                .closest('.comentario-card')
                .find('> .comentario-card-expand-body > .comentario-card-children')
                .should('match', 'ul');
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Comment collapse/expand toggler is keyboard-operable
    //------------------------------------------------------------------------------------------------------------------

    context('comment collapse toggler', () => {

        // Root comment on the home page that has child comments
        const rootId = 'ef81dbe5-22f6-4d90-958f-834e6f2cdc63';

        beforeEach(() => {
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({numComments: 16, anonymous: true});
        });

        it('is exposed as a focusable button without aria-expanded', () => {
            EmbedPage.cardToggler(rootId)
                .should('have.attr', 'role', 'button')
                .and('have.attr', 'tabindex', '0')
                .and('not.have.attr', 'aria-expanded');
        });

        // The toggler is a thin border strip whose centre is covered by the card body, so interactions are forced
        it('toggles on click', () => {
            EmbedPage.cardToggler(rootId).click({force: true})
                .should('have.class', 'comentario-collapsed')
                .and('not.have.attr', 'aria-expanded');

            EmbedPage.cardToggler(rootId).click({force: true})
                .should('not.have.class', 'comentario-collapsed')
                .and('not.have.attr', 'aria-expanded');
        });

        it('toggles on Enter', () => {
            EmbedPage.cardToggler(rootId).trigger('keydown', {code: 'Enter', force: true})
                .should('have.class', 'comentario-collapsed');
            EmbedPage.cardToggler(rootId).trigger('keydown', {code: 'Enter', force: true})
                .should('not.have.class', 'comentario-collapsed');
        });

        it('toggles on Space', () => {
            EmbedPage.cardToggler(rootId).trigger('keydown', {code: 'Space', force: true})
                .should('have.class', 'comentario-collapsed');
            EmbedPage.cardToggler(rootId).trigger('keydown', {code: 'Space', force: true})
                .should('not.have.class', 'comentario-collapsed');
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Thread sort buttons: the active one is marked with aria-current
    //------------------------------------------------------------------------------------------------------------------

    context('thread sort buttons', () => {

        const sortBtn = (label: string) => EmbedPage.sortButtons().contains('button', label);

        beforeEach(() => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({numComments: 1, anonymous: true});
        });

        it('renders the sort buttons as a list', () => {
            EmbedPage.sortButtons()
                .should('match', 'ul')
                .and('have.attr', 'aria-label', 'Sort by')
                .find('> li > button').should('have.length', 3);
        });

        it('marks exactly one sort button as current', () => {
            EmbedPage.sortButtons().find('button[aria-current="true"]').should('have.length', 1);
        });

        it('moves aria-current to the clicked sort button', () => {
            // Newest becomes current
            sortBtn('Newest').click().should('have.attr', 'aria-current', 'true');
            sortBtn('Oldest').should('not.have.attr', 'aria-current');
            sortBtn('Votes') .should('not.have.attr', 'aria-current');
            EmbedPage.sortButtons().find('button[aria-current="true"]').should('have.length', 1);

            // Oldest becomes current
            sortBtn('Oldest').click().should('have.attr', 'aria-current', 'true');
            sortBtn('Newest').should('not.have.attr', 'aria-current');
            EmbedPage.sortButtons().find('button[aria-current="true"]').should('have.length', 1);
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Dialog: ARIA roles/labelling and focus management
    //------------------------------------------------------------------------------------------------------------------

    context('dialog', () => {

        // Use the RSS dialog as a representative, simple dialog
        const openRssDialog = () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({numComments: 1, anonymous: true});
            EmbedPage.threadToolbarBtnRss().click();
            EmbedPage.dialog().should('be.visible');
        };

        it('is marked up as a modal dialog labelled by its title', () => {
            openRssDialog();

            // The dialog exposes the proper role and modal attributes
            EmbedPage.dialog()
                .should('have.attr', 'role', 'dialog')
                .and('have.attr', 'aria-modal', 'true')
                .and('have.attr', 'aria-labelledby');

            // The title is an <h1> whose ID matches the dialog's aria-labelledby
            EmbedDialogPage.title().should('match', 'h1').and('have.text', 'Comment RSS feed')
                .invoke('attr', 'id')
                .then(titleId =>
                    EmbedPage.dialog().should('have.attr', 'aria-labelledby', titleId));
        });

        it('moves the focus to the close button on open', () => {
            openRssDialog();
            EmbedDialogPage.btnClose().should('be.focused');
        });

        it('restores the focus to the trigger on close', () => {
            openRssDialog();

            // Close with Escape
            EmbedPage.dialog().trigger('keydown', {code: 'Escape'});
            EmbedPage.dialog().should('not.exist');

            // The RSS button that opened the dialog is focused again
            EmbedPage.threadToolbarBtnRss().should('be.focused');
        });

        it('traps the focus on Tab', () => {
            openRssDialog();

            // Tab on the last focusable element (the feed link) wraps back to the first (the close button)
            EmbedDialogPage.body().find('a').last().focus().trigger('keydown', {code: 'Tab'});
            EmbedDialogPage.btnClose().should('be.focused');
        });

        it('traps the focus on Shift+Tab', () => {
            openRssDialog();

            // Shift+Tab on the first focusable element (the close button) wraps to the last (the feed link)
            EmbedDialogPage.btnClose().focus().trigger('keydown', {code: 'Tab', shiftKey: true});
            EmbedDialogPage.body().find('a').last().should('be.focused');
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Comment editor: the textarea carries an accessible label
    //------------------------------------------------------------------------------------------------------------------

    context('comment editor', () => {

        it('labels the comment textarea', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({numComments: 1, anonymous: true});

            // Open the editor and check the textarea's accessible label
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorTextarea().should('have.attr', 'aria-label', 'Comment');
        });

        it('returns the focus to the placeholder when the add-comment editor is cancelled', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({numComments: 1, anonymous: true});

            // Open the root editor, then cancel it
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorTextarea().should('be.focused').type('{esc}');

            // The placeholder button regains the focus
            EmbedPage.addCommentPlaceholder().should('be.focused');
        });

        it('returns the focus to the Reply button when a reply editor is cancelled', () => {
            const commentId = '0b5e258b-ecc6-4a9c-9f31-f775d88a258b';
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({numComments: 1, anonymous: true});

            // Open a reply editor, then cancel it
            EmbedPage.commentToolbarButton(commentId, 'Reply').click();
            EmbedPage.editorTextarea().should('be.focused').type('{esc}');

            // The Reply button regains the focus
            EmbedPage.commentToolbarButton(commentId, 'Reply').should('be.focused');
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Error message box gets an alert role so assistive technologies announce it
    //------------------------------------------------------------------------------------------------------------------

    context('error message', () => {

        it('announces errors via an alert role', () => {
            // Simulate an API comment endpoint failure
            cy.intercept('/api/embed/comments', {statusCode: 500});
            cy.testSiteVisit(TEST_PATHS.comments);

            // The error message box carries role="alert"
            EmbedPage.messageBox().should('be.visible')
                .and('have.class', 'comentario-error')
                .and('have.attr', 'role', 'alert');
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Avatar images have a non-empty alt text
    //------------------------------------------------------------------------------------------------------------------

    context('avatar', () => {

        it('provides alt text for avatar images', () => {
            // Captain Ace (root comment on the home page) has a custom avatar
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({numComments: 16, anonymous: true});

            EmbedPage.root().find('#comentario-ef81dbe5-22f6-4d90-958f-834e6f2cdc63 .comentario-avatar-img')
                .should('have.attr', 'alt', 'Avatar');
        });
    });
});
