import { DOMAIN_PAGES, DomainConfigKey, DOMAINS, TEST_PATHS, USERS } from '../../support/cy-utils';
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

                it('allows to update settings', () => {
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

                    // No custom name
                    Page.inpCustomName().should('not.exist');

                    // Click on Escape and it's gone again
                    Page.cbNotifyCommentStatus().type('{esc}');
                    EmbedPage.noDialog();

                    // Enable custom name for moderators
                    cy.backendUpdateDomainConfig(DOMAINS.localhost.id, {[DomainConfigKey.commentCustomNameModerator]: true});

                    // Now change the settings directly via API and reload
                    cy.commenterUpdateSettingsViaApi({
                        pageId:                  DOMAIN_PAGES.comments.id,
                        notifyReplies:           true,
                        notifyModerator:         true,
                        notifyCommentStatus:     true,
                        notifyNewCommentsOnPage: true,
                        customName:              test.isModerator ? 'Albert Einstein' : undefined,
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
                    if (test.isModerator) {
                        Page.inpCustomName().should('have.value', 'Albert Einstein');
                    } else {
                        Page.inpCustomName().should('not.exist');
                    }
                });

                test.isModerator && it('allows to edit custom name', () => {
                    // Enable custom name for moderators
                    cy.backendUpdateDomainConfig(DOMAINS.localhost.id, {[DomainConfigKey.commentCustomNameModerator]: true});
                    const custName = test.user.name + ' de Boer';

                    // Log in, then open User settings
                    cy.testSiteLoginViaApi(test.user, TEST_PATHS.comments);
                    EmbedPage.profileBarBtnSettings().click();
                    Page.isVisible();

                    // Custom name is visible. Update it and apply: the dialog is gone
                    Page.inpCustomName()
                        .should('be.visible')
                        .and('be.enabled')
                        .and('have.value', '')
                        .and('have.attr', 'placeholder', 'Custom name (optional)')
                        .setValue(custName)
                        .type('{enter}');
                    EmbedPage.noDialog();

                    // Reopen User settings: the name is the same
                    EmbedPage.profileBarBtnSettings().click();
                    Page.inpCustomName().should('be.visible').and('have.value', custName).type('{esc}');

                    // Intercept the added comment to fetch its ID
                    cy.intercept('PUT', '/api/embed/comments').as('addComment');

                    // Leave a new comment
                    EmbedPage.addComment(undefined, 'Custom name', false);
                    cy.wait('@addComment').its('response.body.comment.id').as('commentId');
                    cy.commentTree('html', 'author', 'score', 'sticky')
                        .should('yamlMatch',
                            // language=yaml
                            `
                            - author: Anonymous
                              html: <p>This is a <b>root</b>, sticky comment</p>
                              score: 0
                              sticky: true
                            - author: ${custName}
                              html: <p>Custom name</p>
                              score: 0
                              sticky: false
                            `);

                    // Reload and re-check
                    cy.reload();
                    cy.commentTree('html', 'author')
                        .should('yamlMatch',
                            // language=yaml
                            `
                            - author: Anonymous
                              html: <p>This is a <b>root</b>, sticky comment</p>
                            - author: ${custName}
                              html: <p>Custom name</p>
                            `);

                    // Remove the custom name
                    EmbedPage.profileBarBtnSettings().click();
                    Page.inpCustomName().should('be.visible').and('have.value', custName).clear().type('{enter}');
                    EmbedPage.noDialog();

                    // Reopen settings and verify the custom name is gone
                    EmbedPage.profileBarBtnSettings().click();
                    Page.inpCustomName().should('be.visible').and('have.value', '');
                    Page.btnSave().click();

                    // Open the added comment for editing and save without any change
                    cy.get<string>('@commentId').then(id => EmbedPage.commentToolbarButton(id, 'Edit')).click();
                    EmbedPage.editorTextarea().should('be.focused').type('{ctrl+enter}').should('not.exist');

                    // The original name has returned
                    cy.commentTree('html', 'author')
                        .should('yamlMatch',
                            // language=yaml
                            `
                            - author: Anonymous
                              html: <p>This is a <b>root</b>, sticky comment</p>
                            - author: ${test.user.name}
                              html: <p>Custom name</p>
                            `);
                });

                !test.isModerator && it('doesn\'t allow a custom name', () => {
                    // Enable custom name for moderators
                    cy.backendUpdateDomainConfig(DOMAINS.localhost.id, {[DomainConfigKey.commentCustomNameModerator]: true});

                    // Log in, then open User settings
                    cy.testSiteLoginViaApi(test.user, TEST_PATHS.comments);
                    EmbedPage.profileBarBtnSettings().click();
                    Page.isVisible();

                    // No custom name
                    Page.inpCustomName().should('not.exist');
                });
            }));
});
