import { DomainConfigKey, DOMAINS, TEST_PATHS, USERS } from '../../support/cy-utils';
import { EmbedPage } from '../../support/page-objects/embed.page';

context('Spoiler', () => {

    const domainId = DOMAINS.localhost.id;
    const pagePath = TEST_PATHS.comments;

    /**
     * Add a root comment with the given markdown via the API, waiting for it to arrive on the already open page via a
     * live update (which re-renders the comment tree, hence no interaction may happen before that). Yields its ID.
     */
    const addComment = (markdown: string) =>
        cy.commentAddViaApi(domainId, pagePath, null, markdown).its('body.comment.id')
            .then((id: string) => {
                cy.testSiteVerifyNumComments(2);
                EmbedPage.commentCard(id).should('be.visible');
                return cy.wrap(id, {log: false});
            });

    /**
     * Alias the i'th spoiler of the given comment, as well as its toggle button and body, as `spoiler`, `toggle` and
     * `body` respectively.
     */
    const aliasSpoiler = (commentId: string, i = 0) => {
        EmbedPage.commentSpoilers(commentId).eq(i).as('spoiler');
        cy.get('@spoiler').find('> button.comentario-spoiler-toggle').as('toggle');
        cy.get('@spoiler').find('> div.comentario-spoiler-body')     .as('body');
    };

    /** Verify the aliased spoiler is collapsed (its body is hidden). */
    const checkCollapsed = () => {
        cy.get('@body')  .should('not.be.visible').and('not.have.class', 'comentario-expanded');
        cy.get('@toggle').should('be.visible')    .and('have.attr', 'aria-expanded', 'false');
    };

    /** Verify the aliased spoiler is expanded (its body is revealed). */
    const checkExpanded = () => {
        cy.get('@body')  .should('be.visible').and('have.class', 'comentario-expanded');
        cy.get('@toggle').should('be.visible').and('have.attr', 'aria-expanded', 'true');
    };

    beforeEach(() => {
        cy.backendReset();

        // Comment as a registered user to keep the comments out of moderation
        cy.testSiteLoginViaApi(USERS.commenterOne, pagePath);
        cy.testSiteVerifyLayout({numComments: 1});
    });

    //------------------------------------------------------------------------------------------------------------------
    // Markup a spoiler is rendered and set up as
    //------------------------------------------------------------------------------------------------------------------

    context('markup', () => {

        it('renders a spoiler as a collapsed block, keeping the surrounding text', () => {
            addComment('Before\n\n>! Secret stuff\n\nAfter').then((id: string) => {
                // The text around the spoiler is rendered as usual
                EmbedPage.commentCard(id).find('> .comentario-card-body > p')
                    .should('have.length', 2)
                    .then(pp => expect(pp.toArray().map(p => p.textContent)).to.deep.eq(['Before', 'After']));

                // There's exactly one spoiler and it's collapsed
                EmbedPage.commentSpoilers(id).should('have.length', 1);
                aliasSpoiler(id);
                cy.get('@toggle').should('have.text', 'Hidden text');
                cy.get('@body')  .should('contain.text', 'Secret stuff');
                checkCollapsed();
            });
        });

        it('wires the toggle button up to the spoiler body via ARIA', () => {
            addComment('>! Secret stuff').then((id: string) => {
                aliasSpoiler(id);

                // The spoiler gets a generated ID, its body the same one suffixed with '-body'
                cy.get('@spoiler').invoke('attr', 'id').should('match', /^comentario-spoiler-/);
                cy.get('@spoiler').invoke('attr', 'id').then(spoilerId =>
                    cy.get('@body').should('have.attr', 'id', `${spoilerId}-body`));

                // The button controls the body and is a real (non-submitting) button
                cy.get('@body').invoke('attr', 'id').then(bodyId =>
                    cy.get('@toggle').should('have.attr', 'aria-controls', bodyId));
                cy.get('@toggle').should('have.attr', 'type', 'button')
                    // It begins with a caret icon
                    .find('> svg.comentario-spoiler-icon').should('exist');
            });
        });

        it('renders no spoiler when spoilers are disabled for the domain', () => {
            cy.backendUpdateDomainConfig(domainId, {[DomainConfigKey.markdownSpoilersEnabled]: false});
            cy.reload();
            cy.testSiteVerifyLayout({numComments: 1});

            addComment('>! Secret stuff').then((id: string) => {
                // The markup falls back to a regular blockquote, the '!' becoming a part of its text
                EmbedPage.commentSpoilers(id).should('not.exist');
                EmbedPage.commentCard(id).find('> .comentario-card-body > blockquote')
                    .should('be.visible').and('contain.text', '! Secret stuff');
            });
        });

        it('does not let raw HTML mimic a spoiler', () => {
            addComment('<div class="comentario-spoiler"><div class="comentario-spoiler-body">Nope</div></div>')
                .then((id: string) => {
                    // The markup is sanitised away entirely: neither a spoiler nor its text survives
                    EmbedPage.commentSpoilers(id).should('not.exist');
                    EmbedPage.commentCard(id).find('> .comentario-card-body')
                        .should('not.contain.text', 'Nope')
                        .find('button').should('not.exist');
                });
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Revealing/hiding the spoiler content
    //------------------------------------------------------------------------------------------------------------------

    context('toggling', () => {

        it('reveals and hides the spoiler content', () => {
            addComment('>! Secret stuff').then((id: string) => {
                aliasSpoiler(id);
                checkCollapsed();

                // Reveal the content
                cy.get('@toggle').click();
                checkExpanded();

                // Hide it again. The body is only removed from view once the fade-out animation is over
                cy.get('@toggle').click();
                checkCollapsed();

                // It can be revealed once again
                cy.get('@toggle').click();
                checkExpanded();
            });
        });

        it('toggles each spoiler independently', () => {
            addComment('>! First one\n\nBetween\n\n>! Second one').then((id: string) => {
                EmbedPage.commentSpoilers(id).should('have.length', 2);

                // Both spoilers have distinct IDs
                EmbedPage.commentSpoilers(id).attrValues('id').then(ids => expect(ids[0]).not.to.eq(ids[1]));

                // Reveal the second one
                aliasSpoiler(id, 1);
                checkCollapsed();
                cy.get('@toggle').click();
                checkExpanded();

                // The first one stays collapsed
                aliasSpoiler(id, 0);
                checkCollapsed();
            });
        });

        it('handles nested spoilers', () => {
            addComment('>! Outer\n>!\n>! >! Inner').then((id: string) => {
                EmbedPage.commentSpoilers(id).should('have.length', 2);

                // The outer spoiler is collapsed, hiding the inner one altogether
                aliasSpoiler(id, 0);
                checkCollapsed();
                EmbedPage.commentSpoilers(id).eq(1).should('not.be.visible');

                // Revealing the outer one exposes the inner toggle, but not the inner content
                cy.get('@toggle').click();
                checkExpanded();
                aliasSpoiler(id, 1);
                checkCollapsed();

                // The inner spoiler can be revealed on its own
                cy.get('@toggle').click();
                checkExpanded();
            });
        });

        it('sets up a spoiler in a comment added via the editor', () => {
            // Post a spoiler comment through the UI
            EmbedPage.addComment(undefined, '>! Editor secret', false);
            cy.testSiteVerifyNumComments(2);

            // The freshly inserted comment has a working spoiler, too
            cy.commentTree('id').then((cc: Cypress.Comment[]) => {
                const id = cc[1].id!;
                aliasSpoiler(id);
                checkCollapsed();
                cy.get('@toggle').click();
                checkExpanded();
                cy.get('@body').should('contain.text', 'Editor secret');
            });
        });
    });

    //------------------------------------------------------------------------------------------------------------------
    // Spoilers in the comment editor preview
    //------------------------------------------------------------------------------------------------------------------

    context('editor preview', () => {

        beforeEach(() => {
            // Open the editor and enter a spoiler
            EmbedPage.addCommentPlaceholder().click();
            EmbedPage.editorForm().should('be.visible');
            EmbedPage.editorTextarea().should('be.focused').setValue('>! Preview secret');
        });

        it('renders a togglable spoiler in the preview', () => {
            EmbedPage.editorBtnPreview().click();

            // The preview contains a single, collapsed spoiler
            EmbedPage.editorPreviewSpoilers().should('have.length', 1).as('spoiler');
            cy.get('@spoiler').find('> button.comentario-spoiler-toggle').as('toggle')
                .should('have.text', 'Hidden text').and('have.attr', 'aria-expanded', 'false');
            cy.get('@spoiler').find('> div.comentario-spoiler-body').as('body')
                .should('not.be.visible').and('contain.text', 'Preview secret');

            // It can be revealed
            cy.get('@toggle').click().should('have.attr', 'aria-expanded', 'true');
            cy.get('@body').should('be.visible');
        });

        it('sets the spoiler up anew on every preview', () => {
            // Preview, reveal the spoiler, then leave the preview
            EmbedPage.editorBtnPreview().click();
            EmbedPage.editorPreviewSpoilers().find('> button.comentario-spoiler-toggle').click()
                .should('have.attr', 'aria-expanded', 'true');
            EmbedPage.editorBtnPreview().click();
            EmbedPage.editorTextarea().should('be.visible');

            // Preview again: there's still exactly one toggle button, and the spoiler is collapsed again
            EmbedPage.editorBtnPreview().click();
            EmbedPage.editorPreviewSpoilers().should('have.length', 1)
                .find('> button.comentario-spoiler-toggle').should('have.length', 1)
                .and('have.attr', 'aria-expanded', 'false');
            EmbedPage.editorPreviewSpoilers().find('> div.comentario-spoiler-body').should('not.be.visible');
        });
    });
});
