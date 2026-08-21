import { DOMAINS, TEST_PATHS, USERS, Util } from '../../support/cy-utils';
import { EmbedPage } from '../../support/page-objects/embed.page';

context('Profile bar', () => {

    beforeEach(cy.backendReset);

    context('Sign in button', () => {

        it('triggers SSO auth when only interactive SSO is enabled', () => {
            cy.backendPatchDomain(DOMAINS.localhost.id, {
                authLocal:         false,
                authAnonymous:     false,
                ssoNonInteractive: false
            });
            cy.backendUpdateDomainIdps(DOMAINS.localhost.id, []);

            // Stub window.open(): the login popup window can't be driven in a headless browser
            cy.testSiteVisit(TEST_PATHS.comments, Util.stubWinOpen);
            cy.testSiteVerifyLayout({anonymous: true});

            // Click on "Sign in": interactive SSO auth kicks off in a popup window
            EmbedPage.profileBarBtnSignIn().click();

            // Complete the auth flow on behalf of the popup, then get logged in
            cy.testSiteCompleteOAuthPopup(
                new RegExp(`^${Cypress.config('baseUrl')}/api/oauth/sso\\?domain=${DOMAINS.localhost.id}&token=[\\da-f]{64}$`));
            cy.testSiteIsLoggedIn(USERS.johnDoeSso.name);
        });

        [
            {
                name:     'only non-interactive SSO is enabled',
                readonly: false,
                notice:   undefined,
                props:    {authLocal: false, authAnonymous: false},
            },
            {
                name:     'no auth is enabled',
                readonly: true,
                notice:   'This domain has no authentication method available. You cannot add new comments.',
                props:    {authLocal: false, authAnonymous: false, authSso: false},
            },
        ]
            .forEach(test =>
                it(`isn't available when ${test.name}`, () => {
                    // Update domain auth props
                    cy.backendPatchDomain(DOMAINS.localhost.id, test.props);
                    // Disable all federated providers
                    cy.backendUpdateDomainIdps(DOMAINS.localhost.id, []);
                    // Visit and check the test site
                    cy.testSiteVisit(TEST_PATHS.comments);
                    cy.testSiteVerifyLayout({anonymous: true, login: false, readonly: test.readonly, notice: test.notice});
                }));
    });

    context('when logged in', () => {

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

                        // Check buttons
                        if (test.isModerator) {
                            EmbedPage.profileBarBtnLock().should('be.visible');
                        } else {
                            EmbedPage.profileBarBtnLock().should('not.exist');
                        }
                        EmbedPage.profileBarBtnSettings().should('be.visible');
                        EmbedPage.profileBarBtnLogout()  .should('be.visible');
                    });

                    it('logs user out', () => {
                        // Verify logout works
                        EmbedPage.profileBarBtnLogout().click();

                        // Verify there's a "Sign in" button again
                        cy.testSiteVerifyLayout({anonymous: true});
                    });

                    if (test.isModerator) {
                        it('allows to toggle page lock', () => {
                            // Click on Lock and the page gets read-only
                            EmbedPage.profileBarBtnLock().click();
                            cy.testSiteVerifyLayout({readonly: true, notice: 'This thread is locked. You cannot add new comments.'});
                            EmbedPage.profileBarBtnLock().should('not.exist');

                            // Click on Unlock: the page is writable again, the notice is gone
                            EmbedPage.profileBarBtnUnlock().should('be.visible')
                                .click().should('not.exist');
                            EmbedPage.profileBarBtnLock().should('be.visible');
                        });
                    }
                }));
    });
});
