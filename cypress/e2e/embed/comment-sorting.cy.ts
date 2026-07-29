import { DomainConfigKey, DOMAINS, TEST_PATHS, USERS } from '../../support/cy-utils';
import { EmbedPage, SortButtonLabel } from '../../support/page-objects/embed.page';

context('Comment sorting', () => {

    /**
     * IDs of the comments on the Home page (see db-seed.sql). The comments below are listed in the order of creation,
     * oldest first, which is also the order the backend returns them in.
     */
    const CMT = {
        meeting:     'ef81dbe5-22f6-4d90-958f-834e6f2cdc63', // Root,                score  8
        agenda:      '40330ddf-13de-4921-b123-7a32057988cd', // Child of meeting,    score  0
        engine:      '788c0b17-a922-4c2d-816b-98def34a0008', // Child of agenda,     score  0
        maintenance: '82acadba-3e77-4bcd-a366-78c7ff56c3b9', // Child of engine,     score  0
        goodWork:    'e8331f48-516d-45fc-80a1-d1b2d5a21d08', // Child of course,     score  0
        supplies:    '9a93d7bd-80cb-49bd-8dc1-67326df6fcaf', // Child of agenda,     score  0
        note:        '4922acc5-0330-4d1a-8092-ca7c67536b08', // Child of food,       score  0
        anything:    'bc460a63-f256-47e3-8915-3931acad132a', // Root,                score  0
        vibrations:  '5f066198-03ab-41f8-bd80-c4efaeafd153', // Child of anything,   score  0
        lookouts:    '72314bae-a05d-4551-91df-270802e6b003', // Child of pirates,    score  0
        hopeNot:     '069f98da-bbc5-40ad-8c91-e8a089288ecb', // Child of spicyFood,  score  0
        inspection:  '00e7320a-ecb4-44f4-84ca-ffc2f8c62729', // Child of vibrations, score  2
        food:        'da05d978-9218-4263-886e-542068251787', // Child of supplies,   score  4
        pirates:     'cb057a9b-e293-4e15-bdb9-c11880cb53bf', // Child of anything,   score -2
        spicyFood:   '8f31a61b-e1e6-4090-a426-52ce91a5181b', // Child of lookouts,   score  6
        course:      '64fb0078-92c8-419d-98ec-7f22c270ef3a', // Child of engine,     score  4
    };

    /**
     * Expected Home page comment order, depth-first (i.e. the order the comment cards appear in the document), for each
     * of the four sort options. Sorting only reorders siblings, so the nesting itself stays the same.
     *
     * `engine` and `supplies` have an equal score, so their relative order under the score sorts is the one they were
     * rendered in before the sort was applied: it's the initial (creation) order as long as the page has just been
     * loaded and no time sorting was applied in between.
     */
    const ORDER = {
        // Oldest first
        ta: [
            CMT.meeting, CMT.agenda, CMT.engine, CMT.maintenance, CMT.course, CMT.goodWork, CMT.supplies, CMT.food,
            CMT.note,
            CMT.anything, CMT.vibrations, CMT.inspection, CMT.pirates, CMT.lookouts, CMT.spicyFood, CMT.hopeNot,
        ],
        // Newest first
        td: [
            CMT.anything, CMT.pirates, CMT.lookouts, CMT.spicyFood, CMT.hopeNot, CMT.vibrations, CMT.inspection,
            CMT.meeting, CMT.agenda, CMT.supplies, CMT.food, CMT.note, CMT.engine, CMT.course, CMT.goodWork,
            CMT.maintenance,
        ],
        // Highest score first
        sd: [
            CMT.meeting, CMT.agenda, CMT.engine, CMT.course, CMT.goodWork, CMT.maintenance, CMT.supplies, CMT.food,
            CMT.note,
            CMT.anything, CMT.vibrations, CMT.inspection, CMT.pirates, CMT.lookouts, CMT.spicyFood, CMT.hopeNot,
        ],
        // Lowest score first
        sa: [
            CMT.anything, CMT.pirates, CMT.lookouts, CMT.spicyFood, CMT.hopeNot, CMT.vibrations, CMT.inspection,
            CMT.meeting, CMT.agenda, CMT.engine, CMT.maintenance, CMT.course, CMT.goodWork, CMT.supplies, CMT.food,
            CMT.note,
        ],
    };

    /** Expected Home page comment order when the `anything` comment is made sticky, thus always coming first. */
    const STICKY_ORDER = {
        ta: [
            CMT.anything, CMT.vibrations, CMT.inspection, CMT.pirates, CMT.lookouts, CMT.spicyFood, CMT.hopeNot,
            CMT.meeting, CMT.agenda, CMT.engine, CMT.maintenance, CMT.course, CMT.goodWork, CMT.supplies, CMT.food,
            CMT.note,
        ],
        sd: [
            CMT.anything, CMT.vibrations, CMT.inspection, CMT.pirates, CMT.lookouts, CMT.spicyFood, CMT.hopeNot,
            CMT.meeting, CMT.agenda, CMT.engine, CMT.course, CMT.goodWork, CMT.maintenance, CMT.supplies, CMT.food,
            CMT.note,
        ],
    };

    /** Verify the comments are rendered in the given order (depth-first, as they appear in the document). */
    const checkOrder = (ids: string[]) =>
        EmbedPage.comments().find('.comentario-card-self').attrValues('id')
            .should('arrayMatch', ids.map(id => `comentario-${id}`));

    beforeEach(cy.backendReset);

    //------------------------------------------------------------------------------------------------------------------
    // Sort buttons in the thread toolbar
    //------------------------------------------------------------------------------------------------------------------

    context('sort buttons', () => {

        it('are shown in the thread toolbar', () => {
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});

            // There are three sort buttons
            EmbedPage.sortButtons().texts('button').should('arrayMatch', ['Votes', 'Oldest', 'Newest']);

            // The domain default sort ('ta') is applied
            EmbedPage.checkActiveSortBtn('Oldest');
        });

        it('are hidden when there are no comments', () => {
            cy.testSiteVisit(TEST_PATHS.noComment);
            cy.testSiteVerifyLayout({anonymous: true, hasSortButtons: false});
            EmbedPage.sortButtons().should('have.class', 'comentario-hidden');
        });

        it('provide no Votes button when comment voting is disabled', () => {
            // Disable comment voting for the domain
            cy.backendUpdateDomainConfig(DOMAINS.localhost.id, {[DomainConfigKey.enableCommentVoting]: false});

            // Only the time sort buttons are there
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
            EmbedPage.sortButtons().texts('button').should('arrayMatch', ['Oldest', 'Newest']);

            // Time sorting still works
            EmbedPage.checkActiveSortBtn('Oldest');
            checkOrder(ORDER.ta);
            EmbedPage.sortBtnNewest().click();
            EmbedPage.checkActiveSortBtn('Newest');
            checkOrder(ORDER.td);
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Sorting the comments on the Home page
    //------------------------------------------------------------------------------------------------------------------

    context('on the Home page', () => {

        beforeEach(() => {
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
        });

        it('sorts by time ascending by default', () => {
            EmbedPage.checkActiveSortBtn('Oldest');
            checkOrder(ORDER.ta);
        });

        it('sorts by time descending on clicking Newest', () => {
            EmbedPage.sortBtnNewest().click();
            EmbedPage.checkActiveSortBtn('Newest');
            checkOrder(ORDER.td);

            // The comment count is unaffected by the sorting
            cy.testSiteVerifyNumComments(16);
        });

        it('sorts by time ascending on clicking Oldest', () => {
            // Sort by newest first, then back by oldest first
            EmbedPage.sortBtnNewest().click();
            checkOrder(ORDER.td);
            EmbedPage.sortBtnOldest().click();
            EmbedPage.checkActiveSortBtn('Oldest');
            checkOrder(ORDER.ta);
        });

        it('toggles between score descending and ascending on clicking Votes', () => {
            // The first click sorts by the highest score first
            EmbedPage.sortBtnVotes().click();
            EmbedPage.checkActiveSortBtn('Votes');
            checkOrder(ORDER.sd);

            // The next click reverses the order
            EmbedPage.sortBtnVotes().click();
            EmbedPage.checkActiveSortBtn('Votes', true);
            checkOrder(ORDER.sa);

            // And the one after that reverses it back
            EmbedPage.sortBtnVotes().click();
            EmbedPage.checkActiveSortBtn('Votes');
            checkOrder(ORDER.sd);
        });

        it('switches from score back to time sorting', () => {
            EmbedPage.sortBtnVotes().click();
            checkOrder(ORDER.sd);

            // Sorting by time again drops the score sorting altogether
            EmbedPage.sortBtnNewest().click();
            EmbedPage.checkActiveSortBtn('Newest');
            checkOrder(ORDER.td);
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Domain default sort
    //------------------------------------------------------------------------------------------------------------------

    context('domain default sort', () => {

        [
            {sort: 'ta', label: 'Oldest', ascending: false, order: ORDER.ta},
            {sort: 'td', label: 'Newest', ascending: false, order: ORDER.td},
            {sort: 'sd', label: 'Votes',  ascending: false, order: ORDER.sd},
            {sort: 'sa', label: 'Votes',  ascending: true,  order: ORDER.sa},
        ]
            .forEach(test =>
                it(`is applied when set to '${test.sort}'`, () => {
                    // Set the domain's default sort
                    cy.backendPatchDomain(DOMAINS.localhost.id, {defaultSort: test.sort});

                    // The comments are sorted accordingly right after the load
                    cy.testSiteVisit(TEST_PATHS.home);
                    cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
                    EmbedPage.checkActiveSortBtn(test.label as SortButtonLabel, test.ascending);
                    checkOrder(test.order);
                }));
    });

    //------------------------------------------------------------------------------------------------------------------
    // Persistence of the user's choice
    //------------------------------------------------------------------------------------------------------------------

    context('chosen sort', () => {

        it('is stored in the local storage', () => {
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});

            // Initially the local storage holds the domain default
            cy.window().its('localStorage')
                .invoke('getItem', 'comentario_settings').should('contain', '"commentSort":"ta"');

            // Choosing another sort updates the stored value
            EmbedPage.sortBtnNewest().click();
            cy.window().its('localStorage')
                .invoke('getItem', 'comentario_settings').should('contain', '"commentSort":"td"');
        });

        it('survives a page reload', () => {
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
            EmbedPage.sortBtnNewest().click();
            checkOrder(ORDER.td);

            // After a reload the chosen sort is still in effect
            cy.reload();
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
            EmbedPage.checkActiveSortBtn('Newest');
            checkOrder(ORDER.td);
        });

        it('overrides the domain default sort', () => {
            // Make the domain default the newest first
            cy.backendPatchDomain(DOMAINS.localhost.id, {defaultSort: 'td'});
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
            EmbedPage.checkActiveSortBtn('Newest');

            // Choose the oldest first instead and reload: the user's choice wins
            EmbedPage.sortBtnOldest().click();
            cy.reload();
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
            EmbedPage.checkActiveSortBtn('Oldest');
            checkOrder(ORDER.ta);
        });

        it('also applies to other pages', () => {
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
            EmbedPage.sortBtnVotes().click();
            EmbedPage.checkActiveSortBtn('Votes');

            // Another page of the same domain picks the sort up
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            EmbedPage.checkActiveSortBtn('Votes');

            // And so does the Home page when it's visited again
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 16});
            EmbedPage.checkActiveSortBtn('Votes');
            checkOrder(ORDER.sd);
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Sticky comment
    //------------------------------------------------------------------------------------------------------------------

    context('sticky comment', () => {

        beforeEach(() => {
            // Login as a moderator and make the second root comment sticky
            cy.testSiteLoginViaApi(USERS.king);
            cy.commentStickyViaApi(CMT.anything, true);

            // Go to the Home page
            cy.testSiteVisit(TEST_PATHS.home);
            cy.testSiteVerifyLayout({numComments: 16});
        });

        it('stays on top under time sorting', () => {
            // The sticky comment comes first even though it isn't the oldest one
            EmbedPage.checkActiveSortBtn('Oldest');
            checkOrder(STICKY_ORDER.ta);
        });

        it('stays on top under score sorting', () => {
            // The sticky comment comes first even though it doesn't have the highest score
            EmbedPage.sortBtnVotes().click();
            EmbedPage.checkActiveSortBtn('Votes');
            checkOrder(STICKY_ORDER.sd);
        });
    });
});
