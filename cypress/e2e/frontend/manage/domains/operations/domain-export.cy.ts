import { DOMAINS, PATHS, USERS } from '../../../../../support/cy-utils';

context('Domain Export page', () => {

    const downloadDir = Cypress.config('downloadsFolder');
    const pagePath = PATHS.manage.domains.id(DOMAINS.localhost.id).export;

    before(cy.backendReset);

    context('unauthenticated user', () => {

        [
            {name: 'superuser',  user: USERS.root,           dest: 'back'},
            {name: 'owner',      user: USERS.ace,            dest: 'back'},
            {name: 'moderator',  user: USERS.king,           dest: 'to Domain Manager', redir: PATHS.manage.domains},
            {name: 'commenter',  user: USERS.commenterTwo,   dest: 'to Domain Manager', redir: PATHS.manage.domains},
            {name: 'readonly',   user: USERS.commenterThree, dest: 'to Domain Manager', redir: PATHS.manage.domains},
            {name: 'non-domain', user: USERS.commenterOne,   dest: 'to Domain Manager', redir: PATHS.manage.domains},
        ]
            .forEach(test =>
                it(`redirects ${test.name} user to login and ${test.dest}`, () =>
                    cy.verifyRedirectsAfterLogin(pagePath, test.user, test.redir)));
    });

    it('stays on the page after reload', () => cy.verifyStayOnReload(pagePath, USERS.ace));

    [
        {name: 'superuser', user: USERS.root},
        {name: 'owner',     user: USERS.ace},
    ]
        .forEach(({name, user}) => context(`for ${name} user`, () => {

            beforeEach(() => {
                cy.loginViaApi(user, pagePath);
                cy.get('app-domain-export').as('domainExport');

                // Check heading
                cy.get('@domainExport').find('h1').should('have.text', 'Export data').and('be.visible');

                // Form controls
                cy.get('@domainExport').find('#exportAvatars').as('exportAvatars');

                // Buttons
                cy.get('@domainExport').contains('.form-footer a', 'Cancel')    .as('btnCancel');
                cy.get('@domainExport').find('.form-footer button[type=submit]').as('btnSubmit')
                    .should('have.text', 'Export').and('be.enabled');
            });

            it('cancels', () => {
                cy.get('@btnCancel').click();
                cy.isAt(PATHS.manage.domains.id(DOMAINS.localhost.id).operations);
                cy.noToast();
            });

            [
                {avatars: false, fixture: 'localhost-no-avatars.json.dat'},
                {avatars: true,  fixture: 'localhost-with-avatars.json.dat'},
            ]
                .forEach(({avatars, fixture}) =>
                    it(`allows to export domain ${avatars ? 'with' : 'without'} avatars`, () => {
                        // Function to remove all timestamps, because they can vary
                        const ignoreTimestamps = (s: string) => s.replaceAll(/"\d+-\d+-\d+T\d+:\d+:\d+[^"]+"/g, '"IGNORED"').trim();

                        // Check form controls
                        cy.get('@exportAvatars').should('be.checked');

                        // Update form controls
                        if (!avatars) {
                            cy.get('@exportAvatars').clickLabel().should('not.be.checked');
                        }

                        // Trigger export
                        cy.get('@btnSubmit').click();

                        // Read the file name from the toast details
                        cy.get('.top-toast .toast-details').should('be.visible')
                            .invoke('text').should('match', /^\(localhost8000-.+\.json\.gz\)$/)
                            .then(details => {
                                // Details contains file name in brackets. Strip off the brackets and the '.gz' extension
                                const fn = details.substring(1, details.length - 4);

                                // Decompress the file, dumping the contents to stdout, then compare it against the expectation
                                cy.exec(`gunzip -c "${downloadDir}/${fn}.gz"`).then(data =>
                                    cy.fixture(`export/${fixture}`).then(expected => {
                                        const actual = ignoreTimestamps(data.stdout);
                                        expected = ignoreTimestamps(expected);

                                        // Write out both files if there's a discrepancy
                                        if (actual !== expected) {
                                            cy.writeFile(`cypress/reports/domain-export/${fn}.expected.json`, expected);
                                            cy.writeFile(`cypress/reports/domain-export/${fn}.actual.json`,   actual);

                                            // Wrap the error into a promise to let the file-write operations above finish
                                            cy.wrap(0).then(() => { throw new Error(`Export file ${fn} has content deviating from the expectation`); });
                                        }
                                    }));
                            });

                        // We're back to the Operations page
                        cy.isAt(PATHS.manage.domains.id(DOMAINS.localhost.id).operations);

                        // There's a success toast
                        cy.toastCheckAndClose('file-downloaded');
                    }));
        }));
});
