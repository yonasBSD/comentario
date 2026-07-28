import { DOMAINS, PATHS, REGEXES, USERS } from '../../../../../support/cy-utils';

context('Domain User Properties', () => {

    const usersPath    = PATHS.manage.domains.id(DOMAINS.localhost.id).users;
    const pagePathKing = `${usersPath}/${USERS.king.id}`;
    const pagePathAce  = `${usersPath}/${USERS.ace.id}`;

    const makeAliases = (canDelete = true) => {
        cy.get('app-domain-user-properties').as('userProps');

        // Header
        cy.get('@userProps').find('h1').should('have.text', 'Domain user properties').and('be.visible');

        // User details
        cy.get('@userProps').find('#domainUserDetailTable').as('userDetails');

        // Buttons
        cy.get('@userProps').contains('a', 'Edit').as('btnEdit').should('be.visible').and('not.have.class', 'disabled');
        cy.get('@userProps').contains('button', 'Delete').as('btnDelete')
            .should('be.visible')
            .and(canDelete ? 'be.enabled' : 'be.disabled');

        // Related user details
        cy.get('@userProps').contains('h2', 'Related user properties').should('be.visible');
        cy.get('@userProps').find('#user-details .detail-table').as('relatedUserDetails').should('be.visible');

        // Comments
        cy.get('@userProps').contains('h2', 'Comments').should('be.visible');
        cy.get('@userProps').find('app-comment-list').as('commentList').should('be.visible');
    };

    //------------------------------------------------------------------------------------------------------------------

    beforeEach(cy.backendReset);

    context('unauthenticated user', () => {

        [
            {name: 'superuser',  user: USERS.root,           dest: 'back'},
            {name: 'owner',      user: USERS.ace,            dest: 'back'},
            {name: 'moderator',  user: USERS.king,           dest: 'to Domain Manager', redir: PATHS.manage.domains},
            {name: 'commenter',  user: USERS.commenterTwo,   dest: 'to Domain Manager', redir: PATHS.manage.domains},
            {name: 'read-only',  user: USERS.commenterThree, dest: 'to Domain Manager', redir: PATHS.manage.domains},
            {name: 'non-domain', user: USERS.commenterOne,   dest: 'to Domain Manager', redir: PATHS.manage.domains},
        ]
            .forEach(test =>
                it(`redirects ${test.name} user to login and ${test.dest}`, () =>
                    cy.verifyRedirectsAfterLogin(pagePathKing, test.user, test.redir)));
    });

    it('stays on the page after reload', () =>
        cy.verifyStayOnReload(pagePathKing, USERS.ace));

    context('shows user properties', () => {

        [
            {name: 'superuser', user: USERS.root},
            {name: 'owner',     user: USERS.ace},
        ]
            .forEach(({name, user}) =>
                it(`for ${name}`, () => {
                    cy.loginViaApi(user, pagePathKing);
                    makeAliases();

                    // Check user details
                    cy.get('@userDetails').dlTexts().should('matrixMatch', [
                        ['Role',                         'Moderator'],
                        ['Reply notifications',          '✔'],
                        ['Moderator notifications',      '✔'],
                        ['Comment status notifications', '✔'],
                        ['Created',                      REGEXES.datetime],
                    ]);

                    // Check related user details
                    cy.get('@relatedUserDetails').dlTexts().should('matrixMatch',
                        user.isSuper ?
                            [
                                ['ID',                      USERS.king.id],
                                ['Name',                    USERS.king.name],
                                ['Email',                   USERS.king.email],
                                ['Language',                'en'],
                                ['Remarks',                 'Almighty king'],
                                ['Confirmed',               REGEXES.checkDatetime],
                                ['Created',                 REGEXES.datetime],
                                ['Last password change',    REGEXES.datetime],
                                ['Last login',              '(never)'],
                                ['Number of owned domains', '1'],
                            ] :
                            [
                                ['ID',                      USERS.king.id],
                                ['Name',                    USERS.king.name],
                                ['Email',                   USERS.king.email],
                                ['Language',                'en'],
                                ['Confirmed',               REGEXES.checkDatetime],
                                ['Created',                 REGEXES.datetime],
                                ['Last login',              '(never)'],
                            ]);

                    // Check comments
                    cy.get('@commentList').verifyListFooter(4, false);
                    cy.get('@commentList').texts('.list-group-item app-user-link .user-name').should('arrayMatch', Array(4).fill(USERS.king.name));

                    // Click on Edit and land on the Edit user page
                    cy.get('@btnEdit').click();
                    cy.isAt(`${usersPath}/${USERS.king.id}/edit`);
                }));

        it('for the user self', () => {
            cy.loginViaApi(USERS.ace, pagePathAce);
            // A non-superuser cannot delete themselves from the domain
            makeAliases(false);

            // Check user details
            cy.get('@userDetails').dlTexts().should('matrixMatch', [
                ['Role',                         'Owner'],
                ['Reply notifications',          '✔'],
                ['Moderator notifications',      '✔'],
                ['Comment status notifications', '✔'],
                ['Created',                      REGEXES.datetime],
            ]);

            // Check related user details
            cy.get('@relatedUserDetails').dlTexts().should('matrixMatch', [
                ['ID',         USERS.ace.id + 'You'],
                ['Name',       USERS.ace.name],
                ['Email',      USERS.ace.email],
                ['Language',   'en'],
                ['Confirmed',  REGEXES.checkDatetime],
                ['Created',    REGEXES.datetime],
                ['Last login', REGEXES.datetime],
            ]);

            // Click on Edit and land on the Edit user page
            cy.get('@btnEdit').click();
            cy.isAt(`${pagePathAce}/edit`);
        });
    });

    context('allows to delete domain user', () => {

        const commentsPath = PATHS.manage.domains.id(DOMAINS.localhost.id).comments;

        /** King's comments in the localhost domain, in reverse chronological order. */
        const kingComments = [
            'Captain, I\'ve been noticing some strange vibrations in the engine room. It\'s nothing too serious, but I\'d like to take a look at it just to be safe.',
            'Nothing major, captain. Just some routine maintenance to do, but we should be good to go soon.',
            'What\'s on the agenda, captain?',
            '2nd level comment',
        ];

        /** Emails of the remaining domain users, in ascending order. */
        const remainingUsers = [USERS.ace, USERS.jack, USERS.queen, USERS.commenterThree, USERS.commenterTwo].map(u => u.email);

        /** Remove King from the localhost domain, optionally deleting/purging their comments. */
        const delDomainUser = (user: Cypress.User, delComments: boolean, purge: boolean) => {
            cy.loginViaApi(user, pagePathKing);
            makeAliases();

            // King has 4 comments in the domain
            cy.get('@commentList').verifyListFooter(4, false);

            // Click on Delete
            cy.get('@btnDelete').click();

            // Confirmation dialog appears
            cy.confirmationDialog(/Are you sure you want to remove this user from the domain\?/).as('dlg');
            cy.get('@dlg').find('#delete-del-comments')  .as('delComments')  .should('not.be.checked');
            cy.get('@dlg').find('#delete-purge-comments').as('purgeComments').should('not.be.checked');

            // Tick off required checkboxes
            if (delComments) {
                cy.get('@delComments').clickLabel().should('be.checked');
                if (purge) {
                    cy.get('@purgeComments').clickLabel().should('be.checked');
                }
            }

            // Confirm deletion
            cy.get('@dlg').dlgButtonClick('Delete domain user');

            // We're back at the Domain User Manager and there's a success toast
            cy.isAt(usersPath);
            // We can't rely on the number of deleted comments (reported in details) as it varies among databases
            cy.toastCheckAndClose('domain-user-deleted');

            // One fewer user in the domain user list, and King isn't on it anymore
            cy.get('app-domain-user-manager').as('domainUserManager').verifyListFooter(5, false);
            cy.get('@domainUserManager').find('#domain-user-list').texts('.domain-user-email')
                .should('arrayMatch', remainingUsers);
        };

        /** Filter the domain's comments, deleted ones included, with the given pattern and verify the resulting list. */
        const checkComments = (filter: string, texts: string[], deleted = false) => {
            cy.visit(commentsPath);
            cy.get('app-comment-manager').as('commentManager');

            // Include deleted comments in the list, too (the quick filter is idempotent, unlike the checkboxes, whose
            // state is retained between visits)
            cy.get('@commentManager').contains('#comments-quick-filter button', 'All').click();
            cy.get('@commentManager').find('#comments-filter-deleted').should('be.checked');

            // Apply the filter and wait for the debounce
            cy.get('@commentManager').find('#filterPattern').setValue(filter);
            cy.wait(600);

            // Verify the resulting comments
            cy.get('@commentManager').verifyListFooter(texts.length, false);
            if (texts.length) {
                cy.get('@commentManager').find('#comment-list').as('commentMgrList');
                // A deleted comment shows a '(deleted)' placeholder instead of its text
                cy.get('@commentMgrList').texts(deleted ? '.comment-deleted' : '.comment-text').should('arrayMatch', texts);
                cy.get('@commentMgrList').find('.list-group-item').hasClass('list-group-item-deleted')
                    .should('arrayMatch', Array(texts.length).fill(deleted));
            }
        };

        [
            {name: 'superuser', user: USERS.root},
            {name: 'owner',     user: USERS.ace},
        ]
            .forEach(({name, user}) =>
                it(`keeping comments, for ${name}`, () => {
                    delDomainUser(user, false, false);

                    // King's comments are still there, intact
                    checkComments(USERS.king.email, kingComments);
                }));

        it('deleting comments', () => {
            delDomainUser(USERS.root, true, false);

            // King's comments are still listed, but their text is gone
            checkComments(USERS.king.email, Array(4).fill('(deleted)'), true);
        });

        it('purging comments', () => {
            delDomainUser(USERS.root, true, true);

            // No comment by King is left
            checkComments(USERS.king.email, []);

            // Replies to King's comments are gone as well
            checkComments('First off, we need to make sure the engine', []);
        });

        it('leaves the user and their other domain roles intact', () => {
            delDomainUser(USERS.root, false, false);

            // The user keeps their roles in the other domains
            cy.visit(PATHS.manage.users.id(USERS.king.id).props);
            cy.get('app-user-properties #user-domain-roles').as('domainRoles').verifyListFooter(3, false);
            cy.get('@domainRoles').texts('.domain-host')
                .should('arrayMatch', [DOMAINS.factor.host, DOMAINS.market.host, DOMAINS.spirit.host]);
            cy.get('@domainRoles').texts('app-domain-user-role-badge')
                .should('arrayMatch', ['Owner', 'Commenter', 'Read-only']);

            // The user can still log in, but has no access to the domain anymore
            cy.logout();
            cy.verifyRedirectsAfterLogin(usersPath, USERS.king, PATHS.manage.domains);
        });
    });
});
