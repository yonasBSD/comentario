import { DomainConfigKey, DOMAINS, TEST_PATHS, USERS } from '../../support/cy-utils';
import { EmbedPage } from '../../support/page-objects/embed.page';

context('Reactive attributes', () => {

    const domainId = DOMAINS.localhost.id;

    /** URL of the standard Comentario stylesheet, served by the backend. */
    const cssUrl = `${Cypress.config().baseUrl}/comentario.css`;

    /** URL of the CSS override served by the test site. */
    const cssOverrideUrl = '/css-override.css';

    /** Comment tree of the /comments/ page. */
    const commentsPageTree =
        // language=yaml
        `
        - author: Anonymous
          html: <p>This is a <b>root</b>, sticky comment</p>
        `;

    /** Comment tree of the page the page-id attribute of the /attr/page-id/ page points to. */
    const pageIdPageTree =
        // language=yaml
        `
        - author: Captain Ace
          html: <p>The path of this page is set to <code>/different-page/123</code></p>
          children:
          - author: Anonymous
            html: <p>Path override child</p>
        `;

    /** Set an attribute on the (only) comments element on the page. */
    const setAttr = (name: string, value: string) => cy.get('comentario-comments').invoke('attr', name, value);

    /** Remove an attribute from the (only) comments element on the page. */
    const removeAttr = (name: string) => cy.get('comentario-comments').invoke('removeAttr', name);

    /** Start counting page data (comment list) requests. Must be called before the page gets visited. */
    const interceptCommentList = () => cy.intercept({method: 'POST', url: '/api/embed/comments'}).as('commentList');

    /**
     * Verify the total number of page data requests made since interceptCommentList() was called. Waits out the
     * attribute update delay first, so that a superfluous update gets caught, too.
     * @param num Expected number of requests.
     */
    const verifyNumCommentListRequests = (num: number) => {
        cy.wait(1000);
        cy.get('@commentList.all').should('have.length', num);
    };

    /** Return the stylesheet link element(s) having the given href. */
    const cssLink = (href: string) => cy.document().find(`head link[href="${href}"]`);

    /**
     * Verify which comment cards have their children "unnested", in the document order.
     * @param expected One flag per rendered comment card.
     */
    const verifyUnnesting = (...expected: boolean[]) =>
        EmbedPage.comments().find('.comentario-card .comentario-card-children')
            .hasClass('comentario-card-children-unnest').should('arrayMatch', expected);

    beforeEach(cy.backendReset);

    context('no-fonts', () => {

        it('toggles the root font without reloading the data', () => {
            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Disabling the fonts removes the font class from the root element
            setAttr('no-fonts', 'true');
            EmbedPage.root().should('not.have.class', 'comentario-root-font');
            cy.testSiteVerifyLayout({anonymous: true, hasRootFont: false, numComments: 1});

            // Any other value than 'true' means fonts are applied
            setAttr('no-fonts', 'false');
            EmbedPage.root().should('have.class', 'comentario-root-font');

            // Removing the attribute has the same effect as no-fonts=false
            setAttr('no-fonts', 'true');
            EmbedPage.root().should('not.have.class', 'comentario-root-font');
            removeAttr('no-fonts');
            EmbedPage.root().should('have.class', 'comentario-root-font');

            // Only the root styling was updated: the comments were never refetched
            verifyNumCommentListRequests(1);
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);
        });
    });

    context('max-level', () => {

        it('re-renders the comment tree without reloading the data', () => {
            // The page comes with max-level=2, which unnests everything below the first level
            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.attr.maxLevel);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 6});
            verifyUnnesting(false, true, true, true, true, true);

            // Raising the max level to 4 only unnests the 4th level and deeper
            setAttr('max-level', '4');
            verifyUnnesting(false, false, false, true, true, true);

            // A level of 1 unnests everything
            setAttr('max-level', '1');
            verifyUnnesting(true, true, true, true, true, true);

            // An unparseable value falls back to the default of 10, so there's no unnesting at all here
            setAttr('max-level', 'foo');
            verifyUnnesting(false, false, false, false, false, false);

            // Removing the attribute means the default of 10, too
            setAttr('max-level', '3');
            verifyUnnesting(false, false, true, true, true, true);
            removeAttr('max-level');
            verifyUnnesting(false, false, false, false, false, false);

            // The comments were only re-rendered, never refetched
            verifyNumCommentListRequests(1);
        });
    });

    context('heading-level', () => {

        it('changes only the comment count heading', () => {
            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            const commentCount = () => EmbedPage.threadToolbar().find('.comentario-comment-count');

            // The default is a level 2 heading
            commentCount().should('match', 'h2');

            // Any heading level from 1 through 6 can be selected
            setAttr('heading-level', '1');
            commentCount().should('match', 'h1');
            setAttr('heading-level', '6');
            commentCount().should('match', 'h6');

            // Invalid values fall back to level 2
            setAttr('heading-level', 'foo');
            commentCount().should('match', 'h2');
            setAttr('heading-level', '7');
            commentCount().should('match', 'h2');

            // Removing the attribute restores the default
            setAttr('heading-level', '4');
            commentCount().should('match', 'h4');
            removeAttr('heading-level');
            commentCount().should('match', 'h2');

            // Only the heading was replaced: the comments were never refetched
            verifyNumCommentListRequests(1);
        });
    });

    context('page-id', () => {

        it('reloads the comments of the new page', () => {
            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.attr.pageId);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 2});
            cy.commentTree('html', 'author').should('yamlMatch', pageIdPageTree);

            // Setting the attribute to its current value doesn't trigger an update at all
            setAttr('page-id', TEST_PATHS.attr.pageIdAlias);
            verifyNumCommentListRequests(1);
            cy.commentTree('html', 'author').should('yamlMatch', pageIdPageTree);

            // Pointing the widget at another page loads that page's comments
            setAttr('page-id', TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);
            verifyNumCommentListRequests(2);

            // A page without comments, too
            setAttr('page-id', TEST_PATHS.noComment);
            cy.testSiteVerifyLayout({anonymous: true, hasSortButtons: false, numComments: 0});
            cy.commentTree().should('be.empty');
            verifyNumCommentListRequests(3);

            // Removing the attribute falls back to the path of the hosting page, which has no comments of its own
            removeAttr('page-id');
            cy.testSiteVerifyLayout({anonymous: true, hasSortButtons: false, numComments: 0});
            cy.commentTree().should('be.empty');
            verifyNumCommentListRequests(4);
        });

        it('closes the open comment editor', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Start adding a comment
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorForm().should('be.visible');
            EmbedPage.editorTextarea().setValue('Gone in a jiffy');

            // Switching the page drops the editor since its host is about to be removed
            setAttr('page-id', TEST_PATHS.attr.pageIdAlias);
            EmbedPage.editorForm().should('not.exist');
            cy.testSiteVerifyLayout({anonymous: true, numComments: 2});
            cy.commentTree('html', 'author').should('yamlMatch', pageIdPageTree);
        });

        it('shows a placeholder while the data is being reloaded', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Simulate a slow API response
            cy.intercept(
                {method: 'POST', url: '/api/embed/comments'},
                req => req.continue(res => void res.setDelay(4000))).as('slowCommentList');

            // Trigger a data reload
            setAttr('page-id', TEST_PATHS.attr.pageIdAlias);

            // A placeholder shows up while the request is running
            EmbedPage.mainArea().find('.comentario-main-area-placeholder').should('be.visible')
                .find('.comentario-ph-comment-card').should('have.length', 3);

            // Once the request has finished, the placeholder is gone and the new comments are there
            cy.wait('@slowCommentList');
            EmbedPage.mainArea().find('.comentario-main-area-placeholder').should('not.exist');
            cy.testSiteVerifyLayout({anonymous: true, numComments: 2});
            cy.commentTree('html', 'author').should('yamlMatch', pageIdPageTree);
        });

        it('resubscribes to live updates for the new page', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Switch over to another page
            setAttr('page-id', TEST_PATHS.attr.pageIdAlias);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 2});

            // Give the new websocket subscription time to get established
            cy.wait(1000);

            // A comment added to the new page arrives live
            cy.testSiteLoginViaApi(USERS.ace);
            cy.commentAddViaApi(domainId, TEST_PATHS.attr.pageIdAlias, null, 'Live on the new page');
            cy.testSiteVerifyNumComments(3);
            cy.commentTree('html', 'author').should('yamlMatch',
                // language=yaml
                `
                - author: Captain Ace
                  html: <p>The path of this page is set to <code>/different-page/123</code></p>
                  children:
                  - author: Anonymous
                    html: <p>Path override child</p>
                - author: Captain Ace
                  html: <p>Live on the new page</p>
                `);

            // A comment added to the originally displayed page doesn't show up anymore
            cy.commentAddViaApi(domainId, TEST_PATHS.comments, null, 'Nobody sees me');
            cy.wait(2000);
            cy.testSiteVerifyNumComments(3);
        });
    });

    context('domain-id', () => {

        it('reloads the comments of the new domain', () => {
            // Allow the Frozen domain to be embedded on the test site
            cy.backendUpdateDomainConfig(DOMAINS.frozen.id, {[DomainConfigKey.embedOriginsAllowed]: '*'});

            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Switch over to a page of the Frozen domain. Both attributes are changed at once, which must result in a
            // single data reload
            cy.get('comentario-comments').then($e => $e
                .attr('domain-id', DOMAINS.frozen.id)
                .attr('page-id', '/frozen/'));

            // The Frozen domain is read-only, so no commenting is possible there
            cy.testSiteVerifyLayout({
                anonymous:   true,
                readonly:    true,
                notice:      'This thread is locked. You cannot add new comments.',
                numComments: 1,
            });
            cy.commentTree('html', 'author').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>Brrrr so cold out here ❄❄❄</p>
                `);
            verifyNumCommentListRequests(2);

            // Removing both attributes brings the original page back
            cy.get('comentario-comments').then($e => $e.removeAttr('domain-id').removeAttr('page-id'));
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);
            verifyNumCommentListRequests(3);
        });

        it('recovers from a failing data reload', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // The Frozen domain doesn't allow being embedded on the test site, so the reload fails
            setAttr('domain-id', DOMAINS.frozen.id);
            cy.testSiteCheckMessage(
                'Error: Domain verification failed (failed check for origin host "localhost:8000").',
                false);

            // Removing the attribute again restores the comments
            removeAttr('domain-id');
            EmbedPage.messageBox().should('not.exist');
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);
        });
    });

    context('live-update', () => {

        it('subscribes and unsubscribes from live comment updates', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Turn the live update off. The data gets reloaded, but the comments are unchanged
            setAttr('live-update', 'false');
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Give the delayed update time to run and to tear the websocket down
            cy.wait(1000);

            // A comment added via API doesn't show up anymore
            cy.testSiteLoginViaApi(USERS.ace);
            cy.commentAddViaApi(domainId, TEST_PATHS.comments, null, 'Not live');
            cy.wait(2000);
            cy.testSiteVerifyNumComments(1);
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);

            // Removing the attribute turns the live update back on, which also reloads the data: the missed comment
            // shows up
            removeAttr('live-update');
            cy.testSiteVerifyNumComments(2);
            cy.commentTree('html', 'author').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                - author: Captain Ace
                  html: <p>Not live</p>
                `);

            // Give the websocket subscription time to get established, then verify a new comment arrives live
            cy.wait(1000);
            cy.commentAddViaApi(domainId, TEST_PATHS.comments, null, 'Live again');
            cy.testSiteVerifyNumComments(3);
            cy.commentTree('html', 'author').should('yamlMatch',
                // language=yaml
                `
                - author: Anonymous
                  html: <p>This is a <b>root</b>, sticky comment</p>
                - author: Captain Ace
                  html: <p>Not live</p>
                - author: Captain Ace
                  html: <p>Live again</p>
                `);
        });
    });

    context('css-override', () => {

        it('applies, replaces, and disables the stylesheets', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Initially only the standard stylesheet is loaded
            cssLink(cssUrl).should('have.attr', 'rel', 'stylesheet');
            cssLink(cssOverrideUrl).should('not.exist');

            // Adding an override reinitialises the widget and loads the extra stylesheet on top of the standard one
            setAttr('css-override', cssOverrideUrl);
            cssLink(cssOverrideUrl).should('have.attr', 'rel', 'stylesheet');
            cssLink(cssUrl).should('exist');
            EmbedPage.root().should('have.css', 'background-color', 'rgb(0, 255, 255)');

            // The widget is fully functional after the restart
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);

            // Setting the override to 'false' disables the styling altogether: both stylesheets are dropped
            setAttr('css-override', 'false');
            cssLink(cssUrl).should('not.exist');
            cssLink(cssOverrideUrl).should('not.exist');
            EmbedPage.root().should('not.have.css', 'background-color', 'rgb(0, 255, 255)');
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Removing the attribute brings the standard stylesheet back, and only that one
            removeAttr('css-override');
            cssLink(cssUrl).should('have.attr', 'rel', 'stylesheet');
            cssLink(cssOverrideUrl).should('not.exist');
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);
        });

        it('keeps a stylesheet needed by another widget on the page', () => {
            // The page hosts two Comentario instances
            cy.testSiteVisit(TEST_PATHS.double);
            cy.get('#com-1').testSiteVerifyLayout({anonymous: true, numComments: 2});
            cy.get('#com-2').testSiteVerifyLayout({anonymous: true, numComments: 2});
            cssLink(cssUrl).should('have.length', 1);

            // Removing one widget keeps the stylesheet, which is still in use by the other one
            cy.get('#com-1').then($e => $e.remove());
            cy.get('#com-1').should('not.exist');
            cssLink(cssUrl).should('have.length', 1);
            cy.get('#com-2').testSiteVerifyLayout({anonymous: true, numComments: 2});

            // Removing the last widget drops the stylesheet, too
            cy.get('#com-2').then($e => $e.remove());
            cssLink(cssUrl).should('not.exist');
        });
    });

    context('lang', () => {

        it('reinitialises the widget in the new language', () => {
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            EmbedPage.addCommentPlaceholder().should('have.text', 'Add a comment');

            // Switching the language restarts the widget, and all of its texts come in German
            setAttr('lang', 'de');
            EmbedPage.addCommentPlaceholder().should('have.text', 'Kommentar hinzufügen');
            EmbedPage.profileBar().contains('button', 'Anmelden').should('be.visible');
            EmbedPage.threadToolbar().find('.comentario-comment-count').should('have.text', '1 Kommentar(e)');
            EmbedPage.sortBtnNewest().should('not.exist');
            EmbedPage.sortButtons().contains('button', 'Neueste').should('be.visible');

            // The comments themselves are unaffected
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);

            // An unknown language falls back to the default UI language
            setAttr('lang', 'xx');
            EmbedPage.addCommentPlaceholder().should('have.text', 'Add a comment');
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Removing the attribute falls back to the language of the hosting document (English)
            setAttr('lang', 'de');
            EmbedPage.addCommentPlaceholder().should('have.text', 'Kommentar hinzufügen');
            removeAttr('lang');
            EmbedPage.addCommentPlaceholder().should('have.text', 'Add a comment');
        });
    });

    context('auto-init', () => {

        [
            {name: 'set to true',   act: () => setAttr('auto-init', 'true')},
            {name: 'removed',       act: () => removeAttr('auto-init')},
        ]
            .forEach(test =>
                it(`starts the widget up when auto-init is ${test.name}`, () => {
                    // The page has auto-init=false, so there's a comments tag, but no running widget
                    cy.testSiteVisit(TEST_PATHS.attr.autoInit);
                    EmbedPage.root()      .should('exist');
                    EmbedPage.profileBar().should('not.exist');
                    EmbedPage.mainArea()  .should('not.exist');
                    EmbedPage.footer()    .should('not.exist');

                    // Enabling the automatic initialisation starts the widget up
                    test.act();
                    cy.testSiteVerifyLayout({anonymous: true, numComments: 2});
                    cy.commentTree('html', 'author').should('yamlMatch',
                        // language=yaml
                        `
                        - author: Captain Ace
                          html: <p>Auto-init OK</p>
                          children:
                          - author: Commenter Three
                            html: <p>Auto-init child</p>
                        `);
                }));

        it('keeps the widget running when auto-init is disabled again', () => {
            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Disabling the automatic initialisation of an already running widget changes nothing
            setAttr('auto-init', 'false');
            verifyNumCommentListRequests(1);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);
        });
    });

    context('non-reactive attributes', () => {

        it('ignores changes not requiring an update', () => {
            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // theme is purely CSS-based and isn't observed at all
            setAttr('theme', 'dark');

            // auto-non-interactive-sso is only relevant during the initialisation, so it doesn't trigger an update (in
            // particular, no SSO login is attempted)
            setAttr('auto-non-interactive-sso', 'true');

            // An unknown attribute is ignored, too
            setAttr('whatever', 'foo');

            // No data reload, and the widget is still up, anonymous, and showing the same comments
            verifyNumCommentListRequests(1);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});
            cy.commentTree('html', 'author').should('yamlMatch', commentsPageTree);
        });
    });

    context('multiple changes', () => {

        it('coalesces rapid changes into a single update', () => {
            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.comments);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 1});

            // Change the page a few times in a row, synchronously: only the last value counts, and only one reload
            // occurs
            cy.get('comentario-comments').then($e => $e
                .attr('page-id', TEST_PATHS.attr.autoInit)
                .attr('page-id', TEST_PATHS.darkMode)
                .attr('page-id', TEST_PATHS.attr.pageIdAlias));
            cy.testSiteVerifyLayout({anonymous: true, numComments: 2});
            cy.commentTree('html', 'author').should('yamlMatch', pageIdPageTree);
            verifyNumCommentListRequests(2);
        });

        it('applies the heaviest of the requested updates', () => {
            interceptCommentList();
            cy.testSiteVisit(TEST_PATHS.attr.maxLevel);
            cy.testSiteVerifyLayout({anonymous: true, numComments: 6});
            verifyUnnesting(false, true, true, true, true, true);

            // Combine a styling, a rendering, and a data change: all of them must take effect after a single reload
            cy.get('comentario-comments').then($e => $e
                .attr('no-fonts', 'true')
                .attr('max-level', '1')
                .attr('page-id', TEST_PATHS.attr.pageIdAlias));
            cy.testSiteVerifyLayout({anonymous: true, hasRootFont: false, numComments: 2});
            cy.commentTree('html', 'author').should('yamlMatch', pageIdPageTree);
            verifyUnnesting(true, true);
            verifyNumCommentListRequests(2);
        });
    });
});
