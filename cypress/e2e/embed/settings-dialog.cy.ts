import { DOMAIN_PAGES, TEST_PATHS, USERS } from '../../support/cy-utils';
import { EmbedPage, EmbedSettingsDialogPage } from '../../support/page-objects/embed.page';

context('Settings dialog', () => {

    const Page = EmbedSettingsDialogPage;

    beforeEach(cy.backendReset);

    [
        {name: 'superuser',   user: USERS.root,           isModerator: true},
        {name: 'owner',       user: USERS.ace,            isModerator: true},
        {name: 'moderator',   user: USERS.king,           isModerator: true},
        {name: 'commenter',   user: USERS.commenterTwo,   isModerator: false},
        {name: 'read-only',   user: USERS.commenterThree, isModerator: false},
        {name: 'non-domain',  user: USERS.commenterOne,   isModerator: false},
    ]
        .forEach(test =>
            context(`as ${test.name} user`, () => {

                beforeEach(() => {
                    // Make the user logged-in
                    cy.testSiteLoginViaApi(test.user, TEST_PATHS.comments);
                    cy.testSiteVerifyLayout();

                    // Open the Settings dialog
                    EmbedPage.profileBarBtnSettings().click();
                    Page.isVisible();

                    // Verify its controls
                    Page.cbNotifyNewCommentsOnPage().should('be.visible').and('not.be.checked');
                    Page.cbNotifyModerator()
                        .should(test.isModerator ? 'be.visible' : 'not.exist')
                        .should(test.isModerator ? 'be.checked' : 'not.exist');
                    Page.cbNotifyReplies()      .should('be.visible').and('be.checked');
                    Page.cbNotifyCommentStatus().should('be.visible').and('be.checked');
                    Page.btnSave()              .should('have.text', 'Save');

                    // Check Edit profile button
                    Page.btnEditProfile().should('be.visible');
                });

                it('allows to update settings', () => {
                    // Change settings in the dialog
                    Page.cbNotifyNewCommentsOnPage()            .clickLabel().should('be.checked');
                    test.isModerator && Page.cbNotifyModerator().clickLabel().should('not.be.checked');
                    Page.cbNotifyReplies()                      .clickLabel().should('not.be.checked');
                    Page.cbNotifyCommentStatus()                .clickLabel().should('not.be.checked');

                    // Click "Save" and the dialog disappears
                    cy.intercept('POST', '/api/embed/auth/user').as('fetchPrincipal');
                    Page.btnSave().click();
                    EmbedPage.noDialog();

                    // Wait for the principal to get re-fetched
                    cy.wait('@fetchPrincipal');

                    // Open the dialog again and check the settings
                    EmbedPage.profileBarBtnSettings().click();
                    Page.isVisible();
                    Page.cbNotifyNewCommentsOnPage()            .should('be.checked');
                    test.isModerator && Page.cbNotifyModerator().should('not.be.checked');
                    Page.cbNotifyReplies()                      .should('not.be.checked');
                    Page.cbNotifyCommentStatus()                .should('not.be.checked');

                    // Click on Escape and it's gone again
                    Page.cbNotifyCommentStatus().type('{esc}');
                    EmbedPage.noDialog();

                    // Now change the settings directly via API and reload
                    cy.commenterUpdateSettingsViaApi({
                        pageId:                  DOMAIN_PAGES.comments.id,
                        notifyReplies:           true,
                        notifyModerator:         true,
                        notifyCommentStatus:     true,
                        notifyNewCommentsOnPage: true,
                    });
                    cy.reload();
                    cy.testSiteVerifyLayout();

                    // Open the dialog again and check the settings
                    EmbedPage.profileBarBtnSettings().click();
                    Page.isVisible();
                    Page.cbNotifyNewCommentsOnPage()            .should('be.checked');
                    test.isModerator && Page.cbNotifyModerator().should('be.checked');
                    Page.cbNotifyReplies()                      .should('be.checked');
                    Page.cbNotifyCommentStatus()                .should('be.checked');
                });
            }));
});
